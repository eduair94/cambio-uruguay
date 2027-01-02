import { describe, expect, it } from 'vitest'
import {
  carFuelEconomySource,
  carListedPriceNote,
  carOpportunityQueryParams,
  formatCarFuelEconomy,
  normalizeCarOpportunityQuery,
  carKeyValid,
  carSourceLabel,
  carYearText,
  carMarketSlugValid,
  carsFiltered,
  carsMatch,
  carsFilterChips,
  carsQueryParams,
  carsQueryWithout,
  carsSort,
  carsSortField,
  carTitleWithYear,
  formatCarKm,
  formatCarUsd,
  normalizeCarsQuery,
  queryCarOpportunities,
} from '../../utils/cars'
import type { PublicCarListing, PublicCarOpportunitySnapshot } from '../../utils/carsPublic'

const NOW = new Date('2026-09-16T12:00:00.000Z')

describe('normalizeCarsQuery', () => {
  it('keeps valid filters and drops everything else', () => {
    const query = normalizeCarsQuery({
      q: '  onix lt ',
      brand: 'chevrolet',
      model: 'chevrolet-onix',
      yearMin: '2015',
      yearMax: '3000',
      kmMax: '120000',
      l100Max: '7',
      priceMax: '15000',
      fuel: 'nafta',
      transmission: 'robot',
      department: 'Montevideo',
      seller: 'private',
      sort: 'price_asc',
      page: '2',
    })
    expect(query).toEqual({
      dice: [],
      entregaMax: null,
      estado: '',
      q: 'onix lt',
      brand: 'chevrolet',
      model: 'chevrolet-onix',
      yearMin: 2015,
      yearMax: null,
      kmMax: 120000,
      l100Max: 7,
      autonomiaMin: null,
      priceMin: null,
      priceMax: 15000,
      fuel: ['nafta'],
      transmission: '',
      body: '',
      size: [],
      sale: [],
      rep: [],
      repcosto: [],
      puntaje: [],
      doors: null,
      color: '',
      department: 'Montevideo',
      seller: 'private',
      source: '',
      priceDrop: false,
      opportunity: false,
      tier: '',
      noRisk: false,
      dealerBelow: false,
      sinceDays: null,
      sort: 'price_asc',
      page: 2,
      costKm: 12000,
      cover: 'soa',
      costMax: null,
      patenteMax: null,
    })
    expect(carsFiltered(query)).toBe(true)
    expect(carsFiltered(normalizeCarsQuery({}))).toBe(false)
  })
  it('rejects operator injection and odd types', () => {
    const query = normalizeCarsQuery({
      brand: { $ne: 'x' },
      model: '../x',
      q: ['a', 'b'],
      page: '-1',
    })
    expect(query.brand).toBe('')
    expect(query.model).toBe('')
    expect(query.q).toBe('a')
    expect(query.page).toBe(1)
  })
  it('round-trips through URL params without defaults', () => {
    const query = normalizeCarsQuery({
      brand: 'peugeot',
      sort: 'opportunity',
      page: '1',
      kmMax: '90000',
    })
    expect(carsQueryParams(query)).toEqual({ brand: 'peugeot', kmMax: '90000' })
    expect(normalizeCarsQuery(carsQueryParams(query))).toEqual(query)
    // «Más recientes» dejó de ser el orden por defecto: tiene que viajar en la URL.
    expect(carsQueryParams(normalizeCarsQuery({ sort: 'recent' }))).toEqual({ sort: 'recent' })
  })
})

describe('carsMatch / carsSort', () => {
  it('filters by source', () => {
    const query = normalizeCarsQuery({ source: 'facebook' })
    expect(query.source).toBe('facebook')
    expect(carsMatch(query, new Date('2026-09-17T00:00:00Z'), 4).source).toBe('facebook')
    expect(normalizeCarsQuery({ source: 'olx' }).source).toBe('')
  })
  it('builds a bounded Mongo filter', () => {
    const match = carsMatch(
      normalizeCarsQuery({
        brand: 'peugeot',
        yearMin: '2015',
        priceMax: '12000',
        q: 'Allure',
        seller: 'dealer',
      }),
      NOW,
      4
    )
    expect(match).toMatchObject({
      lastSeen: { $gte: '2026-09-12T12:00:00.000Z' },
      brandSlug: 'peugeot',
      year: { $gte: 2015 },
      priceUsd: { $lte: 12000 },
      sellerType: 'dealer',
    })
    expect((match.title as { $regex: string }).$regex).toContain('[aáàä]')
  })
  it('en la página de 0 km, «0km» no se busca en el título: describe la página', () => {
    const title = (q: string, estado = '0km') =>
      (carsMatch(normalizeCarsQuery({ q, estado }), NOW, 4).title as { $regex: string } | undefined)
        ?.$regex
    const byd = title('byd')
    for (const q of ['byd 0km', 'BYD 0 KM', 'byd 0-km', 'cero km byd', '0 kilómetros byd'])
      expect(title(q)?.toLowerCase(), q).toBe(byd)
    expect(title('0km')).toBeUndefined()
    // Un número que termina en cero no es «0 km», y en usados el texto queda como se escribió.
    expect(new RegExp(title('10 km')!, 'i').test('Usado con 10 km')).toBe(true)
    expect(new RegExp(title('10 km')!, 'i').test('Usado con 1 km')).toBe(false)
    expect(title('byd 0km', '')).toContain('0km')
  })
  it('finds both names of a make that Mercado Libre lists twice', () => {
    for (const brand of ['byd', 'byd-auto'])
      expect(carsMatch(normalizeCarsQuery({ brand }), NOW, 4).brandSlug).toEqual({
        $in: ['byd', 'byd-auto'],
      })
    expect(carsMatch(normalizeCarsQuery({ brand: 'fiat' }), NOW, 4).brandSlug).toBe('fiat')
  })
  it('escapes regex metacharacters in the text search', () => {
    const match = carsMatch(normalizeCarsQuery({ q: 'a.*(' }), NOW, 4)
    expect((match.title as { $regex: string }).$regex).toBe('[aáàä]\\.\\*\\(')
  })
  it('sorts deterministically', () => {
    expect(carsSort(normalizeCarsQuery({ sort: 'price_asc' }))).toEqual({ priceUsd: 1, key: 1 })
    expect(carsSort(normalizeCarsQuery({ sort: 'recent' }))).toEqual({ firstSeen: -1, key: 1 })
  })
  it('opens with the best opportunities and drops nothing', () => {
    const query = normalizeCarsQuery({})
    expect(query.sort).toBe('opportunity')
    expect(Object.entries(carsSort(query))).toEqual([
      ['opportunity.tier', -1],
      ['opportunity.gap', -1],
      ['firstSeen', -1],
      ['key', 1],
    ])
    // Descendente por nombre: el nivel sólido tiene que quedar antes que el exploratorio.
    expect('strict' > 'exploratory').toBe(true)
    expect(carsMatch(query, NOW, 4)).toEqual(
      carsMatch(normalizeCarsQuery({ sort: 'recent' }), NOW, 4)
    )
    expect(carsSortField(query)).toBeNull()
  })
  it('filters and sorts by what a dealer would pay', () => {
    const query = normalizeCarsQuery({ dealerBelow: '1', sort: 'dealer_gap' })
    expect(carsMatch(query, NOW, 4)['dealerOffer.fit']).toBe('debajo')
    expect(carsSort(query)).toEqual({ 'dealerOffer.gap': 1, priceUsd: 1, key: 1 })
    expect(carsQueryParams(query)).toEqual({ dealerBelow: '1', sort: 'dealer_gap' })
    expect(carsFilterChips(query).map(chip => chip.key)).toEqual(['dealerBelow'])
    expect(carsQueryWithout(query, ['dealerBelow']).dealerBelow).toBe(false)
    expect(carsQueryWithout(query, ['priceDrop']).dealerBelow).toBe(true)
  })
})

describe('keys and formatting', () => {
  it('validates keys and slugs', () => {
    expect(carKeyValid('ml-MLU700355317')).toBe(true)
    expect(carKeyValid('ml-MLU1; drop')).toBe(false)
    for (const key of [
      'fb-1268374875382121',
      'clasiautos-15715',
      'sda-153528',
      'carone-717444',
      'julio-49408',
      'carper-1',
      'fidocar-418633',
      'oficial-volkswagen-polo-track-mt',
      'conce-vipercar-byd-seagull-surf-2026',
    ])
      expect(carKeyValid(key)).toBe(true)
    for (const key of [
      'fb-abc',
      'x-1',
      'ml-1',
      'clasiautos-../x',
      'sda-1-2',
      'conce-',
      'oficial-Polo GT',
    ])
      expect(carKeyValid(key)).toBe(false)
    expect(carMarketSlugValid('mercedes-benz-clase-c')).toBe(true)
    expect(carMarketSlugValid('Mercedes Benz')).toBe(false)
  })
  it('de la web de una marca o concesionaria se dice cuál es; de un portal, el portal', () => {
    const web = { source: 'marca', sourceName: 'Sitio oficial de la marca' } as const
    expect(carSourceLabel({ ...web, dealerName: 'Kia Uruguay' })).toBe('Kia Uruguay')
    expect(carSourceLabel({ ...web, dealerName: null })).toBe('Sitio oficial de la marca')
    expect(
      carSourceLabel({
        source: 'mercadolibre',
        sourceName: 'Mercado Libre',
        dealerName: 'Automotora X',
      })
    ).toBe('Mercado Libre')
  })
  it('un año que el sitio no dice no se muestra', () => {
    expect(carYearText({ year: 2026, yearInferred: true })).toBeNull()
    expect(carYearText({ year: 2026 })).toBe('2026')
  })
  it('formats money and km the Uruguayan way', () => {
    expect(formatCarUsd(10600)).toBe('US$\u00A010.600')
    expect(formatCarKm(111000)).toBe('111.000\u00A0km')
    expect(formatCarKm(null)).toBe('km no informado')
  })
})

function item(
  key: string,
  overrides: Partial<PublicCarListing> = {},
  tier: 'strict' | 'exploratory' = 'strict'
) {
  return {
    subject: {
      key,
      brand: 'Peugeot',
      brandSlug: 'peugeot',
      model: '208',
      modelSlug: '208',
      marketSlug: 'peugeot-208',
      title: 'Peugeot 208',
      year: 2017,
      km: 100000,
      price: 7900,
      currency: 'USD',
      priceUsd: 7900,
      priceConverted: false,
      transmission: 'manual',
      fuel: 'nafta',
      engine: '1.5',
      trim: 'Allure',
      department: 'Montevideo',
      neighborhood: null,
      sellerType: 'private',
      dealerName: null,
      picture: null,
      pictureCount: 1,
      permalink: 'https://auto.mercadolibre.com.uy/MLU-1-x-_JM',
      firstSeen: NOW.toISOString(),
      lastSeen: NOW.toISOString(),
      priceDrop: null,
      flags: [],
      opportunity: { tier, gap: 0.25, median: 10600, n: 12 },
      ...overrides,
    },
    tier,
    gap: 0.25,
    conservativeGap: 0.2,
    sellerSensitivityGap: 0.22,
    sample: {
      n: 12,
      sellers: 12,
      dealers: 4,
      privates: 8,
      p25: 10000,
      median: 10600,
      p75: 11200,
      spread: 0.11,
      kmMedian: 110000,
      kmP75: 118000,
    },
    comparables: [],
    detailReadAt: NOW.toISOString(),
  }
}

// MLU700552753: listed at the down payment (US$ 8.990), the car costs US$ 12.990 cash.
describe('carListedPriceNote', () => {
  it('says what the portal shows when the price is the stated cash price', () => {
    expect(carListedPriceNote({ listedPrice: 8990, currency: 'USD' })).toBe(
      'Precio de contado que indica el aviso. En el portal figura US$\u00A08.990.'
    )
  })
  it('says nothing when the listed number is the price', () => {
    expect(carListedPriceNote({ listedPrice: null, currency: 'USD' })).toBeNull()
  })
})

describe('fuel economy', () => {
  it('filters and sorts the directory by litres per 100 km', () => {
    const query = normalizeCarsQuery({ l100Max: '7', sort: 'consumption_asc' })
    expect(carsMatch(query, NOW, 3)['fuelEconomy.litersPer100Km']).toEqual({ $lte: 7 })
    expect(carsSort(query)).toEqual({
      'fuelEconomy.litersPer100Km': 1,
      priceUsd: 1,
      key: 1,
    })
  })

  it('says whether the figure is the advert or an estimate, and from how many sellers', () => {
    const advert = {
      litersPer100Km: 6.3,
      city: 7.1,
      highway: 5.6,
      combined: null,
      basis: 'advert',
      sellers: null,
    } as const
    expect(formatCarFuelEconomy(advert, 'per100')).toBe('6,3 L/100 km')
    expect(carFuelEconomySource(advert, 'per100')).toBe(
      'Según el aviso: ciudad 7,1 L/100 km, ruta 5,6 L/100 km.'
    )
    // Por defecto, en km por litro: como lo escriben y lo piensan los vendedores.
    expect(formatCarFuelEconomy(advert)).toBe('15,9 km/L')
    expect(carFuelEconomySource(advert)).toBe('Según el aviso: ciudad 14,1 km/L, ruta 17,9 km/L.')
    const estimate = {
      litersPer100Km: 7.4,
      city: null,
      highway: null,
      combined: null,
      basis: 'model_engine',
      sellers: 7,
    } as const
    expect(formatCarFuelEconomy(estimate, 'per100')).toBe('≈ 7,4 L/100 km')
    expect(formatCarFuelEconomy(estimate)).toBe('≈ 13,5 km/L')
    expect(carFuelEconomySource(estimate)).toBe(
      'Estimado: lo que declaran 7 vendedores del mismo modelo y motor.'
    )
    expect(formatCarFuelEconomy(null)).toBeNull()
  })
})

describe('queryCarOpportunities', () => {
  const snapshot = {
    version: 1,
    algorithm: 'car-cohort-v1',
    generatedAt: NOW.toISOString(),
    usdUyu: 40,
    policy: {},
    stats: {},
    items: [
      item('ml-MLU1'),
      item(
        'ml-MLU2',
        { brandSlug: 'chevrolet', brand: 'Chevrolet', priceUsd: 15000 },
        'exploratory'
      ),
      item('ml-MLU3', { lastSeen: '2026-09-10T00:00:00.000Z' }),
      item('ml-MLU4', { department: 'Salto' }),
    ],
  } as unknown as PublicCarOpportunitySnapshot
  it('filters before paging and retires stale adverts even if the job failed', () => {
    const all = queryCarOpportunities(snapshot, {}, NOW)
    expect(all.items.map(entry => entry.subject.key)).toEqual(['ml-MLU1', 'ml-MLU4', 'ml-MLU2'])
    expect(
      queryCarOpportunities(snapshot, { tier: 'strict', department: 'Montevideo' }, NOW).total
    ).toBe(1)
    expect(queryCarOpportunities(snapshot, { priceMax: '10000' }, NOW).total).toBe(2)
    expect(queryCarOpportunities(snapshot, { brand: 'chevrolet' }, NOW).items[0]!.subject.key).toBe(
      'ml-MLU2'
    )
    expect(all.brands).toEqual([
      { slug: 'peugeot', name: 'Peugeot', count: 2 },
      { slug: 'chevrolet', name: 'Chevrolet', count: 1 },
    ])
  })

  const economy = (litersPer100Km: number) =>
    ({
      litersPer100Km,
      city: null,
      highway: null,
      combined: null,
      basis: 'model',
      sellers: 5,
    }) as const
  const rich = {
    ...snapshot,
    items: [
      item('ml-A', { year: 2015, km: 150000, priceUsd: 6000, fuelEconomy: economy(7.7) }),
      item('ml-B', {
        year: 2020,
        km: 40000,
        priceUsd: 12000,
        fuel: 'diesel',
        fuelEconomy: economy(5.9),
      }),
      item('ml-C', { year: 2018, km: null, priceUsd: 9000, transmission: 'automatica' }),
    ],
  } as unknown as PublicCarOpportunitySnapshot
  const keys = (input: Record<string, unknown>) =>
    queryCarOpportunities(rich, input, NOW).items.map(entry => entry.subject.key)

  it('filters by year, km, fuel, gearbox and consumption', () => {
    expect(keys({ yearMin: '2018' })).toEqual(['ml-B', 'ml-C'])
    // Unknown km never passes a km ceiling.
    expect(keys({ kmMax: '100000' })).toEqual(['ml-B'])
    expect(keys({ fuel: 'diesel' })).toEqual(['ml-B'])
    expect(keys({ fuel: 'nafta,diesel' }).sort()).toEqual(keys({}).sort())
    expect(keys({ transmission: 'automatica' })).toEqual(['ml-C'])
    // Without a figure, a car cannot promise a ceiling.
    expect(keys({ l100Max: '6' })).toEqual(['ml-B'])
  })

  it('sorts by price, year, km and consumption, with missing figures last', () => {
    expect(keys({ sort: 'price_asc' })).toEqual(['ml-A', 'ml-C', 'ml-B'])
    expect(keys({ sort: 'year_desc' })).toEqual(['ml-B', 'ml-C', 'ml-A'])
    expect(keys({ sort: 'km_asc' })).toEqual(['ml-B', 'ml-A', 'ml-C'])
    expect(keys({ sort: 'consumption_asc' })).toEqual(['ml-B', 'ml-A', 'ml-C'])
    // The default order leaves the URL clean.
    expect(carOpportunityQueryParams(normalizeCarOpportunityQuery({ sort: 'gap' }))).toEqual({})
    expect(carOpportunityQueryParams(normalizeCarOpportunityQuery({ sort: 'nope' }))).toEqual({})
  })
})

describe('combustible múltiple', () => {
  it('lee la lista con coma o repetida, sin valores desconocidos ni repetidos, en orden fijo', () => {
    expect(normalizeCarsQuery({ fuel: 'hibrido,electrico' }).fuel).toEqual(['electrico', 'hibrido'])
    expect(normalizeCarsQuery({ fuel: ['hibrido', 'electrico', 'hibrido'] }).fuel).toEqual([
      'electrico',
      'hibrido',
    ])
    expect(normalizeCarsQuery({ fuel: 'electrico,plasma' }).fuel).toEqual(['electrico'])
    // La URL vieja, de un solo combustible, sigue valiendo.
    expect(normalizeCarsQuery({ fuel: 'diesel' }).fuel).toEqual(['diesel'])
    expect(normalizeCarsQuery({}).fuel).toEqual([])
  })
  it('filtra con $in y vuelve a la URL separada por coma', () => {
    const both = normalizeCarsQuery({ fuel: 'electrico,hibrido' })
    expect(carsMatch(both, NOW, 3).fuel).toEqual({ $in: ['electrico', 'hibrido'] })
    expect(carsMatch(normalizeCarsQuery({ fuel: 'diesel' }), NOW, 3).fuel).toBe('diesel')
    expect(carsMatch(normalizeCarsQuery({}), NOW, 3)).not.toHaveProperty('fuel')
    expect(carsQueryParams(both)).toEqual({ fuel: 'electrico,hibrido' })
    expect(carsQueryParams(normalizeCarsQuery({}))).toEqual({})
  })
  it('un chip para la elección entera, que se saca de una vez', () => {
    const query = normalizeCarsQuery({ fuel: 'electrico,hibrido' })
    const chip = carsFilterChips(query).find(item => item.key === 'fuel')!
    expect(chip.label).toBe('Eléctrico o Híbrido')
    expect(carsQueryWithout(query, chip.keys).fuel).toEqual([])
    // Quitar un chip no toca los demás filtros, tampoco los que son números.
    const budget = normalizeCarsQuery({ priceMax: '15000', yearMin: '2018', fuel: 'nafta' })
    expect(carsQueryWithout(budget, ['fuel'])).toMatchObject({ priceMax: 15000, yearMin: 2018 })
  })
})

describe('carTitleWithYear', () => {
  it('adds the year only when the advert does not already say it', () => {
    expect(carTitleWithYear({ title: 'Suzuki Swift 1.2 GL', year: 2019 })).toBe(
      'Suzuki Swift 1.2 GL 2019'
    )
    expect(carTitleWithYear({ title: 'Toyota Corolla XEi 2018', year: 2018 })).toBe(
      'Toyota Corolla XEi 2018'
    )
    expect(carTitleWithYear({ title: 'Fiat Uno 120180 km', year: 2018 })).toBe(
      'Fiat Uno 120180 km 2018'
    )
  })
})
