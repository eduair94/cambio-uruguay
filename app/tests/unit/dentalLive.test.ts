// Del directorio de dentistas a los precios de /precios-dentista-uruguay, y las dos rutas que los sirven.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dentalLivePrices, dentalTreatmentOf } from '../../utils/dentalLive'
import {
  DENTAL_TREATMENTS,
  dentalClinicRange,
  dentalClinicRows,
  dentalTreatment,
} from '../../utils/dentalPrices'
import type { NegocioEntry, NegocioPrice } from '../../utils/negocios'
import { installNitroGlobals } from './helpers/nitro'

const mocks = vi.hoisted(() => ({ connectDb: vi.fn(), readNegocios: vi.fn(), findOne: vi.fn() }))
vi.mock('../../server/utils/db', () => ({ connectDb: mocks.connectDb }))
vi.mock('../../server/utils/negocios', () => ({
  readNegocios: mocks.readNegocios,
  negociosCacheControl: (found: boolean) => (found ? 'public' : 'no-store'),
}))
vi.mock('../../server/models/DentalPriceCheck', () => ({
  DentalPriceCheckModel: { findOne: mocks.findOne },
}))
installNitroGlobals()
const setResponseHeader = vi.fn()
vi.stubGlobal('setResponseHeader', setResponseHeader)

const price = (over: Partial<NegocioPrice> = {}): NegocioPrice => ({
  service: 'limpieza',
  label: 'Limpieza',
  amount: 2_000,
  currency: 'UYU',
  kind: 'precio',
  quote: 'Limpieza $ 2.000',
  url: 'https://www.cadena.uy/precios',
  ...over,
})
const entry = (slug: string, over: Partial<NegocioEntry> = {}) =>
  ({
    slug,
    name: `Cadena ${slug}`,
    address: `${slug} 100`,
    locality: 'Montevideo',
    department: 'Montevideo',
    reviews: 10,
    website: 'https://www.cadena.uy/',
    siteReadAt: '2027-01-10',
    prices: [price()],
    ...over,
  }) as NegocioEntry

describe('los precios del directorio', () => {
  it('una cadena es una sola clínica, con todas sus direcciones y la ficha más opinada', () => {
    const live = dentalLivePrices([
      entry('centro'),
      entry('costa', {
        website: 'https://cadena.uy/costa',
        locality: 'Ciudad de la Costa',
        reviews: 90,
        siteReadAt: '2027-01-12',
      }),
    ])
    expect(live).toEqual([
      {
        service: 'limpieza',
        treatment: 'limpieza',
        label: 'Limpieza',
        amount: 2_000,
        currency: 'UYU',
        kind: 'precio',
        url: 'https://www.cadena.uy/precios',
        readAt: '2027-01-12',
        name: 'Cadena costa',
        address: 'costa 100 y centro 100',
        city: 'Ciudad de la Costa y Montevideo',
        ficha: '/negocios-uruguay/dentistas/local/costa',
      },
    ])
    const { regular } = dentalClinicRows('2027-01-20', { live, checks: [] })
    expect(regular.filter(({ host }) => host === 'cadena.uy')).toHaveLength(1)
    // Suma una sola a las que ya estaban.
    const before = dentalClinicRows('2027-01-20').regular
    const count = (rows: typeof before) =>
      dentalClinicRange(dentalTreatment('limpieza')!, rows)!.count
    expect(count(regular)).toBe(count(before) + 1)
  })

  it('la cuota de un plan es su precio por mes', () => {
    const plan = price({ service: 'plan', label: 'Plan individual', quote: '', kind: 'mensual' })
    expect(dentalLivePrices([entry('a', { prices: [{ ...plan, amount: 500 }] })])).toMatchObject([
      { treatment: 'plan-individual', amount: 500, kind: 'precio' },
    ])
  })

  it('una cuota mensual no es un precio, y sin lectura del sitio no hay nada', () => {
    expect(dentalLivePrices([entry('a', { prices: [price({ kind: 'mensual' })] })])).toEqual([])
    expect(dentalLivePrices([entry('a', { siteReadAt: null })])).toEqual([])
  })

  it('reconoce el tratamiento por lo que dice la clínica, y ante la duda no elige', () => {
    const of = (service: string, label: string, quote = label) =>
      dentalTreatmentOf({ service, label, quote })
    expect(of('conducto', 'Endodoncia', 'Endodoncia molar $ 9.000')).toBe('conducto-muela')
    expect(of('conducto', 'Conducto en premolar')).toBe('conducto-premolar')
    expect(of('conducto', 'Tratamiento de conducto')).toBe('conducto')
    expect(of('conducto', 'Endodoncia', 'Premolar o molar $ 9.000')).toBeNull()
    expect(of('implante', 'Implante sin corona')).toBe('implante')
    expect(of('implante', 'Implante con la corona')).toBe('implante-corona')
    expect(of('implante', 'Implante', 'Implante, no incluye corona')).toBe('implante')
    expect(of('implante', 'Implante')).toBeNull()
    expect(of('corona', 'Corona de porcelana')).toBeNull()
    expect(of('corona', 'Corona de circonio', 'Corona de zirconio')).toBe('corona')
    expect(of('protesis', 'Prótesis', 'Prótesis parcial de cromo')).toBe('protesis-cromo')
    expect(of('protesis', 'Prótesis completa')).toBe('protesis-completa')
    expect(of('protesis', 'Prótesis fija')).toBeNull()
    expect(of('protesis', 'Prótesis completa superior e inferior')).toBeNull()
    expect(of('blanqueamiento', 'Blanqueamiento LED')).toBe('blanqueamiento-consultorio')
    expect(of('blanqueamiento', 'Blanqueamiento con cubetas')).toBe('blanqueamiento-casa')
    expect(of('blanqueamiento', 'Blanqueamiento')).toBeNull()
    expect(of('extraccion', 'Extracción quirúrgica')).toBeNull()
    expect(of('consulta', 'Consulta')).toBe('consulta')
    expect(of('consulta', 'Consulta odontopediátrica')).toBe('ninos')
    expect(of('consulta', 'Consulta de urgencia')).toBeNull()
    expect(of('plan', 'Plan')).toBeNull()
    expect(of('plan', 'Plan individual')).toBe('plan-individual')
    expect(of('plan', 'Plan familiar', 'Plan familiar, 4 personas')).toBe('plan-familiar')
  })
})

describe('las rutas', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(mock => mock.mockReset())
    setResponseHeader.mockReset()
  })
  const checksAre = (doc: unknown) =>
    mocks.findOne.mockReturnValue({
      select: () => ({ maxTimeMS: () => ({ lean: async () => doc }) }),
    })
  const snapshot = (entries: NegocioEntry[], days = 0) => ({
    generatedAt: new Date(Date.now() - days * 86_400_000).toISOString(),
    entries,
  })
  const clinics = async () =>
    ((await import('../../server/api/dentista/precios/clinicas.get')).default as any)({})

  it('/clinicas junta el directorio y la última revisión, campo por campo', async () => {
    mocks.readNegocios.mockResolvedValue(snapshot([entry('centro')]))
    const check = { id: 'x', askedAt: '2027-01-10', okAt: null, misses: 0 }
    checksAre({ prices: [{ ...check, otro: 1 }] })
    const body = await clinics()
    expect(body.live).toHaveLength(1)
    expect(JSON.stringify(body)).not.toContain('Limpieza $ 2.000')
    expect(body.checks).toEqual([check])
    expect(setResponseHeader).toHaveBeenCalledWith({}, 'cache-control', 'public')
  })

  it('/clinicas con la base caída no se guarda y recuerda la última revisión', async () => {
    const check = { id: 'x', askedAt: '2027-01-10', okAt: null, misses: 2 }
    mocks.readNegocios.mockResolvedValue(null)
    checksAre({ prices: [check] })
    await clinics()
    mocks.connectDb.mockRejectedValue(new Error('caída'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await clinics()).toEqual({ live: [], checks: [check] })
    expect(setResponseHeader).toHaveBeenLastCalledWith({}, 'cache-control', 'no-store')
  })

  it('/clinicas no hace esperar a la página si la base está colgada', async () => {
    vi.useFakeTimers()
    mocks.readNegocios.mockReturnValue(new Promise(() => {}))
    mocks.connectDb.mockReturnValue(new Promise(() => {}))
    const answer = clinics()
    await vi.advanceTimersByTimeAsync(2_500)
    expect((await answer).live).toEqual([])
    vi.useRealTimers()
  })

  it('/clinicas calla las promociones si el directorio dejó de actualizarse', async () => {
    const promo = entry('centro', { prices: [price({ kind: 'promo' }), price({ amount: 2_500 })] })
    checksAre(null)
    mocks.readNegocios.mockResolvedValue(snapshot([promo]))
    expect((await clinics()).live).toHaveLength(2)
    mocks.readNegocios.mockResolvedValue(snapshot([promo], 4))
    expect((await clinics()).live).toMatchObject([{ amount: 2_500 }])
  })

  it('/fuentes da cada precio cargado a mano una vez y las listas oficiales', async () => {
    const { default: get } = await import('../../server/api/dentista/precios/fuentes.get')
    const { prices, lists } = (get as any)({})
    const all = DENTAL_TREATMENTS.flatMap(({ clinics: own }) => own)
    expect(prices).toHaveLength(all.length)
    expect(new Set(prices.map(({ id }: { id: string }) => id)).size).toBe(all.length)
    for (const one of lists) {
      // Su propio nombre tiene que pasar el filtro con el que se busca una más nueva.
      expect(one.url.split('/').at(-1).toLowerCase()).toContain(one.named)
    }
  })
})
