import { beforeEach, describe, expect, it, vi } from 'vitest'
import { followRequestOf } from '../../server/utils/propertyPanelFollowBody'
import { installNitroGlobals } from './helpers/nitro'

let user = { uid: 'u1', anonymous: false }
let tier = 'none'
let row: { id: string; title: string } | null = null
let agency: unknown = null
const findOne = vi.fn()
const update = vi.fn()
let room = 1
let already: unknown = null

vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/auth', () => ({ requireUser: async () => user }))
vi.mock('../../server/utils/propertyLeadAccess', () => ({ leadAccess: async () => ({ tier }) }))
vi.mock('../../server/models/PropertyPanel', () => ({
  PropertyPanelModel: {
    updateOne: (filter: unknown, change: unknown, options?: { upsert?: boolean }) => {
      if (!options?.upsert) update(filter, change)
      return { exec: async () => ({ matchedCount: room }) }
    },
    exists: async () => already,
  },
}))
vi.mock('../../server/models/PropertyPanelData', () => {
  const chain = (answer: () => unknown) => {
    const query = {
      sort: () => query,
      select: () => query,
      maxTimeMS: () => query,
      lean: () => query,
      exec: async () => answer(),
    }
    return query
  }
  return {
    PanelRowModel: {
      findOne: (filter: unknown) => {
        findOne(filter)
        return chain(() => row)
      },
    },
    PanelAgencyModel: { find: () => chain(() => (agency ? [agency] : [])) },
    PanelBusinessModel: {},
    PanelMetaModel: {},
    PanelZoneModel: {},
  }
})
const { readBody } = installNitroGlobals()
const setResponseHeader = vi.fn()
vi.stubGlobal('setResponseHeader', setResponseHeader)
type Handler = (event: unknown) => Promise<Record<string, unknown>>
const follow = (await import('../../server/api/me/panel/seguir.post')).default as unknown as Handler
const leave = (await import('../../server/api/me/panel/dejar.post')).default as unknown as Handler
const send = (handler: Handler, body: unknown) => {
  readBody.mockResolvedValue(body)
  return handler({})
}

beforeEach(() => {
  vi.clearAllMocks()
  user = { uid: 'u1', anonymous: false }
  tier = 'none'
  row = { id: 'rent:infocasas:123456', title: 'Apto' }
  agency = {
    id: 'infocasas:91',
    name: 'Meikle',
    names: [{ node: 'infocasas:91' }, { node: 'mercadolibre:meikle' }],
  }
  room = 1
  already = null
})

describe('what can be followed', () => {
  it('reads the body field by field: no operator reaches the database', () => {
    expect(followRequestOf(null)).toBeNull()
    expect(followRequestOf({ kind: 'property', link: { $ne: 1 } })).toBeNull()
    expect(followRequestOf({ kind: 'property', id: { $gt: '' } })).toBeNull()
    expect(followRequestOf({ kind: 'agency', node: { $ne: null } })).toBeNull()
    expect(
      followRequestOf({ kind: 'agency', node: 'infocasas:91', department: { $ne: 1 } })
    ).toEqual({
      kind: 'agency',
      node: 'infocasas:91',
      scope: { operation: null, department: null, neighborhood: null },
    })
    expect(followRequestOf({ kind: 'draft', params: { operation: 'rent' } })).toBeNull()
  })

  it('keeps an estimate by its question, whatever else came with it', () => {
    const params = { operation: 'rent', department: 'Montevideo', zone: 'Pocitos', bedrooms: '2' }
    const first = followRequestOf({ kind: 'draft', params })
    expect(first).toEqual(followRequestOf({ kind: 'draft', params: { ...params, junk: 'x' } }))
    expect(first).toMatchObject({ kind: 'draft', params: { zone: 'Pocitos' } })
  })
})

describe('following', () => {
  const link = 'https://www.infocasas.com.uy/apto/123456'

  it('looks for the advert as a rental and as a sale, and says when it is not there', async () => {
    await expect(send(follow, { kind: 'property', link })).resolves.toMatchObject({ ok: true })
    expect(findOne).toHaveBeenCalledWith({
      id: { $in: ['rent:infocasas:123456', 'sale:infocasas:123456'] },
    })
    row = null
    await expect(send(follow, { kind: 'property', link })).rejects.toMatchObject({
      statusCode: 404,
    })
    await expect(send(follow, { kind: 'property', link: 'https://x.uy/1' })).rejects.toMatchObject({
      statusCode: 400,
    })
  })

  it('a guest session has no panel', async () => {
    user = { uid: 'g', anonymous: true }
    await expect(send(follow, { kind: 'property', link })).rejects.toMatchObject({
      statusCode: 403,
    })
    expect(update).not.toHaveBeenCalled()
  })

  it('keeps one name of the agency, so it cannot be followed twice', async () => {
    await send(follow, { kind: 'agency', node: 'mercadolibre:meikle', operation: 'rent' })
    expect(update.mock.calls[0]![1]).toMatchObject({
      $push: { agencies: { node: 'infocasas:91', operation: 'rent', name: 'Meikle' } },
    })
  })

  it('a full plan says so; what is already followed is not an error', async () => {
    room = 0
    await expect(send(follow, { kind: 'property', link })).rejects.toMatchObject({
      statusCode: 409,
      statusMessage: 'Tu plan sigue 10 propiedades sueltas.',
    })
    tier = 'completo'
    await expect(send(follow, { kind: 'agency', node: 'infocasas:91' })).rejects.toMatchObject({
      statusMessage: 'Tu plan sigue 5 inmobiliarias.',
    })
    already = { _id: 1 }
    await expect(send(follow, { kind: 'property', link })).resolves.toMatchObject({ ok: true })
  })
})

it('leaves only what was named, with the same part of the agency', async () => {
  await send(leave, { kind: 'agency', node: 'infocasas:91', operation: 'sale' })
  expect(update).toHaveBeenCalledWith(
    { uid: 'u1' },
    {
      $pull: {
        agencies: {
          node: 'infocasas:91',
          operation: 'sale',
          department: null,
          neighborhood: null,
        },
      },
    }
  )
  await expect(send(leave, { kind: 'all' })).rejects.toMatchObject({ statusCode: 400 })
})
