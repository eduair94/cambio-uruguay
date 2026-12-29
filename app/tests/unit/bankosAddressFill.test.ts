import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Sin base: cada dirección queda en la memoria del proceso.
vi.mock('../../server/utils/db', () => ({ connectDb: async () => undefined }))
vi.mock('../../server/models/BankosLocationAddress', () => ({
  BankosLocationAddressModel: {
    updateOne: async () => undefined,
    find: () => {
      throw new Error('sin base')
    },
  },
}))

const points = (name: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    locationId: `${name}-${index}`,
    lat: -34.9 + index / 1000,
    lng: -56.1,
  }))

describe('las direcciones de los locales de una marca', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('las completa todas, sin tope', async () => {
    const ask = vi.fn(async () => Response.json({ status: 'ZERO_RESULTS', results: [] }))
    vi.stubGlobal('fetch', ask)
    const { fillBankosAddresses } = await import('../../server/utils/bankosLocationAddress')
    await fillBankosAddresses(points('a', 400), new Map())
    expect(ask).toHaveBeenCalledTimes(400)
  })

  it('con Google caído deja de insistir', async () => {
    const ask = vi.fn(async () => {
      throw new Error('caído')
    })
    vi.stubGlobal('fetch', ask)
    const { fillBankosAddresses } = await import('../../server/utils/bankosLocationAddress')
    await fillBankosAddresses(points('b', 400), new Map())
    expect(ask).toHaveBeenCalledTimes(5)
  })
})
