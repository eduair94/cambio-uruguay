// Las conversaciones del asistente en la cuenta: de quién son, qué se guarda y qué no vuelve.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_CHATS, blankChat, type AssistantChat } from '../../utils/assistantChats'
import { fakeCollection } from './helpers/fakeCollection'
import { installNitroGlobals } from './helpers/nitro'
import { PNG_DATA } from './helpers/pictures'

const requireUser = vi.fn()
const collection = fakeCollection(['uid', 'chatId'], { deletedAt: null })
const images = fakeCollection(['uid', 'imageId'])
const readBoundedJsonBody = vi.fn()
vi.mock('../../server/utils/auth', () => ({ requireUser }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn().mockResolvedValue(null) }))
vi.mock('../../server/utils/boundedJsonBody', () => ({ readBoundedJsonBody }))
vi.mock('../../server/models/AssistantChat', () => ({ AssistantChatModel: collection }))
vi.mock('../../server/models/AssistantImage', () => ({ AssistantImageModel: images }))

const { getRouterParam } = installNitroGlobals()
const handler = async (name: string) =>
  (await import(`../../server/api/me/chats/${name}.ts`)).default as (event: unknown) => Promise<any>
const list = await handler('index.get')
const clear = await handler('index.delete')
const read = await handler('[id].get')
const put = await handler('[id].put')
const remove = await handler('[id].delete')
const imageHandler = async (name: string) =>
  (await import(`../../server/api/me/chats/images/${name}.ts`)).default as (
    event: unknown
  ) => Promise<any>
const readImage = await imageHandler('[image].get')
const putImage = await imageHandler('[image].put')

const setHeader = vi.fn()
/** A request of `uid`, whose page believes it is in `believes`. */
const as = (uid: string, believes = uid) => {
  requireUser.mockResolvedValue({ uid, anonymous: false })
  return {
    node: { req: { headers: { 'x-chat-owner': believes } }, res: { setHeader } },
  }
}
const NOW = Date.now()
const chat = (id: string, minute = 0, questions = ['Autos']): AssistantChat => ({
  ...blankChat(NOW - 3_600_000, id),
  title: questions[0]!,
  updatedAt: NOW - 3_600_000 + minute * 60_000,
  turns: questions.map((question, i) => ({
    id: `${id}-${question}`.replace(/[^\w-]/g, ''),
    question,
    askedAt: NOW - 3_600_000 + i,
    at: NOW - 3_600_000 + i,
    answer: { text: `Sobre ${question}`, at: NOW - 3_600_000, model: 'puter:x' },
  })),
})
const save = (uid: string, body: unknown, id = (body as AssistantChat).id) => {
  readBoundedJsonBody.mockResolvedValueOnce(body)
  getRouterParam.mockReturnValueOnce(id)
  return put(as(uid))
}
const at = (id: unknown) => getRouterParam.mockReturnValueOnce(id)
const ids = async (uid: string) => (await list(as(uid))).chats.map((c: { id: string }) => c.id)

beforeEach(() => {
  collection.rows.length = 0
  images.rows.length = 0
  for (const mock of [setHeader, readBoundedJsonBody, getRouterParam]) mock.mockReset()
})

describe('cada conversación es de su cuenta', () => {
  beforeEach(() => save('ana', chat('chat-de-ana')))

  it('otra cuenta no la ve en la lista ni la puede leer', async () => {
    expect(await ids('ana')).toEqual(['chat-de-ana'])
    expect(await ids('beto')).toEqual([])
    at('chat-de-ana')
    await expect(read(as('beto'))).rejects.toMatchObject({ statusCode: 404 })
  })

  it('otra cuenta no la renombra: guardar con el mismo id crea la suya', async () => {
    await save('beto', { ...chat('chat-de-ana'), title: 'Cambiada', renamedAt: NOW })
    at('chat-de-ana')
    expect((await read(as('ana'))).chat.title).toBe('Autos')
    expect(collection.rows).toHaveLength(2)
  })

  it('otra cuenta no la borra, ni de a una ni todas juntas', async () => {
    at('chat-de-ana')
    await remove(as('beto'))
    await clear(as('beto'))
    expect(await ids('ana')).toEqual(['chat-de-ana'])
  })

  it('el uid sale del token: el que venga en el cuerpo no se usa ni se guarda', async () => {
    await save('beto', { ...chat('chat-de-beto'), uid: 'ana', owner: 'ana' })
    expect(await ids('ana')).toEqual(['chat-de-ana'])
    expect(await ids('beto')).toEqual(['chat-de-beto'])
  })

  it('un pedido que salió antes de cambiar de cuenta no cae en la otra', async () => {
    readBoundedJsonBody.mockResolvedValueOnce(chat('chat-de-ana-2'))
    at('chat-de-ana-2')
    await expect(put(as('beto', 'ana'))).rejects.toMatchObject({ statusCode: 409 })
    expect(await ids('beto')).toEqual([])
  })

  it('sin sesión, o como invitado, no hay nada que leer', async () => {
    const event = as('ana')
    requireUser.mockResolvedValue({ uid: 'ana', anonymous: true })
    await expect(list(event)).rejects.toMatchObject({ statusCode: 403 })
    requireUser.mockRejectedValue(Object.assign(new Error('No session'), { statusCode: 401 }))
    await expect(list(event)).rejects.toMatchObject({ statusCode: 401 })
  })
})

describe('lo que manda un cliente', () => {
  it('un id que no es un id se rechaza antes de llegar a la base', async () => {
    for (const bad of [{ $ne: null }, { $gt: '' }, '$where', '../x', '', undefined]) {
      for (const run of [read, remove]) {
        at(bad)
        await expect(run(as('ana'))).rejects.toMatchObject({ statusCode: 400 })
      }
      readBoundedJsonBody.mockResolvedValueOnce({ ...chat('chat-0001'), id: bad })
      at('chat-0001')
      await expect(put(as('ana'))).rejects.toMatchObject({ statusCode: 400 })
    }
    expect(collection.rows).toHaveLength(0)
  })

  it('operadores escondidos en los campos no llegan a ser campos', async () => {
    await save('ana', {
      ...chat('chat-0001'),
      $set: { uid: 'beto' },
      title: { $ne: '' },
      updatedAt: { $gt: 0 },
    })
    const [row] = collection.rows
    expect(row).toMatchObject({ uid: 'ana', chatId: 'chat-0001', title: 'Autos' })
    expect(typeof row!.activityAt).toBe('number')
    expect(typeof row!.body).toBe('string')
    expect(row!.body).not.toContain('$')
  })

  it('el id del cuerpo tiene que ser el de la dirección', async () => {
    await expect(save('ana', chat('chat-0001'), 'chat-0002')).rejects.toMatchObject({
      statusCode: 400,
    })
  })

  it('una conversación vacía no se guarda', async () => {
    await expect(save('ana', { ...chat('chat-0001'), turns: [] })).rejects.toMatchObject({
      statusCode: 400,
    })
  })

  it('las respuestas no quedan en ninguna caché', async () => {
    await list(as('ana'))
    expect(setHeader).toHaveBeenCalledWith('cache-control', 'private, no-store')
  })
})

describe('dos dispositivos', () => {
  it('guardar junta los turnos de los dos y le devuelve a cada uno lo que le falta', async () => {
    expect(await save('ana', chat('chat-0001', 1, ['Autos', 'Motos']))).toEqual({ rev: 1 })
    const second = await save('ana', chat('chat-0001', 2, ['Autos', 'Alquileres']))
    expect(second.rev).toBe(2)
    expect(second.chat.turns.map((t: { question: string }) => t.question).sort()).toEqual([
      'Alquileres',
      'Autos',
      'Motos',
    ])
    // Already there: nothing is written and the revision stays.
    expect(await save('ana', second.chat)).toEqual({ rev: 2 })
  })

  it('dos escrituras a la vez no se pisan', async () => {
    await save('ana', chat('chat-0001', 1, ['Autos']))
    const both = [
      ['Autos', 'Motos'],
      ['Autos', 'Alquileres'],
    ].map(questions => save('ana', chat('chat-0001', 2, questions)))
    await Promise.all(both)
    at('chat-0001')
    const { chat: saved, rev } = await read(as('ana'))
    expect(saved.turns).toHaveLength(3)
    expect(rev).toBe(3)
  })

  it('una borrada no vuelve desde un dispositivo que no se enteró', async () => {
    await save('ana', chat('chat-0001'))
    at('chat-0001')
    await remove(as('ana'))
    expect(await save('ana', chat('chat-0001', 9))).toEqual({ goneAt: expect.any(Number) })
    expect(await ids('ana')).toEqual([])
    // Nothing of what it said is left.
    expect(collection.rows[0]).toMatchObject({ body: '', title: '' })
  })

  it('borrar todas las borra todas', async () => {
    await save('ana', chat('chat-0001'))
    await save('ana', chat('chat-0002'))
    await clear(as('ana'))
    expect(await ids('ana')).toEqual([])
    expect(await save('ana', chat('chat-0002', 9))).toHaveProperty('goneAt')
  })
})

describe('los límites de la cuenta', () => {
  it(`guarda las ${MAX_CHATS} más recientes`, async () => {
    for (let i = 0; i < MAX_CHATS; i++) await save(`lleno`, chat(`chat-${1000 + i}`, i + 1))
    // Older than all of them: it is not let in, and the device is told.
    expect(await save('lleno', chat('chat-vieja', 0))).toHaveProperty('goneAt')
    await save('lleno', chat('chat-nueva', MAX_CHATS + 1))
    const kept = await ids('lleno')
    expect(kept).toHaveLength(MAX_CHATS)
    expect(kept[0]).toBe('chat-nueva')
    expect(kept).not.toContain('chat-1000')
  })

  it('frena un bucle que guarda sin parar', async () => {
    const calls = Array.from({ length: 130 }, () => list(as('apurada')))
    const results = await Promise.allSettled(calls)
    expect(results.at(-1)).toMatchObject({ reason: { statusCode: 429 } })
    expect(results[0]!.status).toBe('fulfilled')
  })
})

describe('las imágenes', () => {
  const withImages = (id: string, minute: number, ...names: string[]): AssistantChat => {
    const base = chat(id, minute)
    base.turns[0]!.images = names.map(name => ({ id: name, width: 2, height: 2 }))
    base.turns[0]!.at += minute
    return base
  }
  const send = (uid: string, id: string, data: unknown = PNG_DATA) => {
    readBoundedJsonBody.mockResolvedValueOnce({ data })
    at(id)
    return putImage(as(uid))
  }
  const open = (uid: string, id: string) => {
    at(id)
    return readImage(as(uid))
  }
  const stored = () => images.rows.map(row => `${row.uid}/${row.imageId}`)

  beforeEach(async () => {
    await save('ana', withImages('chat-0001', 1, 'imagen-1'))
    await send('ana', 'imagen-1')
  })

  it('la lee sólo su dueña', async () => {
    expect(await open('ana', 'imagen-1')).toEqual({ data: PNG_DATA })
    await expect(open('beto', 'imagen-1')).rejects.toMatchObject({ statusCode: 404 })
    await expect(open('ana', '../x')).rejects.toMatchObject({ statusCode: 400 })
  })

  it('sólo entra la que nombra una conversación propia, y mandarla dos veces es una', async () => {
    await expect(send('ana', 'imagen-9')).rejects.toMatchObject({ statusCode: 404 })
    await expect(send('beto', 'imagen-1')).rejects.toMatchObject({ statusCode: 404 })
    await send('ana', 'imagen-1')
    expect(stored()).toEqual(['ana/imagen-1'])
  })

  it('se mira por sus bytes, no por lo que dice ser', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')
    const html = Buffer.from('<html><script>alert(1)</script></html>')
    for (const bad of [
      `data:image/png;base64,${svg.toString('base64')}`,
      `data:image/webp;base64,${html.toString('base64')}`,
      'https://ejemplo.com/foto.png',
      { $ne: null },
      null,
    ])
      await expect(send('ana', 'imagen-1', bad)).rejects.toMatchObject({ statusCode: 400 })
    images.rows.length = 0
    await expect(send('ana', 'imagen-1', PNG_DATA)).resolves.toEqual({ ok: true })
    expect(images.rows[0]).toMatchObject({ mime: 'image/png' })
  })

  it('se van con su conversación: borrada, borradas todas o salida por límite', async () => {
    await save('ana', withImages('chat-0002', 2, 'imagen-2'))
    await send('ana', 'imagen-2')
    at('chat-0001')
    await remove(as('ana'))
    expect(stored()).toEqual(['ana/imagen-2'])
    await clear(as('ana'))
    await save('carla', withImages('chat-0001', 1, 'imagen-1'))
    await send('carla', 'imagen-1')
    for (let i = 0; i < MAX_CHATS; i++) await save('carla', chat(`chat-${2000 + i}`, 10 + i))
    expect(stored()).toEqual([])
    await save('beto', withImages('chat-0003', 1, 'imagen-3'))
    await send('beto', 'imagen-3')
    await clear(as('ana'))
    expect(stored()).toEqual(['beto/imagen-3'])
    await clear(as('beto'))
    expect(stored()).toEqual([])
  })

  it('dura lo que su conversación', async () => {
    const before = images.rows[0]!.expiresAt as Date
    await save('ana', withImages('chat-0001', 50, 'imagen-1'))
    const row = collection.rows.find(r => r.chatId === 'chat-0001')!
    expect(images.rows[0]!.expiresAt).toEqual(row.expiresAt)
    expect(images.rows[0]!.expiresAt).not.toEqual(before)
  })
})
