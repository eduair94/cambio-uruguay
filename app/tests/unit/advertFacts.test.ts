import { describe, expect, it } from 'vitest'
import { CAR_CLAIMS, MOTO_CLAIMS, RENTAL_CLAIMS, SALE_CLAIMS } from '../../../mcp/src/advertFacts'
import { landCard, type StoredLand } from '~/server/utils/landPublic'
import { publicPropertySaleSummary } from '~/server/utils/propertySalesPublic'
import { publicRentalAdvertisers } from '~/server/utils/rentalDetail'
import {
  ADVERT_CLAIM_LABELS,
  CAR_ADVERT_CLAIMS,
  MOTO_ADVERT_CLAIMS,
  RENTAL_ADVERT_CLAIMS,
  SALE_ADVERT_CLAIMS,
  advertClaimsLabel,
  advertClaimsOf,
  advertEntryFits,
  advertEntryOf,
  advertFactsMatch,
  advertFactsRow,
  advertFilterList,
  advertFinancingShort,
  advertPlans,
  advertSayings,
  rentalAdvertFacts,
  rentalAdvertRow,
  rentalAdvertTerms,
  type AdvertFacts,
} from '~/utils/advertFacts'
import { ADVERT_CLAIMS, type FinancingPlan } from '~/utils/advertFactsPublic'
import { carsFilterChips, carsMatch, carsQueryParams, normalizeCarsQuery } from '~/utils/cars'
import { landNormalizeQuery, landQueryParams } from '~/utils/land'
import { landSearch } from '~/utils/landSearch'
import { listingAlertChips } from '~/utils/listingAlerts'
import { motoFilterChips, motoMatch, motoNormalizeQuery, motoQueryParams } from '~/utils/motos'
import {
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
  type PropertySaleSummary,
} from '~/utils/propertySales'
import { propertySalesStages } from '~/utils/propertySalesQuery'
import { normalizeRentalAlertFilters } from '~/utils/rentalAlerts'
import {
  buildRentalFilter,
  normalizeRentalQuery,
  rentalOfferMatchesQuery,
  rentalQueryToParams,
  type RentalOffer,
} from '~/utils/rentals'
import { LAND_NOW, landCardOf, landIndexOf, landRow } from './helpers/landRows'

const plan = (over: Partial<FinancingPlan> = {}): FinancingPlan => ({
  fundedPct: null,
  downPct: null,
  down: null,
  months: null,
  instalment: null,
  clearing: null,
  onlyId: null,
  entryUsd: null,
  ...over,
})
/** Una automotora: el banco financia todo, y la casa pide la mitad. */
const DEALER: AdvertFacts = {
  says: ['financia', 'financia_banco', 'financia_casa', 'sin_entrega', 'permuta'],
  financing: {
    bank: plan({ fundedPct: 100, months: 60, entryUsd: 0 }),
    house: plan({ downPct: 50, clearing: true, entryUsd: 4750 }),
    other: null,
    works: null,
    entryUsd: 0,
  },
}

describe('lo que se puede pedir', () => {
  it('tiene un nombre para cada dicho y el MCP ofrece los mismos en cada directorio', () => {
    expect(Object.keys(ADVERT_CLAIM_LABELS).sort()).toEqual([...ADVERT_CLAIMS].sort())
    expect([...CAR_CLAIMS].sort()).toEqual(advertFilterList(CAR_ADVERT_CLAIMS).sort())
    expect([...MOTO_CLAIMS].sort()).toEqual(advertFilterList(MOTO_ADVERT_CLAIMS).sort())
    expect([...SALE_CLAIMS].sort()).toEqual(advertFilterList(SALE_ADVERT_CLAIMS).sort())
    expect([...RENTAL_CLAIMS].sort()).toEqual([...RENTAL_ADVERT_CLAIMS].sort())
  })

  it('lee la dirección y lo que se escribe, y descarta lo que no conoce', () => {
    const allowed = advertFilterList(CAR_ADVERT_CLAIMS)
    expect(advertClaimsOf('permuta,financia,cualquiera', allowed)).toEqual(['financia', 'permuta'])
    expect(advertClaimsOf(['clearing'], allowed)).toEqual(['clearing'])
    expect(advertClaimsOf(undefined, allowed)).toEqual([])
    expect(advertEntryOf('5.000')).toBe(5000)
    expect(advertEntryOf('5,000')).toBe(5000)
    expect(advertEntryOf(3000.4)).toBe(3000)
    for (const nothing of ['', '0', 'mil', null, undefined, -5])
      expect(advertEntryOf(nothing), String(nothing)).toBeNull()
    expect(advertEntryOf('99999999')).toBe(500_000)
  })

  it('con el crédito de quien vende elegido, la entrega es la de ese crédito', () => {
    expect(advertEntryFits(DEALER, 3000)).toBe(true)
    expect(advertEntryFits(DEALER, 3000, ['financia_casa'])).toBe(false)
    expect(advertEntryFits(DEALER, 5000, ['financia_casa'])).toBe(true)
    expect(advertEntryFits(null, 5000)).toBe(false)
    expect(advertFactsMatch(['permuta'], 3000)).toEqual([
      { 'advert.says': { $all: ['permuta'] } },
      { 'advert.financing.entryUsd': { $type: 'number', $lte: 3000 } },
    ])
    expect(advertFactsMatch(['clearing'], 3000)[1]).toEqual({
      $or: [
        { 'advert.financing.house.entryUsd': { $type: 'number', $lte: 3000 } },
        { 'advert.financing.other.entryUsd': { $type: 'number', $lte: 3000 } },
      ],
    })
    expect(advertFactsMatch([], null)).toEqual([])
  })
})

describe('cómo se nombra lo elegido', () => {
  it('es una sola frase', () => {
    expect(advertClaimsLabel(['servicios_incluidos'])).toBe('Incluye agua, luz o internet')
    expect(advertClaimsLabel(['financia', 'permuta', 'unico_dueno'])).toBe(
      'Ofrece financiación, acepta permuta y único dueño'
    )
    expect(advertClaimsLabel([])).toBe('')
  })
})

describe('cada directorio con el mismo filtro', () => {
  const raw = { dice: 'financia_casa,permuta', entregaMax: '5000' }

  it('autos: la dirección vuelve igual, filtra y deja una ficha por filtro', () => {
    const query = normalizeCarsQuery(raw)
    expect(carsQueryParams(query)).toMatchObject(raw)
    expect(JSON.stringify(carsMatch(query, new Date(0), 1))).toContain('"advert.says"')
    const chips = carsFilterChips(query, { brands: [], models: [] }).map(chip => chip.label)
    expect(chips).toEqual(['Financia quien vende y acepta permuta', 'Entrega hasta US$\u00A05.000'])
  })

  it('motos', () => {
    const query = motoNormalizeQuery(raw)
    expect(motoQueryParams(query)).toMatchObject(raw)
    expect(JSON.stringify(motoMatch(query, '2027-01-01', 4))).toContain(
      '"advert.financing.house.entryUsd"'
    )
    expect(motoFilterChips(query)).toHaveLength(2)
  })

  it('viviendas en venta: convive con las palabras buscadas', () => {
    const query = normalizePropertySalesQuery({ ...raw, q: 'pocitos' })
    expect(propertySalesQueryToParams(query)).toMatchObject(raw)
    expect(propertySalesQueryToParams(normalizePropertySalesQuery({}))).toEqual({})
    const { $match } = propertySalesStages(query, 40)[0]!
    expect($match.$and).toHaveLength(3)
    expect($match.$and[0]).toEqual({ 'advert.says': { $all: ['financia_casa', 'permuta'] } })
    expect(propertySalesStages(normalizePropertySalesQuery({}), 40)[0]!.$match.$and).toBeUndefined()
    expect(listingAlertChips('sale-search', raw, 'es')).toEqual([
      'Financia quien vende y acepta permuta',
      'Entrega hasta US$\u00A05.000',
    ])
  })

  it('terrenos: «Que tenga» y la entrega', () => {
    const query = landNormalizeQuery({ tiene: 'financia-casa', entregamax: '5000' })
    expect(landQueryParams(query)).toEqual({ tiene: 'financia-casa', entregamax: '5000' })
    const rows = [
      landCardOf({ key: 'infocasas-1', advert: DEALER }),
      landCardOf({ key: 'infocasas-2', advert: null }),
      landCardOf({
        key: 'infocasas-3',
        advert: {
          says: ['financia', 'financia_casa'],
          financing: { ...DEALER.financing!, house: plan({ entryUsd: 9000 }) },
        },
      }),
    ]
    const found = landSearch(landIndexOf(rows), query, { now: LAND_NOW, words: null })
    expect(found.rows.map(({ key }) => key)).toEqual(['infocasas-1'])
  })

  it('alquileres: todo lo elegido lo dice un MISMO aviso', () => {
    const query = normalizeRentalQuery({ dice: 'vista_mar,servicios_incluidos,financia' })
    expect(query.dice).toEqual(['servicios_incluidos', 'vista_mar'])
    expect(rentalQueryToParams(query).dice).toBe('servicios_incluidos,vista_mar')
    const { filter } = buildRentalFilter(query, 10, 40)
    expect(JSON.stringify(filter)).toContain(
      '"advert.says":{"$all":["servicios_incluidos","vista_mar"]}'
    )
    const offer = (says: string[]) =>
      ({
        source: 'infocasas',
        priceUyu: 30_000,
        advert: { says, terms: {} },
      }) as unknown as RentalOffer
    expect(rentalOfferMatchesQuery(offer(['vista_mar']), query, 40)).toBe(false)
    expect(rentalOfferMatchesQuery(offer(['vista_mar', 'servicios_incluidos']), query, 40)).toBe(
      true
    )
    expect(
      rentalOfferMatchesQuery({ source: 'infocasas', priceUyu: 30_000 } as RentalOffer, query, 40)
    ).toBe(false)
  })

  it('una alerta de alquiler guarda lo elegido y rechaza lo que no filtra', () => {
    expect(
      normalizeRentalAlertFilters('rental-search', { department: 'Montevideo', dice: 'vista_mar' })
    ).toMatchObject({ dice: 'vista_mar' })
    expect(() =>
      normalizeRentalAlertFilters('rental-search', { department: 'Montevideo', dice: 'financia' })
    ).toThrow()
  })
})

describe('lo que sale de la API', () => {
  it('es sólo lo conocido, campo por campo', () => {
    const stored = { ...DEALER, phone: '099 000 000', says: [...DEALER.says, 'otra_cosa'] }
    expect(advertFactsRow(stored)).toEqual(DEALER)
    expect(advertFactsRow({ says: [], financing: null })).toBeNull()
    expect(advertFactsRow('texto')).toBeNull()
    expect(
      advertFactsRow({ says: ['permuta'], financing: { bank: { months: 'muchos' }, house: 3 } })
    ).toMatchObject({ financing: { bank: { months: null }, house: null } })
  })

  it('lo llevan la vivienda, el terreno y cada aviso de alquiler', () => {
    const sale = publicPropertySaleSummary({
      key: 'infocasas-1',
      price: { amount: 90_000, currency: 'USD' },
      advert: DEALER,
    } as unknown as PropertySaleSummary)
    expect(sale.advert).toEqual(DEALER)
    expect(landCard({ ...landRow(), advert: DEALER } as StoredLand).advert).toEqual(DEALER)
    const said = { says: ['vista_mar'], terms: { contractMonths: 24, depositMonths: null }, x: 1 }
    const rental = publicRentalAdvertisers({ offers: [{ url: '', advert: said }] } as never)
    expect(rental.offers[0]!.advert).toEqual({
      says: ['vista_mar'],
      terms: { contractMonths: 24, depositMonths: null },
    })
  })
})

describe('cómo se lee', () => {
  it('una grilla por forma de pago, y «≈» sólo en lo que calculamos', () => {
    const [house, bank] = advertPlans(DEALER)
    expect(house).toMatchObject({ id: 'house', estimated: true })
    expect(house!.facts).toEqual([
      { label: 'Entrega', value: '50\u00A0% (≈\u00A0US$\u00A04.750)' },
      { label: 'Clearing', value: 'Aceptan si estás' },
    ])
    expect(bank!.estimated).toBe(false)
    expect(bank!.facts[0]).toEqual({ label: 'Entrega', value: 'Sin entrega' })
  })

  it('no repite en la lista lo que ya dicen las cifras', () => {
    expect(advertSayings(DEALER)).toEqual(['Acepta permuta'])
    expect(advertSayings(DEALER, ['permuta'])).toEqual([])
    expect(advertSayings({ says: ['financia', 'financia_casa'], financing: null })).toEqual([
      'Financia quien vende',
    ])
    expect(advertSayings({ says: ['garantia_fabrica', 'garantia'], financing: null })).toEqual([
      'Garantía de fábrica',
    ])
  })

  it('en la tarjeta, una línea corta; nada si el aviso no ofrece', () => {
    expect(advertFinancingShort(DEALER)).toBe('sin entrega')
    expect(advertFinancingShort({ says: ['financia', 'financia_banco'], financing: null })).toBe(
      'con banco'
    )
    expect(advertFinancingShort({ says: ['permuta'], financing: null })).toBeNull()
    expect(advertFinancingShort(null)).toBeNull()
  })

  it('un alquiler suma lo que dicen sus avisos, y calla el plazo en que no coinciden', () => {
    const one = rentalAdvertRow({
      says: ['vista_mar'],
      terms: { contractMonths: 24, depositMonths: 1 },
    })
    const two = rentalAdvertRow({ says: ['al_frente'], terms: { contractMonths: 12 } })
    expect(rentalAdvertFacts([one, two, null]).says).toEqual(['al_frente', 'vista_mar'])
    expect(rentalAdvertTerms([one, two])).toEqual([{ label: 'Depósito', value: '1\u00A0mes' }])
    expect(rentalAdvertTerms([one, one])).toHaveLength(2)
    expect(rentalAdvertRow({ says: [], terms: {} })).toBeNull()
  })
})
