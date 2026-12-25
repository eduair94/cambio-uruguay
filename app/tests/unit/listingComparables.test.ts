import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computerComparablesSource, computerComparedWith } from '../../utils/computerComparables'
import { carComparablesGroup, carComparablesSource } from '../../utils/carComparables'
import type { ComputerPublicListing } from '../../utils/computadorasPublic'
import type { PublicCarListing, PublicCarOpportunityItem } from '../../utils/carsPublic'
import { installNitroGlobals } from './helpers/nitro'

// «Ver los 6 avisos»: la lista de avisos con los que se comparó un precio, de la línea que lo dice a
// la respuesta de las dos APIs (components/directory/ComparablesDialog.vue).

const part = (role: string, usedSlug: string | null, usedN = 6) => ({
  role,
  label: role,
  slug: usedSlug,
  usedSlug,
  usedN,
  usedUsd: 197,
  newUsd: 300,
  newN: 5,
  estimated: false,
})
const computer = (over: Record<string, unknown> = {}) =>
  ({
    slug: 'fb-1415559167398416',
    kind: 'cpu',
    kindGroup: 'part',
    priceUsd: 95,
    valuation: { parts: [part('cpu', 'cpu:ryzen-5-5600x')], reference: 'used' },
    comparables: null,
    opportunity: { reference: 'part', n: 6 },
    ...over,
  }) as unknown as ComputerPublicListing

describe('computerComparedWith', () => {
  it('una pieza: los avisos de la misma pieza usada', () => {
    const only = { ids: ['cpu:ryzen-5-5600x'], count: 6 }
    expect(computerComparedWith(computer())).toEqual(only)
    expect(computerComparedWith(computer({ opportunity: null }))).toEqual(only)
  })
  it('una máquina contra sus iguales: el grupo de la fila', () => {
    const row = computer({
      kind: 'notebook',
      kindGroup: 'computer',
      valuation: { parts: [], reference: 'comparables' },
      comparables: { id: 'line:macbook-air:m2', label: 'x', medianUsd: 1000, n: 8, basis: 'line' },
      opportunity: null,
    })
    expect(computerComparedWith(row)).toEqual({ ids: ['line:macbook-air:m2'], count: 8 })
  })
  it('un combo se mide contra todas sus piezas, no contra la primera', () => {
    const valuation = {
      parts: [part('cpu', 'cpu:a'), part('ram', 'ram:b'), part('motherboard', 'motherboard:c')],
      reference: 'used',
    }
    const everyPart = { ids: ['cpu:a', 'ram:b', 'motherboard:c'], count: null }
    for (const opportunity of [{ reference: 'used', n: 0 }, null])
      expect(computerComparedWith(computer({ kind: 'combo', valuation, opportunity }))).toEqual(
        everyPart
      )
  })
  it('una PC contra sus piezas usadas: un grupo por pieza, sin repetir ni contar las que no tienen', () => {
    const row = computer({
      kind: 'desktop',
      kindGroup: 'computer',
      valuation: {
        parts: [
          part('cpu', 'cpu:a'),
          part('ram', 'ram:b'),
          part('ram', 'ram:b'),
          part('psu', null),
        ],
        reference: 'used',
      },
      opportunity: { reference: 'used', n: 0 },
    })
    expect(computerComparedWith(row)).toEqual({ ids: ['cpu:a', 'ram:b'], count: null })
  })
  it('contra piezas nuevas, o en una fila anterior a los ids, no hay lista ni botón', () => {
    const nothing = { ids: [], count: null }
    const against = (reference: string, parts: unknown[]) =>
      computer({ valuation: { parts, reference }, opportunity: null })
    expect(computerComparedWith(against('new', [part('cpu', 'cpu:a')]))).toEqual(nothing)
    const old = against('used', [{ ...part('cpu', null), usedSlug: undefined }])
    expect(computerComparedWith(old)).toEqual(nothing)
    expect(computerComparablesSource(old)).toBeNull()
  })
  it('el botón pregunta por el aviso', () => {
    expect(computerComparablesSource(computer())).toEqual({
      from: '/api/computadoras/comparables?aviso=fb-1415559167398416',
      count: 6,
    })
  })
})

const peer = (key: string, priceUsd: number) => ({
  key,
  source: 'mercadolibre' as const,
  sourceName: 'Mercado Libre',
  title: `Hilux ${key}`,
  year: 2018,
  km: 90_000,
  priceUsd,
  trim: 'SRV',
  engine: '2.8',
  sellerType: null,
  permalink: 'https://auto.mercadolibre.com.uy/MLU-700355317-x-_JM',
  lastSeen: '2026-12-24T00:00:00.000Z',
})
const opportunity = {
  subject: { key: 'ml-MLU1000000', brand: 'Toyota', model: 'Hilux', year: 2018, priceUsd: 20_000 },
  sample: { median: 29_000, n: 2 },
  comparables: [peer('ml-MLU2000000', 30_000), peer('ml-MLU3000000', 28_000)],
} as unknown as PublicCarOpportunityItem

describe('autos', () => {
  it('sólo una oportunidad tiene muestra', () => {
    expect(carComparablesSource({ key: 'ml-MLU1000000', opportunity: null })).toBeNull()
    const found = { tier: 'solida', gap: 0.3, median: 29_000, n: 8 }
    expect(
      carComparablesSource({
        key: 'ml-MLU1000000',
        opportunity: found,
      } as unknown as PublicCarListing)
    ).toEqual({ from: '/api/cars/comparables?aviso=ml-MLU1000000', count: 8 })
  })
  it('del más barato al más caro; con ficha propia sólo los que siguen publicados', () => {
    const row = {
      key: 'ml-MLU3000000',
      price: 1_120_000,
      currency: 'UYU',
      priceUsd: 28_000,
      picture: 'https://p',
      department: 'Salto',
    }
    const group = carComparablesGroup(
      opportunity,
      new Map([['ml-MLU3000000', row as unknown as PublicCarListing]])
    )
    expect(group.items.map(item => item.id)).toEqual(['ml-MLU3000000', 'ml-MLU2000000'])
    expect(group.items[0]).toMatchObject({
      to: '/autos-usados-uruguay/ml-MLU3000000',
      currency: 'UYU',
      image: 'https://p',
    })
    expect(group.items[1]).toMatchObject({ to: null, currency: 'USD', price: 30_000, image: null })
    expect(group.items[1]!.href).toContain('mercadolibre')
  })
})

// ── Las dos rutas ───────────────────────────────────────────────────────────
const connectDb = vi.fn()
const computerRow = vi.fn()
const listedRows = vi.fn()
const storedGroups = vi.fn()
const askedGroups: unknown[] = []
const loadCarOpportunities = vi.fn()
const chain = (lean: () => unknown) => {
  const query: Record<string, unknown> = {}
  for (const link of ['select', 'maxTimeMS']) query[link] = () => query
  query.lean = async () => lean()
  return query
}
vi.mock('../../server/utils/db', () => ({ connectDb }))
vi.mock('../../server/models/ComputerCatalog', () => ({
  ComputerCatalogModel: { findOne: () => chain(computerRow), find: () => chain(listedRows) },
}))
vi.mock('../../server/models/ComputerComparable', () => ({
  ComputerComparableModel: {
    find: (filter: unknown) => {
      askedGroups.push(filter)
      return chain(storedGroups)
    },
  },
}))
vi.mock('../../server/models/CarCatalog', () => ({
  CarCatalogModel: { find: () => chain(() => []) },
}))
vi.mock('../../server/utils/cars', () => ({
  carListingProjection: {},
  publicCarRow: (row: unknown) => row,
  loadCarOpportunities,
}))
vi.mock('../../server/utils/facebookCovers', () => ({
  withFacebookCovers: async (rows: Array<{ href: string | null }>) =>
    rows.map(row => (row.href?.includes('facebook') ? { ...row, image: 'https://copy' } : row)),
}))
vi.mock('../../server/utils/facebookDates', () => ({
  facebookPublishedAt: async (ids: string[]) =>
    new Map(ids.map(id => [id, '2026-10-05T14:00:00.000Z'])),
}))
const { getQuery } = installNitroGlobals()
const headers = new Map<string, string>()
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) =>
  headers.set(name, value)
)
const computers = (await import('../../server/api/computadoras/comparables.get')).default
const cars = (await import('../../server/api/cars/comparables.get')).default

const stored = (id: string, slugs: string[]) => ({
  id,
  label: `${id} usada`,
  medianUsd: 197,
  n: slugs.length,
  items: slugs.map((slug, index) => ({
    slug,
    source: 'facebook',
    title: slug,
    url: `https://www.facebook.com/marketplace/item/${slug.slice(3)}/`,
    image: null,
    price: 7_000 + index,
    currency: 'UYU',
    priceUsd: 175 + index,
    department: 'Montevideo',
    city: 'Montevideo',
    lastSeen: '2026-12-20',
  })),
})

describe('/api/computadoras/comparables', () => {
  beforeEach(() => {
    headers.clear()
    askedGroups.length = 0
    connectDb.mockReset().mockResolvedValue(undefined)
    getQuery.mockReturnValue({ aviso: 'fb-1415559167398416' })
    computerRow.mockReset().mockReturnValue(computer())
    listedRows.mockReset().mockReturnValue([{ slug: 'fb-2000000' }])
    storedGroups
      .mockReset()
      .mockReturnValue([stored('cpu:ryzen-5-5600x', ['fb-2000000', 'fb-3000000'])])
  })

  it('contesta la muestra guardada, con la foto copiada y la fecha de cada aviso', async () => {
    const answer = await computers({} as never)
    expect(askedGroups).toEqual([{ id: { $in: ['cpu:ryzen-5-5600x'] } }])
    expect(answer).toMatchObject({ priceUsd: 95, groups: [{ medianUsd: 197, n: 2 }] })
    expect(answer.groups[0]!.items).toMatchObject([
      {
        id: 'fb-2000000',
        to: '/computadoras-usadas-uruguay/aviso/fb-2000000',
        image: 'https://copy',
        publishedAt: '2026-10-05T14:00:00.000Z',
        own: false,
      },
      // Ya no está en el directorio: sin ficha propia, con el enlace al aviso.
      { id: 'fb-3000000', to: null, href: 'https://www.facebook.com/marketplace/item/3000000/' },
    ])
    expect(headers.get('cache-control')).toContain('public')
  })
  it('un slug imposible es 404 sin tocar la base, y uno que no está también', async () => {
    getQuery.mockReturnValue({ aviso: "fb-1'; drop" })
    await expect(computers({} as never)).rejects.toMatchObject({ statusCode: 404 })
    expect(connectDb).not.toHaveBeenCalled()
    getQuery.mockReturnValue({ aviso: 'fb-1415559167398416' })
    computerRow.mockReturnValue(null)
    await expect(computers({} as never)).rejects.toMatchObject({ statusCode: 404 })
  })
  it('la base caída es 503 y no se guarda en caché', async () => {
    connectDb.mockRejectedValue(new Error('down'))
    await expect(computers({} as never)).rejects.toMatchObject({ statusCode: 503 })
    expect(headers.get('cache-control')).toBe('no-store')
  })
  it('antes de la primera corrida contesta sin grupos', async () => {
    storedGroups.mockReturnValue([])
    expect(await computers({} as never)).toEqual({ priceUsd: 95, groups: [] })
  })
})

describe('/api/cars/comparables', () => {
  it('la muestra de la oportunidad, y 404 si el auto no es una', async () => {
    connectDb.mockReset().mockResolvedValue(undefined)
    loadCarOpportunities.mockResolvedValue({ items: [opportunity] })
    getQuery.mockReturnValue({ aviso: 'ml-MLU1000000' })
    const answer = await cars({} as never)
    expect(answer).toMatchObject({ priceUsd: 20_000, groups: [{ medianUsd: 29_000 }] })
    expect(answer.groups[0]!.items).toHaveLength(2)
    getQuery.mockReturnValue({ aviso: 'ml-MLU9999999' })
    await expect(cars({} as never)).rejects.toMatchObject({ statusCode: 404 })
  })
})
