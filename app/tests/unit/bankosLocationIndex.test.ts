// El sitemap declara un local sólo si su página existe. Salía de Bankos solo y la página del
// catálogo fusionado: diez locales que el contraste oficial había sacado contestaban 404.
import { expect, it, vi } from 'vitest'
import { loadIndexableBankosLocationIds } from '../../server/utils/bankosLocationIndex'

vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/models/BankosBrandInfo', () => ({
  BankosBrandInfoModel: {
    find: () => ({
      lean: () => ({ maxTimeMS: async () => [{ brandId: 'moby', summary: 'Bar' }] }),
    }),
  },
}))
vi.mock('../../server/utils/bankosLocationAddress', () => ({
  cachedBankosAddresses: async (points: Array<{ locationId: string }>) =>
    new Map(points.map(p => [p.locationId, { status: 'ok', address: 'Rincón 123' }])),
}))

const local = (locationId: string, extra = {}) => ({
  locationId,
  brandId: 'moby',
  location: { coordinates: [-56.16, -34.91] },
  ...extra,
})

function catalog(ids: string[], onlyLocationIds?: string[]) {
  return {
    brands: { moby: { brandId: 'moby', name: 'Moby Dick', categories: ['Restaurantes'] } },
    locations: Object.fromEntries(
      ids.map(id => [id, local(id, id.startsWith('kingui-') ? { source: 'kingui' } : {})])
    ),
    bankBrands: {
      itau: {
        moby: {
          creditDescription: '20% con crédito',
          debitDescription: null,
          hasCredit: true,
          hasDebit: false,
          availableDays: null,
          ...(onlyLocationIds ? { onlyLocationIds } : {}),
        },
      },
    },
    brandLocations: { moby: ids },
  }
}

it('declara sólo los locales que la página contesta y que publica Bankos', async () => {
  const bankos = catalog(['moby-1', 'moby-2', 'moby-3'])
  // El contraste oficial sacó moby-3 y dejó a moby-2 sin emisor; Tengui sumó uno propio.
  const merged = catalog(['moby-1', 'moby-2', 'kingui-a'], ['moby-1', 'kingui-a'])
  expect(await loadIndexableBankosLocationIds(merged, bankos)).toEqual(['moby-1'])
  expect(await loadIndexableBankosLocationIds(bankos, bankos)).toEqual([
    'moby-1',
    'moby-2',
    'moby-3',
  ])
})
