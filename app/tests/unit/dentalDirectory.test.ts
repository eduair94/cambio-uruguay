// Los precios de la guía de dentistas en la ficha de cada clínica del directorio.
import { describe, expect, it } from 'vitest'
import { withDentalPrices } from '../../utils/dentalDirectory'
import { dentalLivePrices } from '../../utils/dentalLive'
import { DENTAL_CLINICS, DENTAL_TREATMENTS, dentalPriceId } from '../../utils/dentalPrices'
import type { NegocioEntry, NegocioPrice, NegociosSnapshot } from '../../utils/negocios'

const DAY = '2026-12-27'
const entry = (patch: Partial<NegocioEntry>) =>
  ({
    placeId: 'p',
    slug: 's',
    website: null,
    instagram: null,
    prices: [],
    ...patch,
  }) as NegocioEntry
const read = (patch: Partial<NegocioPrice>): NegocioPrice => ({
  service: 'limpieza',
  label: 'Limpieza',
  amount: 2_000,
  currency: 'UYU',
  kind: 'precio',
  quote: 'Limpieza $ 2.000',
  url: 'https://otra.uy/',
  ...patch,
})
const enriched = (
  one: Partial<NegocioEntry>,
  checks = [] as Parameters<typeof withDentalPrices>[1]
) => withDentalPrices({ entries: [entry(one)] } as NegociosSnapshot, checks, DAY).entries[0]!
const amounts = ({ prices }: NegocioEntry, treatment: string) =>
  prices.filter(price => price.treatment === treatment).map(price => price.amount)

describe('withDentalPrices', () => {
  it('suma los precios cargados a mano a la clínica que enlaza ese sitio', () => {
    const cado = enriched({ website: 'http://cadosalto.uy/contacto' })
    expect(amounts(cado, 'limpieza')).toEqual([2_500])
    expect(cado.prices.every(price => price.seenAt === DAY)).toBe(true)
    // En el orden de los tratamientos, y no en el de carga.
    expect(cado.prices[0]!.service).toBe('consulta')
  })

  it('la promoción de una cadena va sólo a las sucursales que nombra, y cuando empezó', () => {
    const website = 'https://espaciodental.uy/'
    const chain = ['Carlos Roxlo 1331', 'Av. 8 de Octubre 4645', 'Jose Enrique Rodo 362'].map(
      address => entry({ address, website })
    )
    const promos = (today: string) =>
      withDentalPrices({ entries: chain } as NegociosSnapshot, [], today).entries.map(one =>
        one.prices.map(({ amount }) => amount)
      )
    expect(promos('2027-01-10')).toEqual([[2_990, 6_900], [2_990, 6_900], []])
    expect(promos('2026-12-31')).toEqual([[], [], []])
  })

  it('en Instagram es la cuenta y no el dominio', () => {
    const gso = DENTAL_CLINICS.gso.site
    expect(amounts(enriched({ instagram: gso }), 'limpieza')).toEqual([1_500])
    expect(enriched({ instagram: 'https://www.instagram.com/otra/' }).prices).toEqual([])
  })

  it('una que no enlaza su sitio se reconoce por su ficha de Google', () => {
    const toscas = enriched({ placeId: 'ChIJT_rjeGH3n5URZy4Zum9eQOU' })
    expect(amounts(toscas, 'limpieza')).toEqual([1_700])
  })

  it('lo que leyó el directorio dice qué tratamiento es, o que no se sabe', () => {
    const { prices } = enriched({
      website: 'https://otra.uy/',
      siteReadAt: DAY,
      prices: [
        read({}),
        read({ service: 'protesis', label: 'Prótesis', quote: 'Prótesis desde $ 6.500' }),
        read({ service: 'brackets', label: 'Brackets: control', quote: 'x', kind: 'mensual' }),
        read({ service: 'brackets', label: 'Brackets: colocación', quote: 'x', kind: 'mensual' }),
      ],
    })
    expect(prices.map(price => price.treatment)).toEqual([
      'limpieza',
      'brackets-control',
      null,
      null,
    ])
  })

  it('el mismo precio leído por los dos lados sale una vez', () => {
    const { prices } = enriched({
      website: 'https://www.cadosalto.uy/',
      siteReadAt: DAY,
      prices: [read({ amount: 2_500, url: 'https://www.cadosalto.uy/limpieza' })],
    })
    expect(prices.filter(price => price.service === 'limpieza')).toMatchObject([
      { amount: 2_500, quote: 'Limpieza $ 2.000' },
    ])
  })

  it('uno que la revisión dejó de encontrar no se muestra', () => {
    const price = DENTAL_TREATMENTS.find(({ key }) => key === 'limpieza')!.clinics.find(
      ({ clinic }) => clinic === 'cado'
    )!
    const id = dentalPriceId('limpieza', price)
    const gone = { id, askedAt: DAY, okAt: null, misses: 2 }
    expect(amounts(enriched({ website: 'https://cadosalto.uy' }, [gone]), 'limpieza')).toEqual([])
  })

  it('los cargados a mano no vuelven a la guía como leídos por el directorio', () => {
    const cado = enriched({ website: 'https://cadosalto.uy', siteReadAt: DAY })
    expect(cado.prices.length).toBeGreaterThan(3)
    expect(dentalLivePrices([cado])).toEqual([])
  })
})
