// Las conversaciones del asistente entre el navegador, sus pestañas y la cuenta. La cuenta es el
// código real del servidor sobre una colección en memoria.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCollection } from './helpers/fakeCollection'
import { memoryChatStore, type ChatStore } from '../../utils/assistantChatDb'
import {
  CHAT_MAX_AGE_MS,
  MAX_CHATS,
  blankChat,
  type AssistantChat,
  type ChatTurn,
} from '../../utils/assistantChats'
import { createAssistantChats, type ChatApi } from '../../utils/assistantChatSync'

const collection = fakeCollection(['uid', 'chatId'], { deletedAt: null })
vi.mock('../../server/utils/auth', () => ({ requireUser: vi.fn() }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/AssistantChat', () => ({ AssistantChatModel: collection }))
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
