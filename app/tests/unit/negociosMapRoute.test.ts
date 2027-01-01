import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// 4J de Sentry (1/1/2027): el mapa de un rubro recién sumado contestaba 503 hasta la primera corrida de su
// job, y la lista de esa misma página decía que todavía no se había leído.
const db = vi.hoisted(() => ({
  unreadable: false,
  docs: {} as Record<string, unknown>,
  down: false,
  headers: {} as Record<string, string>,
}))
vi.mock('../../server/utils/db', () => ({
  connectDb: async () => {
    if (db.down) throw new Error('mongo is down')
  },
}))
vi.mock('../../server/models/BusinessDirectory', () => ({
  BusinessDirectoryModel: {
    distinct: async () => Object.keys(db.docs),
    findOne: ({ key }: { key: string }) => ({
      select: () => ({
        lean: async () => {
          if (db.unreadable) throw new Error('read failed')
          return db.docs[key] ?? null
        },
      }),
    }),
  },
}))
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('setResponseHeader', (_event: unknown, name: string, value: string) => {
  db.headers[name] = value
})
vi.mock('h3', () => ({
  createError: (error: { statusMessage: string }) =>
    Object.assign(new Error(error.statusMessage), error),
  getQuery: () => ({}),
  getRouterParam: (event: any) => event.rubro,
}))

const ask = async (rubro: string) => {
  const { default: handler } = await import('../../server/api/negocios/[rubro]/mapa.get')
  return (handler as unknown as (event: unknown) => Promise<unknown>)({ rubro })
}

describe('GET /api/negocios/<rubro>/mapa', () => {
  // La primera carga traduce toda la cadena de módulos; las de cada caso la encuentran hecha.
  beforeAll(() => import('../../server/api/negocios/[rubro]/mapa.get'), 60_000)
  beforeEach(() => {
    vi.resetModules()
    db.docs = { ferreterias: { key: 'ferreterias', generatedAt: '', sweptAt: null, entries: [] } }
    db.down = false
    db.unreadable = false
    db.headers = {}
  })

  it('un rubro que su job todavía no leyó es un mapa vacío que no se guarda', async () => {
    await expect(ask('farmacias')).resolves.toEqual({ items: [], total: 0 })
    expect(db.headers['cache-control']).toBe('no-store')
  })

  it('un rubro publicado se guarda', async () => {
    await expect(ask('ferreterias')).resolves.toEqual({ items: [], total: 0 })
    expect(db.headers['cache-control']).toContain('s-maxage')
  })

  it('si la base no contesta sigue siendo una falla: no dice que no hay ninguno', async () => {
    db.down = true
    await expect(ask('farmacias')).rejects.toMatchObject({ statusCode: 503 })
  })

  it('un rubro publicado que no se pudo leer es una falla, no un mapa vacío', async () => {
    db.unreadable = true
    await expect(ask('ferreterias')).rejects.toMatchObject({ statusCode: 503 })
  })
})
