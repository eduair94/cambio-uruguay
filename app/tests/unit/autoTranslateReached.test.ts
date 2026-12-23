import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pageLocales } from '../../utils/autoTranslate'

// 2026-12-23: the job read /alquileres-uruguay again, its new text was not translated yet, its
// coverage in French fell to 0.4 and /fr/alquileres-uruguay answered 301 to the Spanish page, with
// a day of cache. 141 pages were in that state in French alone.

const rows = new Map<string, Record<string, unknown>>()
vi.mock('mongoose', () => {
  const connection = {
    readyState: 1,
    db: {
      collection: () => ({
        findOne: async ({ _id }: { _id: string }) => rows.get(_id) ?? null,
        find: () => ({
          toArray: async () => [...rows].map(([_id, row]) => ({ _id, ...row })),
        }),
      }),
    },
  }
  return { default: { connection }, connection }
})

vi.mock('../../server/utils/db', () => ({ connectDb: async () => undefined }))
vi.stubGlobal('useRuntimeConfig', () => ({ mongoUri: 'mongodb://test' }))

describe('los idiomas de una página', () => {
  it('son los que pasan el umbral y los que ya había alcanzado', () => {
    expect(pageLocales({ cov: { en: 1, fr: 0.4, de: 0.89 } })).toEqual(['en'])
    expect(pageLocales({ cov: { en: 1, fr: 0.4 }, reached: ['en', 'fr'] })).toEqual(['en', 'fr'])
    expect(pageLocales({})).toEqual([])
  })
})

describe('el servidor', () => {
  beforeEach(() => {
    rows.clear()
    vi.resetModules()
  })

  it('sigue sirviendo en francés una página cuyo texto nuevo está en la cola', async () => {
    rows.set('/alquileres-uruguay', { cov: { en: 1, fr: 0.4 }, reached: ['en', 'fr'] })
    rows.set('/nueva', { cov: { en: 1, fr: 0.4 }, reached: ['en'] })
    const store = await import('../../server/utils/autoTranslateStore')
    expect(await store.translatedLocales('/alquileres-uruguay')).toEqual(['en', 'fr'])
    expect(await store.translatedLocales('/nueva')).toEqual(['en'])
    expect((await store.allTranslatedPages()).get('/alquileres-uruguay')).toEqual(['en', 'fr'])
  })
})
