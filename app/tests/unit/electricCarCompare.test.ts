import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ELECTRIC_CAR_COMPARE_FAQS,
  ELECTRIC_CAR_COMPARE_PATH,
  ELECTRIC_CAR_COMPARE_SOURCES,
  EV_DEFAULT_PICKS,
  EV_DEFAULT_PRIORITIES,
  EV_MODELS,
  EV_PRIORITIES,
  EV_RANGE_ROWS,
  EV_SALES,
  evAnswer,
  evBars,
  evByd,
  evColumn,
  evModel,
  evOffers,
  evPatente,
  evPicksParam,
  evPoints,
  evPricesHold,
  evRange,
  evSalesStory,
  evSheets,
  evTableRows,
  evWatch,
  formatEvMonth,
  parseEvPicks,
  parseEvPriorities,
  type EvAdvertRow,
} from '../../utils/electricCarCompare'

const PAGE = readFileSync(
  resolve(__dirname, `../../pages${ELECTRIC_CAR_COMPARE_PATH}.vue`),
  'utf8'
).replace(/\s+/g, ' ')

const advert = (
  marketSlug: string,
  title: string,
  priceUsd: number,
  extra: Partial<EvAdvertRow> = {}
): EvAdvertRow => ({
  marketSlug,
  title,
  trim: null,
  priceUsd,
  source: 'mercadolibre',
  picture: null,
  ...extra,
})
const column = (slug: string, version: string) => evColumn({ slug, version }, null)
const every = EV_MODELS.flatMap(model =>
  model.versions.map(version => column(model.slug, version.id))
)

describe('/comparar-autos-electricos-uruguay', () => {
  it('cita sus fuentes por https y sin repetir', () => {
    const urls = ELECTRIC_CAR_COMPARE_SOURCES.map(source => source.url)
    for (const url of urls) expect(url).toMatch(/^https:/)
    expect(new Set(urls).size).toBe(urls.length)
  })

  it('cada modelo tiene una versión habitual y una probada que existen', () => {
    for (const model of EV_MODELS) {
      const tested = model.versions.find(version => version.id === model.tested.version)
      expect(model.versions.map(version => version.id)).toContain(model.defaultVersion)
      expect(tested?.batteryKwh, model.name).toBe(model.tested.batteryKwh)
      for (const point of [...model.pros, ...model.cons])
        for (const id of point.versions ?? [])
          expect(model.versions.map(version => version.id)).toContain(id)
    }
  })
})

describe('lo elegido, en la dirección', () => {
  it('va y vuelve igual', () => {
    const picks = [
      { slug: 'geely-ex5', version: 'max' },
      { slug: 'gwm-5', version: 'middle' },
    ]
    expect(parseEvPicks(evPicksParam(picks))).toEqual(picks)
  })

  it('descarta lo desconocido, lo repetido y lo que pasa de tres', () => {
    expect(parseEvPicks('gwm-5.nada,gwm-5.middle,tesla.x,gac-aion-v.max')).toEqual([
      { slug: 'gwm-5', version: 'high' },
      { slug: 'gac-aion-v', version: 'max' },
    ])
    expect(parseEvPicks('geely-ex5,gwm-5,gac-aion-v,byd-yuan-plus')).toHaveLength(3)
  })

  it('con menos de dos autos vuelve a los tres del principio', () => {
    for (const value of [undefined, '', 'gwm-5.high', ['x']])
      expect(parseEvPicks(value)).toEqual(EV_DEFAULT_PICKS)
    parseEvPicks('')[0]!.version = 'gl'
    expect(EV_DEFAULT_PICKS[0]!.version).toBe('luxury')
  })

  it('lo que importa sale en el orden de la lista', () => {
    expect(parseEvPriorities('baul,otra,precio,baul')).toEqual(['precio', 'baul'])
    expect(parseEvPriorities('nada')).toEqual(EV_DEFAULT_PRIORITIES)
  })
})

describe('precio de los avisos', () => {
  // Titles as published on 27/12/2026.
  it.each([
    ['byd-yuan-plus', 'Byd Yuan Plus 0.0 Ev 480 Gs At', 'luxury'],
    ['byd-yuan-plus', 'Byd Yuan Plus Lux60,48 Kwh 2026 0km', 'luxury'],
    ['byd-yuan-plus', 'Byd Yuan Plus 0.0 Ev 410 Gl At49,9 Kwh 2027 0km', 'gl'],
    ['byd-yuan-plus', 'BYD YUAN PLUS', null],
    ['gac-aion-v', 'Gac Aion V Plus 500km Autonomia 2027 0km', 'plus'],
    ['gac-aion-v', 'Gac Aion V Max75 Kwh 2026 0km', 'max'],
    ['gac-aion-v', 'Gac Aion V Max -600 Km Autonomia 2027 0km', 'max'],
    ['gac-aion-v', 'Gac Aion V Plus Max', null],
    ['gwm-5', 'Gwm Ora 5 Middle', 'middle'],
    ['geely-ex5', 'Geely Ex5 Pro 2027 0km', 'pro'],
  ])('%s «%s» es %s', (slug, title, version) => {
    const offers = evOffers([advert(slug, title, 100), advert(slug, title, 100)], null)
    expect(Object.keys(offers.models[slug]!.versions)).toEqual(version ? [version] : [])
  })

  it('usa el precio del medio, siempre uno publicado, y pide dos avisos', () => {
    const middle = (...prices: number[]) =>
      evOffers(
        prices.map(price => advert('gwm-5', 'ORA 5 Middle', price)),
        null
      ).models['gwm-5']!.versions.middle
    expect(middle(24_990, 5_000, 24_980)).toEqual({ usd: 24_980, adverts: 3 })
    expect(middle(24_990, 25_990)).toEqual({ usd: 24_990, adverts: 2 })
    expect(middle(5_000)).toBeUndefined()
  })

  it('el EX5 híbrido enchufable no es una versión del eléctrico', () => {
    const offers = evOffers(
      [
        advert('geely-ex5', 'Geely Ex5 Em-i Pro 2027 0km', 34_990),
        advert('geely-ex5', 'Geely Ex5 Pro', 34_990, { fuel: 'hibrido' }),
        advert('geely-ex5', 'Geely Ex5 Pro', 30_990, { fuel: 'electrico' }),
        advert('geely-ex5', 'Geely Ex5 Pro', 30_990),
      ],
      null
    )
    expect(offers.models['geely-ex5']).toMatchObject({
      adverts: 2,
      versions: { pro: { usd: 30_990, adverts: 2 } },
    })
  })

  it('prefiere la foto de la marca y nunca un logo', () => {
    const offers = evOffers(
      [
        advert('gwm-5', 'ORA 5', 1, { picture: 'https://a/ml.jpg' }),
        advert('gwm-5', 'ORA 5', 1, { source: 'marca', picture: 'https://a/logo.svg' }),
        advert('gwm-5', 'ORA 5', 1, { source: 'concesionaria', picture: 'https://a/c.jpg' }),
      ],
      null
    )
    expect(offers.models['gwm-5']!.photo).toBe('https://a/c.jpg')
  })

  it('sin avisos queda el precio del importador, y lo dice', () => {
    expect(column('gwm-5', 'high')).toMatchObject({ priceUsd: 27_490, priceAdverts: null })
    const rows = [1, 2].map(() => advert('gwm-5', 'ORA 5 High', 26_990))
    expect(evColumn({ slug: 'gwm-5', version: 'high' }, evOffers(rows, 'x'))).toMatchObject({
      priceUsd: 26_990,
      priceAdverts: 2,
    })
  })
})

describe('autonomía', () => {
  const aion = evModel('gac-aion-v')!
  it('la medida va tal cual; con otra batería se estima', () => {
    expect(evRange(aion, aion.versions[1]!)).toMatchObject({ road: 482, estimated: false })
    // 482 km × 64,5 / 75,26 = 413
    expect(evRange(aion, aion.versions[0]!)).toMatchObject({ road: 410, estimated: true })
  })

  it('la diferencia con lo declarado es la que dice el texto', () => {
    const less = EV_RANGE_ROWS.map(row => Number.parseInt(row.less))
    expect(Math.min(...less)).toBe(20)
    expect(Math.max(...less)).toBe(35)
    expect(PAGE).toContain('entre 20 y 35 % menos')
  })
})

describe('patente 2027', () => {
  it('salta cerca de los US$ 30.500 con IVA', () => {
    const rate = (usd: number) => evPatente(usd) / usd
    expect(rate(30_000) / rate(29_000)).toBeCloseTo(1, 2)
    expect(rate(31_000) / rate(30_000)).toBeCloseTo(1.25, 2)
  })
})

describe('la respuesta', () => {
  const picked = [
    column('byd-yuan-plus', 'luxury'),
    column('gac-aion-v', 'plus'),
    column('gwm-5', 'high'),
  ]
  it('cuenta qué gana cada uno', () => {
    const answer = evAnswer(picked, ['ruta', 'carga', 'precio'])
    expect(answer.winners[0]).toEqual({ index: 1, wins: ['Autonomía en ruta', 'Carga rápida'] })
    expect(answer.winners[1]).toEqual({ index: 2, wins: ['Precio'] })
    expect(answer.tie).toBeNull()
  })

  it('un empate es un empate', () => {
    expect(evAnswer(picked, ['precio', 'ruta']).tie).toBe('split')
    // Both win everything chosen: nothing to weigh, another thing to choose.
    const same = evAnswer(
      [column('byd-yuan-plus', 'luxury'), column('gwm-5', 'high'), column('geely-ex5', 'pro')],
      ['seguridad']
    )
    expect(same.winners.map(item => item.index)).toEqual([0, 1])
    expect(same.tie).toBe('same')
  })

  it('lo que no los separa se dice aparte', () => {
    const answer = evAnswer(
      [column('byd-yuan-plus', 'gl'), column('byd-yuan-plus', 'luxury')],
      ['baul']
    )
    expect(answer).toEqual({ winners: [], tie: null, even: ['Baúl'] })
  })

  it('cada cosa que importa la gana alguno de los cuatro', () => {
    const usual = EV_MODELS.map(model => column(model.slug, model.defaultVersion))
    for (const priority of EV_PRIORITIES)
      expect(evAnswer(usual, [priority.id]).winners.length, priority.id).toBeGreaterThan(0)
  })
})

describe('lo que se dibuja', () => {
  it('cada punto a favor o en contra es de la versión en pantalla', () => {
    const { cons } = evModel('gwm-5')!
    const text = (id: string) =>
      evPoints(
        cons,
        evModel('gwm-5')!.versions.find(version => version.id === id)!
      ).join(' ')
    expect(text('middle')).toContain('no frena sola')
    expect(text('high')).not.toContain('no frena sola')
  })

  it('en la tabla el precio se parte después de US$, no en la cifra', () => {
    expect(evTableRows(every)[0]!.cells[0]).toBe('US$ 30.990')
  })

  it('las barras y la tabla tienen un valor por auto', () => {
    for (const group of evBars(every)) {
      expect(group.bars).toHaveLength(every.length)
      expect(Math.max(...group.bars.map(bar => bar.share))).toBe(1)
    }
    const rows = evTableRows(every)
    expect(new Set(rows.map(row => row.key)).size).toBe(rows.length)
    for (const row of rows) expect(row.cells, row.key).toHaveLength(every.length)
  })
})

// The prose names winners: if a price or a range changes, it has to change with it.
describe('los textos fijos dicen lo mismo que los datos', () => {
  const best = (value: (item: (typeof every)[number]) => number, prefer: 'min' | 'max') =>
    [...every].sort((a, b) => (value(a) - value(b)) * (prefer === 'min' ? 1 : -1))[0]!.name

  it('el más barato y el que llega más lejos', () => {
    expect(best(item => item.priceUsd, 'min')).toBe('ORA 5 Middle')
    expect(best(item => item.range.road, 'max')).toBe('Aion V Max')
    expect(best(item => item.priceUsd, 'max')).toBe('EX5 Max')
    expect(best(item => item.model.bootLitres, 'max')).toMatch(/^EX5/)
    expect(best(item => item.version.powerCv, 'max')).toMatch(/^EX5/)
    expect(best(item => item.model.tested.noiseDb, 'min')).toMatch(/^Yuan Plus/)
    expect(best(item => item.model.warrantyYears, 'max')).toMatch(/^Aion V/)
    expect(best(item => item.version.dcKw, 'min')).toMatch(/^Yuan Plus/)
  })

  it('ninguna versión del Yuan Plus llega más lejos que alguna del Aion V', () => {
    const road = (slug: string) =>
      every.filter(item => item.model.slug === slug).map(item => item.range.road)
    expect(Math.min(...road('gac-aion-v'))).toBeGreaterThan(Math.max(...road('byd-yuan-plus')))
  })

  it('el Yuan Plus Luxury sale más, paga más patente y llega casi igual que el ORA 5 High', () => {
    const byd = evByd(null)
    expect(byd.price).toBe(4_500)
    expect(byd.patente).toBeGreaterThan(10_000)
    expect(byd.road).toBe(18)
  })

  it('las versiones sin frenado automático son las que nombra el aviso', () => {
    expect(every.filter(item => !item.version.aids).map(item => item.name)).toEqual([
      'Yuan Plus GL',
      'ORA 5 Middle',
      'EX5 Urban',
      'EX5 Pro',
    ])
    expect(PAGE).toContain('La Yuan Plus GL, la ORA 5 Middle y las EX5 Urban y Pro no frenan solas')
  })

  it('los precios de las preguntas', () => {
    const answer = ELECTRIC_CAR_COMPARE_FAQS.find(item => item.id === 'mas-barato')!.answer
    for (const [slug, id] of [
      ['gwm-5', 'middle'],
      ['gwm-5', 'high'],
      ['gac-aion-v', 'plus'],
      ['byd-yuan-plus', 'gl'],
    ] as const) {
      const usd = column(slug, id).priceUsd
      expect(answer).toContain(`US$ ${Math.floor(usd / 1000)}.${usd % 1000}`)
    }
  })
})

describe('lo que trae el job de cada día', () => {
  const read = {
    facts: ['480 km'],
    since: '2026-12-28T05:47:00.000Z',
    readAt: '2027-01-04T05:47:00.000Z',
    pending: null,
  }
  const meta = {
    sheetsReadAt: read.readAt,
    sales: {
      ...EV_SALES,
      month: '2027-01',
      readAt: read.readAt,
      units: { 'byd-yuan-plus': 90, 'gwm-5': null, otro: 7 },
    },
    sheets: {
      ...Object.fromEntries(EV_MODELS.map(model => [model.slug, { ...read, changedAt: null }])),
      'gac-aion-v': { ...read, changedAt: '2027-01-03T08:47:00.000Z' },
    },
  }

  it('sale campo por campo, sin el texto que compara', () => {
    const watched = evWatch(meta)
    expect(watched.sales).toEqual({
      month: '2027-01',
      floor: 138,
      units: { 'byd-yuan-plus': 90, 'gwm-5': null },
      mixed: ['geely-ex5'],
    })
    expect(watched.sheets['gwm-5']).toEqual({
      since: read.since,
      readAt: read.readAt,
      changedAt: null,
    })
    expect(evWatch(undefined)).toEqual({ sales: null, sheets: {} })
    expect(evWatch({ sales: { month: 'enero' }, sheets: 'x' })).toEqual({ sales: null, sheets: {} })
  })

  it('la tabla dice el mes, y un auto que no está entre los diez no figura en cero', () => {
    const row = (sales = evWatch(meta).sales!) =>
      evTableRows(every, sales).find(item => item.key === 'ventas')!
    const cell = (slug: string, sales?: typeof EV_SALES) =>
      row(sales).cells[every.findIndex(item => item.model.slug === slug)]
    expect(row().note).toBe('enero de 2027')
    expect(cell('byd-yuan-plus')).toMatchObject({ value: '90' })
    expect(cell('gwm-5')).toMatchObject({ value: '138 o menos' })
    expect(cell('gac-aion-v')).toMatchObject({ value: 'Sin dato' })
    expect(cell('geely-ex5', EV_SALES)).toMatchObject({
      value: '153',
      note: 'Suma el híbrido enchufable del mismo nombre',
    })
    expect(formatEvMonth('2026-11')).toBe('noviembre de 2026')
  })

  it('la frase de las ventas cambia con las ventas', () => {
    const lead = (byd: number | null, ora: number | null, aion: number | null) =>
      evSalesStory({
        ...EV_SALES,
        units: { 'byd-yuan-plus': byd, 'gwm-5': ora, 'gac-aion-v': aion },
      }).lead
    expect(evSalesStory(EV_SALES).lead).toContain('no lo separa')
    expect(lead(220, 198, 195)).toContain('no lo separa')
    expect(lead(400, 198, 195)).toBe('De los tres, es el que más se vendió.')
    expect(lead(220, null, 195)).toBe('De los tres, es el que más se vendió.')
    expect(lead(198, 198, 195)).toBe('De los tres, no es el que más se vendió.')
    expect(lead(null, 201, 149)).toBe('De los tres, no es el que más se vendió.')
    expect(lead(null, null, null)).toBeNull()
    expect(evSalesStory({ ...EV_SALES, units: { 'byd-yuan-plus': 220 } }).lead).toBeNull()
  })

  it('una página que cambió se avisa hasta que alguien revise la ficha de ese auto', () => {
    const { sheets } = evWatch(meta)
    expect(evSheets(sheets).changed.map(model => model.slug)).toEqual(['gac-aion-v'])
    expect(evSheets(sheets).same).toBeNull()
    const seen = { since: read.since, readAt: read.readAt, changedAt: null }
    const reviewed = { ...sheets, 'gac-aion-v': { ...seen, changedAt: '2026-12-20T00:00:00Z' } }
    expect(evSheets(reviewed)).toEqual({ changed: [], same: { from: read.since, to: read.readAt } })
    // One reading alone, or three cars, does not support «los cuatro no cambiaron».
    const first = { ...reviewed, 'gwm-5': { ...seen, since: read.readAt } }
    expect(evSheets(first)).toEqual({ changed: [], same: null })
    expect(evSheets({ 'gwm-5': seen })).toEqual({ changed: [], same: null })
  })

  it('sin el dato de uno, ninguno se lleva el «Más»', () => {
    const best = (sales: typeof EV_SALES) =>
      evTableRows(every, sales).find(item => item.key === 'ventas')!.best
    expect(best(EV_SALES)?.length).toBeGreaterThan(0)
    expect(
      best({ ...EV_SALES, units: { ...EV_SALES.units, 'gwm-5': null } })?.length
    ).toBeGreaterThan(0)
    expect(best(evWatch(meta).sales!)).toEqual([])
  })

  it('lo que el texto dice de los precios se calla cuando deja de ser cierto', () => {
    expect(evPricesHold(null)).toBe(true)
    const cheap = (slug: string, version: string, usd: number) => ({
      readAt: read.readAt,
      models: { [slug]: { photo: null, adverts: 3, versions: { [version]: { usd, adverts: 3 } } } },
    })
    expect(evPricesHold(cheap('geely-ex5', 'urban', 23_990))).toBe(false)
    expect(evPricesHold(cheap('byd-yuan-plus', 'luxury', 26_990))).toBe(false)
  })
})
