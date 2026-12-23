// Las conversaciones del asistente entre el navegador, sus pestañas y la cuenta. La cuenta es el
// código real del servidor sobre una colección en memoria.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCollection } from './helpers/fakeCollection'
import { PNG_DATA } from './helpers/pictures'
import { memoryChatStore, type ChatStore } from '../../utils/assistantChatDb'
import {
  CHAT_MAX_AGE_MS,
  MAX_CHATS,
  blankChat,
  type AssistantChat,
  type ChatTurn,
} from '../../utils/assistantChats'
import { MAX_KEPT_IMAGES, type ChatPicture } from '../../utils/assistantImages'
import { createAssistantChats, type ChatApi } from '../../utils/assistantChatSync'

const collection = fakeCollection(['uid', 'chatId'], { deletedAt: null })
const imageRows = fakeCollection(['uid', 'imageId'])
vi.mock('../../server/utils/auth', () => ({ requireUser: vi.fn() }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/AssistantChat', () => ({ AssistantChatModel: collection }))
vi.mock('../../server/models/AssistantImage', () => ({ AssistantImageModel: imageRows }))
const server = await import('../../server/utils/assistantChats')

let clock = 0
let online = true
const net = async <T>(task: () => Promise<T>): Promise<T> => {
  if (!online) throw new Error('offline')
  return JSON.parse(JSON.stringify((await task()) ?? null)) as T
}
const api: ChatApi = {
  list: owner => net(() => server.listChats(owner)),
  get: (owner, id) => net(() => server.readAccountChat(owner, id)),
  put: (owner, chat) => net(() => server.writeChat(owner, JSON.parse(JSON.stringify(chat)))),
  remove: (owner, id) => net(() => server.deleteChat(owner, id)),
  clear: owner => net(() => server.deleteAllChats(owner)),
  image: (owner, id) => net(() => server.readImage(owner, id)),
  putImage: (owner, id, data) => net(() => server.writeImage(owner, id, data)),
}
/** A browser that keeps its things, as IndexedDB does. */
const browser = (): ChatStore => ({ ...memoryChatStore(), persistent: true })
const tab = (store: ChatStore) => createAssistantChats({ store, api, now: () => clock })

let count = 0
const ask = (question: string): ChatTurn => {
  clock += 1000
  return {
    id: `turn-${1000 + count++}`,
    question,
    askedAt: clock,
    at: clock,
    answer: { text: `Sobre ${question}`, at: clock, model: 'puter:x' },
  }
}
const chatWith = (...questions: string[]): AssistantChat => {
  const turns = questions.map(ask)
  return { ...blankChat(turns[0]!.askedAt), updatedAt: clock, turns }
}
const andThen = (chat: AssistantChat, question: string): AssistantChat => {
  const turns = [...chat.turns, ask(question)]
  return { ...chat, turns, updatedAt: clock }
}
const questions = (chat: AssistantChat | null) => chat?.turns.map(turn => turn.question)
const titles = (chats: ReturnType<typeof tab>) => chats.chats.value.map(chat => chat.title)

beforeEach(() => {
  collection.rows.length = 0
  imageRows.rows.length = 0
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(1_790_000_000_000)
  clock = Date.now() - 86_400_000
  online = true
})

describe('en este navegador, sin cuenta', () => {
  it('recargar trae la conversación entera y la lista por última actividad', async () => {
    const store = browser()
    const first = tab(store)
    const cars = (await first.save(chatWith('Autos', '¿Y diésel?')))!
    await first.save(chatWith('Alquileres'))
    await first.save(andThen(cars, '¿Cuál es el más barato?'))
    const again = tab(store)
    await again.refresh()
    expect(titles(again)).toEqual(['Autos', 'Alquileres'])
    expect(questions(await again.open(cars.id))).toEqual([
      'Autos',
      '¿Y diésel?',
      '¿Cuál es el más barato?',
    ])
    expect(again.home.value).toBe('browser')
  })

  it('una conversación vacía no se guarda', async () => {
    const chats = tab(browser())
    expect(await chats.save(blankChat(clock))).toBeNull()
    expect(chats.chats.value).toEqual([])
  })

  it('dos pestañas no se pisan: ni en conversaciones distintas ni en la misma', async () => {
    const store = browser()
    const [a, b] = [tab(store), tab(store)]
    const shared = (await a.save(chatWith('Autos')))!
    await b.save(chatWith('Alquileres'))
    await Promise.all([a.save(andThen(shared, 'desde A')), b.save(andThen(shared, 'desde B'))])
    await a.refresh()
    expect(titles(a).sort()).toEqual(['Alquileres', 'Autos'])
    expect(questions(await a.open(shared.id))).toEqual(['Autos', 'desde A', 'desde B'])
  })

  it('borrar se deshace, y borrada no la revive la otra pestaña', async () => {
    const store = browser()
    const [a, b] = [tab(store), tab(store)]
    const chat = (await a.save(chatWith('Autos')))!
    const undone = await a.remove(chat.id)
    expect(a.chats.value).toEqual([])
    expect(await a.open(chat.id)).toBeNull()
    await undone.undo()
    expect(titles(a)).toEqual(['Autos'])

    clock += 1000
    await (await a.remove(chat.id)).commit()
    // The other tab still had it open and asks something else: only that goes on, in a new one.
    const next = (await b.save(andThen(chat, '¿Y motos?')))!
    expect(next.id).not.toBe(chat.id)
    expect(questions(next)).toEqual(['¿Y motos?'])
    expect(titles(b)).toEqual(['¿Y motos?'])
  })

  it('un nombre propio sobrevive a la pregunta siguiente', async () => {
    const chats = tab(browser())
    const chat = (await chats.save(chatWith('Autos')))!
    clock += 1000
    await chats.rename(chat.id, '  Mi   auto ')
    await chats.save(andThen(chat, '¿Y diésel?'))
    expect(titles(chats)).toEqual(['Mi auto'])
    await chats.rename(chat.id, '   ')
    expect(titles(chats)).toEqual(['Mi auto'])
  })

  it('guarda las últimas y deja ir las que nadie abrió en seis meses', async () => {
    const store = browser()
    const chats = tab(store)
    for (let i = 0; i < MAX_CHATS + 3; i++) await chats.save(chatWith(`Pregunta ${i}`))
    expect(chats.chats.value).toHaveLength(MAX_CHATS)
    expect(titles(chats)[0]).toBe(`Pregunta ${MAX_CHATS + 2}`)
    clock += CHAT_MAX_AGE_MS + 1000
    vi.setSystemTime(clock)
    await chats.save(chatWith('Otra'))
    expect(titles(chats)).toEqual(['Otra'])
  })

  it('un disco lleno no corta el chat: lo dice y sigue', async () => {
    const store = browser()
    const chats = tab({ ...store, update: () => Promise.reject(new Error('QuotaExceededError')) })
    const chat = chatWith('Autos')
    expect(questions(await chats.save(chat))).toEqual(['Autos'])
    expect(chats.home.value).toBe('nowhere')
  })
})

describe('con cuenta', () => {
  it('al entrar, lo de este navegador se suma a la cuenta una sola vez', async () => {
    const store = browser()
    const chats = tab(store)
    await chats.save(chatWith('Antes de entrar'))
    await chats.setOwner('ana')
    await chats.setOwner('ana')
    await tab(store).setOwner('ana')
    expect(collection.rows.map(row => row.title)).toEqual(['Antes de entrar'])
    expect(chats.home.value).toBe('account')

    const phone = tab(browser())
    await phone.save(chatWith('Del celular'))
    await phone.setOwner('ana')
    expect(titles(phone)).toEqual(['Del celular', 'Antes de entrar'])
    expect(questions(await phone.open(phone.chats.value[1]!.id))).toEqual(['Antes de entrar'])
  })

  it('al salir no queda nada de la cuenta a la vista en ese navegador', async () => {
    const store = browser()
    const chats = tab(store)
    await chats.setOwner('ana')
    const chat = (await chats.save(chatWith('Privada')))!
    await chats.upload(chat.id)
    await chats.setOwner('')
    expect(chats.chats.value).toEqual([])
    expect(await chats.open(chat.id)).toBeNull()
    expect(await store.heads()).toEqual([])
    await chats.setOwner('ana')
    expect(titles(chats)).toEqual(['Privada'])
  })

  it('lo que no llegó a subir espera a su dueña, escondido de los demás', async () => {
    const store = browser()
    const chats = tab(store)
    await chats.setOwner('ana')
    online = false
    const chat = (await chats.save(chatWith('Sin conexión')))!
    await chats.upload(chat.id)
    await chats.setOwner('')
    expect(chats.chats.value).toEqual([])
    expect(await chats.open(chat.id)).toBeNull()
    online = true
    await chats.setOwner('beto')
    expect(chats.chats.value).toEqual([])
    await chats.setOwner('ana')
    expect(titles(chats)).toEqual(['Sin conexión'])
    expect(collection.rows.map(row => row.uid)).toEqual(['ana'])
  })

  it('seguir en otro dispositivo suma los turnos de los dos', async () => {
    const [laptop, phone] = [tab(browser()), tab(browser())]
    await laptop.setOwner('ana')
    const chat = (await laptop.save(chatWith('Autos')))!
    await laptop.upload(chat.id)
    await phone.setOwner('ana')
    const there = (await phone.open(chat.id))!
    await phone.save(andThen(there, 'desde el celular'))
    await phone.upload(chat.id)
    await laptop.save(andThen(chat, 'desde la notebook'))
    await laptop.upload(chat.id)
    const all = ['Autos', 'desde el celular', 'desde la notebook']
    expect(questions(await laptop.open(chat.id))).toEqual(all)
    await phone.sync()
    expect(questions(await phone.open(chat.id))).toEqual(all)
  })

  it('renombrar y borrar llegan al otro dispositivo, y lo borrado no vuelve', async () => {
    const [laptop, phone] = [tab(browser()), tab(browser())]
    await laptop.setOwner('ana')
    const chat = (await laptop.save(chatWith('Autos')))!
    await laptop.upload(chat.id)
    await phone.setOwner('ana')
    await phone.open(chat.id)
    clock += 1000
    await laptop.rename(chat.id, 'El Citroën')
    await phone.sync()
    expect(titles(phone)).toEqual(['El Citroën'])

    await (await laptop.remove(chat.id)).commit()
    await phone.sync()
    expect(phone.chats.value).toEqual([])
    await laptop.sync()
    expect(laptop.chats.value).toEqual([])
  })

  it('borrada allá mientras acá se seguía escribiendo: lo nuevo queda en otra conversación', async () => {
    const [laptop, phone] = [tab(browser()), tab(browser())]
    await laptop.setOwner('ana')
    const chat = (await laptop.save(chatWith('Autos')))!
    await laptop.upload(chat.id)
    await phone.setOwner('ana')
    const there = (await phone.open(chat.id))!
    vi.setSystemTime(clock + 500)
    await (await laptop.remove(chat.id)).commit()
    await phone.save(andThen(there, '¿Y motos?'))
    const id = await phone.upload(chat.id)
    expect(id).not.toBe(chat.id)
    expect(questions(await phone.open(id))).toEqual(['¿Y motos?'])
    expect(titles(phone)).toEqual(['¿Y motos?'])
  })

  it('borrada sin conexión, se borra de la cuenta al volver', async () => {
    const chats = tab(browser())
    await chats.setOwner('ana')
    const chat = (await chats.save(chatWith('Autos')))!
    await chats.upload(chat.id)
    online = false
    await expect((await chats.remove(chat.id)).commit()).rejects.toThrow()
    online = true
    clock += 60_000
    await chats.sync()
    expect(chats.chats.value).toEqual([])
    expect(await server.listChats('ana')).toEqual([])
  })

  it('volver a la página durante el «Deshacer» no la borra de la cuenta', async () => {
    const chats = tab(browser())
    await chats.setOwner('ana')
    const chat = (await chats.save(chatWith('Autos')))!
    await chats.upload(chat.id)
    const removed = await chats.remove(chat.id)
    await chats.sync()
    expect(chats.chats.value).toEqual([])
    await removed.undo()
    await chats.sync()
    expect(titles(chats)).toEqual(['Autos'])
  })

  it('una lista pedida antes de guardar no hace desaparecer lo recién guardado', async () => {
    const chats = tab(browser())
    await chats.setOwner('ana')
    const syncing = chats.sync()
    const chat = (await chats.save(chatWith('Autos')))!
    await Promise.all([syncing, chats.upload(chat.id)])
    expect(titles(chats)).toEqual(['Autos'])
    expect(questions(await chats.open(chat.id))).toEqual(['Autos'])
  })

  it('borrar todas vacía la lista acá y en la cuenta', async () => {
    const chats = tab(browser())
    await chats.setOwner('ana')
    for (const question of ['Autos', 'Motos'])
      await chats.upload((await chats.save(chatWith(question)))!.id)
    await chats.clear()
    expect(chats.chats.value).toEqual([])
    expect(await server.listChats('ana')).toEqual([])
  })

  it('un navegador que no guarda usa la cuenta igual', async () => {
    const chats = tab(memoryChatStore())
    expect(chats.home.value).toBe('nowhere')
    await chats.setOwner('ana')
    expect(chats.home.value).toBe('account')
    const chat = (await chats.save(chatWith('Autos')))!
    await chats.upload(chat.id)
    expect(await server.listChats('ana')).toHaveLength(1)
  })
})

describe('las imágenes', () => {
  const picture = (): ChatPicture => ({
    id: `imagen-${1000 + count++}`,
    width: 2,
    height: 2,
    data: PNG_DATA,
  })
  /** A question with pictures, asked in this tab. */
  const askWith = async (
    chats: ReturnType<typeof tab>,
    pictures: ChatPicture[],
    to?: AssistantChat
  ) => {
    chats.attach(pictures)
    const chat = to ? andThen(to, '¿Y éste?') : chatWith('¿Cuánto sale esto?')
    chat.turns.at(-1)!.images = pictures.map(({ data: _, ...image }) => image)
    return (await chats.save(chat))!
  }

  it('siguen ahí al recargar, y la conversación sólo las nombra', async () => {
    const store = browser()
    const photo = picture()
    const chat = await askWith(tab(store), [photo])
    expect(JSON.stringify(chat)).not.toContain('base64')
    const again = tab(store)
    expect((await again.open(chat.id))!.turns[0]!.images).toEqual([
      { id: photo.id, width: 2, height: 2 },
    ])
    expect(await again.image(photo.id)).toBe(PNG_DATA)
    expect(await again.image('imagen-que-no-hay')).toBeNull()
  })

  it('se borran con su conversación, recién cuando ya no se puede deshacer', async () => {
    const store = browser()
    const chats = tab(store)
    const [mine, other] = [picture(), picture()]
    const chat = await askWith(chats, [mine])
    await askWith(chats, [other])
    clock = Date.now()
    const removed = await chats.remove(chat.id)
    await chats.save(chatWith('Otra cosa'))
    expect(await store.image(mine.id)).toBe(PNG_DATA)
    await removed.commit()
    expect(await store.image(mine.id)).toBeUndefined()
    expect(await store.image(other.id)).toBe(PNG_DATA)
    await chats.clear()
    expect(await store.image(other.id)).toBeUndefined()
  })

  it('sin lugar en el disco se pierde la imagen y no la conversación, y lo dice', async () => {
    const store = browser()
    const full = { ...store, putImage: () => Promise.reject(new Error('QuotaExceededError')) }
    const chats = tab(full)
    const photo = picture()
    const chat = await askWith(chats, [photo])
    expect(chats.noRoom.value).toBe(true)
    expect(chats.home.value).toBe('browser')
    expect(await chats.image(photo.id)).toBe(PNG_DATA)
    const again = tab(full)
    expect(questions(await again.open(chat.id))).toEqual(['¿Cuánto sale esto?'])
    expect(await again.image(photo.id)).toBeNull()
  })

  it('con cuenta llegan al otro dispositivo, y se van de los dos al borrar', async () => {
    const guest = browser()
    const [laptop, phone] = [tab(guest), tab(browser())]
    const photo = picture()
    const chat = await askWith(laptop, [photo])
    // Asked before signing in: it joins the account with its conversation.
    await laptop.setOwner('ana')
    await phone.setOwner('ana')
    await phone.open(chat.id)
    expect(await phone.image(photo.id)).toBe(PNG_DATA)
    clock = Date.now()
    await (await laptop.remove(chat.id)).commit()
    expect(imageRows.rows).toHaveLength(0)
  })

  it('una que no llegó a subir se manda con la próxima sincronización', async () => {
    const store = browser()
    let refuse = true
    const flaky: ChatApi = {
      ...api,
      putImage: (...args) => (refuse ? Promise.reject(new Error('502')) : api.putImage(...args)),
    }
    const chats = createAssistantChats({ store, api: flaky, now: () => clock })
    await chats.setOwner('ana')
    const chat = await askWith(chats, [picture()])
    await chats.upload(chat.id)
    expect(imageRows.rows).toHaveLength(0)
    refuse = false
    await chats.sync()
    expect(imageRows.rows).toHaveLength(1)
    expect((await store.heads())[0]!.dirty).toBe(false)
  })

  it('al salir, las de la cuenta no quedan en ese navegador', async () => {
    const store = browser()
    const chats = tab(store)
    await chats.setOwner('ana')
    const photo = picture()
    await chats.upload((await askWith(chats, [photo])).id)
    await chats.setOwner('')
    expect(await store.image(photo.id)).toBeUndefined()
    expect(await chats.image(photo.id)).toBeNull()
    await chats.setOwner('beto')
    expect(await chats.image(photo.id)).toBeNull()
  })

  it(`quedan las ${MAX_KEPT_IMAGES} de las conversaciones más usadas, acá y en la cuenta`, async () => {
    const store = browser()
    const chats = tab(store)
    await chats.setOwner('ana')
    const first = picture()
    let chat = await askWith(chats, [first])
    for (let i = 0; i < MAX_KEPT_IMAGES / 3; i++)
      chat = await askWith(chats, [picture(), picture(), picture()], chat)
    await chats.upload(chat.id)
    expect(imageRows.rows).toHaveLength(MAX_KEPT_IMAGES)
    expect(await store.image(first.id)).toBeUndefined()
    // The question stays, and says what it had.
    expect((await chats.open(chat.id))!.turns[0]!.images).toHaveLength(1)
  })
})
