// El bloque «Cómo cambiar en <casa>»: qué canal le toca a cada fila, las respuestas de un vistazo,
// la cuenta con el monto del lector, las sucursales y si están abiertas, los textos en tres idiomas,
// lo relevado de cada entidad y dónde va el bloque en cada página.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BranchPage } from '../../utils/branches'
import { CASA_ACCESS } from '../../utils/casaAccessData'
import {
  accessForRate,
  accountAnswer,
  convertAtQuote,
  exampleAmount,
  examplePesos,
  isoDayToDmy,
  journeyFor,
  latestRowsByType,
  montevideoMoment,
  openStatus,
  quotesFor,
  rankBranches,
} from '../../utils/casaHowItWorks'
import { casaHowItWorksMessages } from '../../utils/casaHowItWorksMessages'
import {
  ACCESS_TOPICS,
  buildBranchSummary,
  buildCasaProfile,
  isKnownCasaOrigin,
  MAX_BRANCHES_SHOWN,
  whatsappLink,
  type CasaDirectorySlice,
} from '../../utils/casaProfile'
import { CASAS_REPUTATION } from '../../utils/casasDirectory'
import { requiresAccount } from '../../utils/exchangeChannel'

const APP = resolve(__dirname, '../..')
const read = (path: string) => readFileSync(resolve(APP, path), 'utf8')

describe('accessForRate: el canal es de la fila, no de la entidad', () => {
  it('una casa de cambio opera en el mostrador', () => {
    expect(accessForRate('gales', '')).toBe('counter')
    expect(accessForRate('cambio_principal', null)).toBe('counter')
  })

  it('una fintech sólo opera en su app', () => {
    expect(accessForRate('prex', '')).toBe('app')
    expect(accessForRate('oca', undefined)).toBe('app')
  })

  it('un banco tiene pizarra, y el tipo de la fila manda sobre la categoría', () => {
    expect(accessForRate('brou', '')).toBe('bankCounter')
    expect(accessForRate('brou', 'EBROU')).toBe('bankApp')
    expect(accessForRate('brou', 'ebrou')).toBe('bankApp')
    expect(accessForRate('itau', 'TRANSFERENCIA')).toBe('transfer')
  })

  it('tres recorridos: mostrador, cuenta del banco y app', () => {
    expect(journeyFor('counter')).toBe('counter')
    expect(journeyFor('bankCounter')).toBe('counter')
    expect(journeyFor('bankApp')).toBe('account')
    expect(journeyFor('transfer')).toBe('account')
    expect(journeyFor('app')).toBe('app')
  })

  it('«hace falta cuenta» coincide con el comparador para toda fila', () => {
    for (const origin of ['gales', 'brou', 'itau', 'prex', 'oca', 'scotiabank']) {
      for (const type of ['', 'BILLETE', 'EBROU', 'TRANSFERENCIA']) {
        const [quote] = quotesFor([{ origin, code: 'USD', type, buy: 39, sell: 41 }], origin, 'USD')
        expect(quote!.needsAccount, `${origin} ${type}`).toBe(requiresAccount(origin, type))
        expect(journeyFor(quote!.access) !== 'counter', `${origin} ${type}`).toBe(
          requiresAccount(origin, type)
        )
      }
    }
  })
})

describe('quotesFor: las cotizaciones de UNA entidad y UNA moneda', () => {
  const board = [
    { origin: 'itau', code: 'USD', type: '', buy: 39.35, sell: 41.95 },
    { origin: 'brou', code: 'USD', type: 'EBROU', buy: 39.9, sell: 41.4 },
    { origin: 'brou', code: 'USD', type: '', buy: 39.4, sell: 41.9 },
    { origin: 'brou', code: 'EUR', type: '', buy: 44, sell: 48 },
    { origin: 'brou', code: 'USD', type: 'INTERBANCARIO', buy: 40.5, sell: 40.5 },
    { origin: 'brou', code: 'USD', type: 'PROMO', buy: 40, sell: 41 },
    { origin: 'prex', code: 'USD', type: '', buy: 40.55, sell: 40.95 },
  ]

  it('no mezcla casas ni monedas, y la pizarra va antes que el canal de clientes', () => {
    expect(quotesFor(board, 'brou', 'usd')).toEqual([
      { type: '', access: 'bankCounter', needsAccount: false, buy: 39.4, sell: 41.9 },
      { type: 'EBROU', access: 'bankApp', needsAccount: true, buy: 39.9, sell: 41.4 },
    ])
  })

  it('deja afuera lo mayorista y los tipos que no sabe cómo se toman', () => {
    const types = quotesFor(board, 'brou', 'USD').map(quote => quote.type)
    expect(types).not.toContain('INTERBANCARIO')
    expect(types).not.toContain('PROMO')
  })

  it('una fila por canal: sin tipo y BILLETE son el mismo mostrador', () => {
    const rows = [
      { origin: 'gales', code: 'USD', type: 'BILLETE', buy: 39, sell: 41 },
      { origin: 'gales', code: 'USD', type: '', buy: 39.1, sell: 41.1 },
    ]
    expect(quotesFor(rows, 'gales', 'USD')).toEqual([
      { type: '', access: 'counter', needsAccount: false, buy: 39.1, sell: 41.1 },
    ])
  })

  it('una fila sin precio no es una cotización', () => {
    const rows = [
      { origin: 'gales', code: 'USD', type: '', buy: 0, sell: 41 },
      { origin: 'gales', code: 'USD', type: '', buy: null, sell: null },
    ]
    expect(quotesFor(rows, 'gales', 'USD')).toEqual([])
    expect(quotesFor(null, 'gales', 'USD')).toEqual([])
  })

  it('acepta filas de una serie, que no traen origen ni moneda', () => {
    const series = [{ type: '', buy: 40.55, sell: 40.95, date: '2026-11-30T12:00:00.000Z' }]
    expect(quotesFor(series, 'prex', 'USD')).toEqual([
      { type: '', access: 'app', needsAccount: true, buy: 40.55, sell: 40.95 },
    ])
  })
})

describe('latestRowsByType: de la serie a la última fila de cada tipo', () => {
  it('se queda con la más nueva de cada tipo', () => {
    const rows = latestRowsByType([
      { type: '', buy: 39, sell: 41, date: '2026-11-28T12:00:00.000Z' },
      { type: 'EBROU', buy: 39.5, sell: 40.5, date: '2026-11-30T12:00:00.000Z' },
      { type: '', buy: 39.4, sell: 41.9, date: '2026-11-30T12:00:00.000Z' },
      { type: 'EBROU', buy: 39.2, sell: 40.2, date: '2026-11-29T12:00:00.000Z' },
    ])
    expect(rows.map(row => [row.type, row.buy])).toEqual([
      ['', 39.4],
      ['EBROU', 39.5],
    ])
  })

  it('un tipo que dejó de publicarse no aparece al lado del precio de hoy', () => {
    const rows = latestRowsByType([
      { type: 'TRANSFERENCIA', buy: 38, sell: 42, date: '2026-10-01T12:00:00.000Z' },
      { type: '', buy: 39.4, sell: 41.9, date: '2026-11-30T12:00:00.000Z' },
    ])
    expect(rows.map(row => row.type)).toEqual([''])
  })

  it('sin filas, o con fechas ilegibles, no devuelve nada', () => {
    expect(latestRowsByType(null)).toEqual([])
    expect(latestRowsByType([{ type: '', buy: 1, sell: 2, date: 'ayer' }])).toEqual([])
  })
})

describe('de un vistazo: ¿hace falta cuenta?', () => {
  const counter = {
    type: '',
    access: 'bankCounter',
    needsAccount: false,
    buy: 39,
    sell: 41,
  } as const
  const digital = {
    type: 'EBROU',
    access: 'bankApp',
    needsAccount: true,
    buy: 39,
    sell: 41,
  } as const

  it('ninguna, todas o depende', () => {
    expect(accountAnswer([counter], 'counter')).toBe('no')
    expect(accountAnswer([digital], 'counter')).toBe('yes')
    expect(accountAnswer([counter, digital], 'counter')).toBe('depends')
  })

  it('sin precio publicado contesta por la clase de la entidad', () => {
    expect(accountAnswer([], 'counter')).toBe('no')
    expect(accountAnswer([], 'app')).toBe('yes')
    expect(accountAnswer([], 'account')).toBe('yes')
  })
})

describe('la cuenta con el monto del lector', () => {
  const quote = { buy: 40.55, sell: 40.95 }

  it('con el monto en dólares: se compra a la venta y se vende a la compra', () => {
    const result = convertAtQuote(quote, 100, 'foreign')!
    expect(result.buying).toBeCloseTo(4095, 6)
    expect(result.selling).toBeCloseTo(4055, 6)
  })

  it('con el monto en pesos: cuántos dólares se compran y cuántos hay que vender', () => {
    const result = convertAtQuote(quote, 4095, 'pesos')!
    expect(result.buying).toBeCloseTo(100, 6)
    expect(result.selling).toBeCloseTo(4095 / 40.55, 6)
    // Para juntar los mismos pesos hay que vender MÁS dólares de los que se compran con ellos.
    expect(result.selling).toBeGreaterThan(result.buying)
  })

  it('sin precio o sin monto no hay cuenta', () => {
    expect(convertAtQuote(null, 100, 'foreign')).toBeNull()
    expect(convertAtQuote(quote, 0, 'foreign')).toBeNull()
    expect(convertAtQuote(quote, Number.NaN, 'pesos')).toBeNull()
    expect(convertAtQuote({ buy: 0, sell: 41 }, 100, 'foreign')).toBeNull()
  })

  it('el monto de arranque sigue al valor de la moneda', () => {
    expect(exampleAmount(41.9)).toBe(100)
    expect(exampleAmount(0.9)).toBe(1000)
    expect(exampleAmount(0.03)).toBe(10_000)
    expect(exampleAmount(170_000)).toBe(1)
    expect(examplePesos(40.95)).toBe(4000)
    expect(examplePesos(0.03)).toBe(1000)
    expect(examplePesos(170_000)).toBe(170_000)
  })

  it('la fecha del relevamiento se escribe día/mes/año sin pasar por Date', () => {
    expect(isoDayToDmy('2026-11-30')).toBe('30/11/2026')
    expect(isoDayToDmy('sin fecha')).toBe('sin fecha')
  })
})

describe('abierto ahora', () => {
  const weekdays = { days: [0, 1, 2, 3, 4], opens: '09:30', closes: '18:30' }
  // 30/11/2026 es lunes. Montevideo es UTC-3 todo el año.
  const at = (iso: string) => new Date(iso)

  it('la hora es la de Montevideo, no la del reloj del lector', () => {
    expect(montevideoMoment(at('2026-11-30T15:00:00Z'))).toEqual({ day: 0, minutes: 12 * 60 })
    // Las 02:00 UTC del martes son todavía las 23:00 del lunes en Montevideo.
    expect(montevideoMoment(at('2026-12-01T02:00:00Z'))).toEqual({ day: 0, minutes: 23 * 60 })
  })

  it('dentro y fuera de la franja', () => {
    expect(openStatus([weekdays], at('2026-11-30T15:00:00Z'))).toBe('open')
    expect(openStatus([weekdays], at('2026-11-30T12:29:00Z'))).toBe('closed')
    expect(openStatus([weekdays], at('2026-11-30T21:30:00Z'))).toBe('closed')
    // Domingo 29/11 al mediodía.
    expect(openStatus([weekdays], at('2026-11-29T15:00:00Z'))).toBe('closed')
  })

  it('una franja que cruza la medianoche sigue abierta en la madrugada siguiente', () => {
    const night = { days: [5], opens: '12:00', closes: '04:00' }
    // Sábado 28/11 a las 23:00 y domingo 29/11 a las 02:00, hora de Montevideo.
    expect(openStatus([night], at('2026-11-29T02:00:00Z'))).toBe('open')
    expect(openStatus([night], at('2026-11-29T05:00:00Z'))).toBe('open')
    expect(openStatus([night], at('2026-11-29T08:00:00Z'))).toBe('closed')
  })

  it('un horario que no se pudo leer no es «cerrado»', () => {
    expect(openStatus([], at('2026-11-30T15:00:00Z'))).toBeNull()
  })
})

const branch = (over: Partial<BranchPage>): BranchPage => ({
  origin: 'gales',
  id: '1',
  name: 'Sucursal',
  dept: 'MONTEVIDEO',
  locality: 'Montevideo',
  address: 'Calle 1',
  phone: '',
  hours: '',
  lat: -34.9,
  lng: -56.2,
  mapUrl: '',
  slug: 'gales-calle-1',
  casaName: 'Cambio Gales',
  deptLabel: 'Montevideo',
  addressLabel: 'Calle 1',
  phoneLabel: '',
  hoursLabel: '',
  hasTrustedCoordinate: true,
  ...over,
})

describe('las sucursales de una entidad', () => {
  const branches = [
    branch({ name: 'Sucursal Colonia', dept: 'COLONIA', deptLabel: 'Colonia', slug: 'a' }),
    branch({ name: 'Sucursal Centro', slug: 'b' }),
    branch({
      name: 'CASA CENTRAL',
      slug: 'c',
      addressLabel: 'AV. 18 DE JULIO 1046',
      hoursLabel: 'Lunes a Viernes de 9:30 a 18:30',
      phoneLabel: '2902 0229',
      mapUrl: 'https://www.google.com/maps/place/x',
    }),
    branch({ name: 'Sucursal Pocitos', slug: 'd', phoneLabel: '2902 0229 / 2908 1234' }),
    branch({ origin: 'brou', name: 'Casa Central', slug: 'e' }),
  ]

  it('primero la casa central, después Montevideo, después el resto', () => {
    expect(rankBranches(branches.slice(0, 4)).map(entry => entry.slug)).toEqual([
      'c',
      'b',
      'd',
      'a',
    ])
  })

  it('cuenta sólo las de la entidad y muestra hasta tres', () => {
    const summary = buildBranchSummary('gales', branches)
    expect(summary.total).toBe(4)
    expect(summary.shown).toHaveLength(MAX_BRANCHES_SHOWN)
    expect(summary.shown[0]!.slug).toBe('c')
    expect(summary.departments).toEqual(['Montevideo', 'Colonia'])
  })

  it('la ficha de una sucursal: nombre legible, horario leído, mapa y teléfono', () => {
    const [central, , pocitos] = buildBranchSummary('gales', branches).shown
    expect(central!.name).toBe('Casa Central')
    expect(central!.address).toBe('Av. 18 de Julio 1046')
    expect(central!.hours).toBe('Lunes a Viernes de 9:30 a 18:30')
    expect(central!.windows[0]).toEqual({ days: [0, 1, 2, 3, 4], opens: '09:30', closes: '18:30' })
    expect(central!.tel).toBe('tel:+59829020229')
    expect(central!.mapUrl).toBe('https://www.google.com/maps/place/x')
    // Dos números pegados no se marcan: la concatenación llamaría a cualquier lado.
    expect(pocitos!.phone).toBe('2902 0229 / 2908 1234')
    expect(pocitos!.tel).toBeNull()
  })

  it('un enlace que no es http no se publica como mapa', () => {
    const summary = buildBranchSummary('gales', [branch({ mapUrl: 'javascript:alert(1)' })])
    expect(summary.shown[0]!.mapUrl).toBe('')
  })

  it('sin directorio no hay sucursales, y no falla', () => {
    expect(buildBranchSummary('gales', null)).toEqual({
      total: 0,
      departments: [],
      shown: [],
      weekday: null,
    })
  })
})

/** Todas las claves hoja de un árbol de mensajes, como `steps.counter.s1`. */
function leaves(node: unknown, prefix = ''): Record<string, string> {
  if (typeof node === 'string') return { [prefix]: node }
  return Object.entries(node as Record<string, unknown>).reduce<Record<string, string>>(
    (all, [key, value]) => ({ ...all, ...leaves(value, prefix ? `${prefix}.${key}` : key) }),
    {}
  )
}
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()

describe('los textos del bloque', () => {
  const es = leaves(casaHowItWorksMessages.es)

  it.each(['en', 'pt'] as const)('%s tiene las mismas claves y los mismos marcadores', lang => {
    const other = leaves(casaHowItWorksMessages[lang])
    expect(Object.keys(other).sort()).toEqual(Object.keys(es).sort())
    for (const [key, text] of Object.entries(es)) {
      expect(placeholders(other[key]!), key).toEqual(placeholders(text))
    }
  })

  it('ningún texto lleva «|», que vue-i18n lee como separador de plurales', () => {
    for (const lang of ['es', 'en', 'pt'] as const) {
      for (const [key, text] of Object.entries(leaves(casaHowItWorksMessages[lang]))) {
        expect(text, `${lang}.${key}`).not.toContain('|')
      }
    }
  })

  it('cada recorrido tiene sus cuatro pasos, cada canal su etiqueta y cada tema su título', () => {
    for (const journey of ['counter', 'account', 'app']) {
      for (const step of ['s1', 's2', 's3', 's4']) {
        expect(es[`steps.${journey}.${step}`]).toBeTruthy()
      }
    }
    for (const access of ['counter', 'bankCounter', 'app', 'bankApp', 'transfer']) {
      expect(es[`channel.${access}`]).toBeTruthy()
      expect(es[`how.${access}`]).toBeTruthy()
    }
    for (const topic of ACCESS_TOPICS) expect(es[`topic.${topic}`], topic).toBeTruthy()
  })

  it('un monto no se parte entre el signo y la cifra', () => {
    for (const lang of ['es', 'en', 'pt'] as const) {
      expect(casaHowItWorksMessages[lang].calc.buyPesos).toContain('$\u00A0{amount}')
      expect(casaHowItWorksMessages[lang].calc.buyForeign).toContain('{amount}\u00A0{code}')
      expect(casaHowItWorksMessages[lang].calc.loss).toContain('{pct}\u00A0%')
    }
  })
})

describe('lo que cada entidad publica sobre cómo se opera con ella', () => {
  const known = new Set(CASAS_REPUTATION.map(entry => entry.code))
  const entries = Object.entries(CASA_ACCESS)

  it('cubre a las entidades que publican algo: bancos, fintech y casas de cambio', () => {
    expect(entries.length).toBeGreaterThanOrEqual(30)
    for (const origin of ['prex', 'oca', 'brou', 'itau', 'santander', 'bbva', 'scotiabank']) {
      expect(CASA_ACCESS[origin], origin).toBeTruthy()
    }
    for (const origin of ['fortex', 'cambio18', 'cambilex', 'gales', 'indumex', 'varlix']) {
      expect(CASA_ACCESS[origin], origin).toBeTruthy()
    }
  })

  it.each(entries)('%s: tiene algo que decir, con su fuente y su fecha', (origin, access) => {
    expect(known.has(origin)).toBe(true)
    const stepCount = Object.values(access.steps ?? {}).reduce((n, list) => n + list.length, 0)
    expect(access.facts.length + access.costs.length + stepCount).toBeGreaterThan(0)
    expect(access.sources.length).toBeGreaterThan(0)
    for (const source of access.sources) {
      expect(source.url).toMatch(/^https?:\/\//)
      expect(source.label).toBeTruthy()
    }
    expect(access.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it.each(entries)('%s: cada dato es una oración llana de un tema conocido', (_origin, access) => {
    const texts = [
      ...access.facts.map(fact => fact.text),
      ...access.costs.map(cost => cost.value),
      ...access.notes,
      ...Object.values(access.steps ?? {}).flat(),
    ]
    for (const text of texts) {
      expect(text.length, text).toBeGreaterThan(15)
      expect(text.length, text).toBeLessThanOrEqual(260)
      expect(text, text).toMatch(/[.»]$/)
      expect(text, text).not.toMatch(/\s{2}/)
      // Lo que la entidad dice de sí misma para vender no es un dato.
      expect(text.toLowerCase(), text).not.toMatch(/la mejor|el mejor|mejores precios|líder/)
    }
    for (const fact of access.facts) expect(ACCESS_TOPICS).toContain(fact.topic)
    for (const cost of access.costs) expect(cost.label).toBeTruthy()
    for (const journey of Object.keys(access.steps ?? {})) {
      expect(['counter', 'account', 'app']).toContain(journey)
    }
    if (access.defaultJourney) {
      expect(['counter', 'account', 'app']).toContain(access.defaultJourney)
    }
  })

  it('Prex: sus pasos son los de la app, con costos y disponibilidad', () => {
    const profile = buildCasaProfile('prex')
    expect(profile.category).toBe('fintech')
    expect(profile.founded).toBe('2015')
    expect(profile.access?.steps?.app).toHaveLength(4)
    expect(profile.access?.availability).toBe('Las 24 horas, todos los días.')
    expect(profile.access?.costs.map(cost => cost.label)).toContain('Cambiar moneda')
    expect(profile.strengths.length).toBeLessThanOrEqual(4)
    expect(profile.researchedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('los bancos que sólo publican precio de transferencia arrancan por los pasos de cuenta', () => {
    expect(CASA_ACCESS.bbva!.defaultJourney).toBe('account')
    expect(CASA_ACCESS.scotiabank!.defaultJourney).toBe('account')
    expect(buildCasaProfile('bbva').access?.defaultJourney).toBe('account')
  })

  it('los datos llegan agrupados por tema, en el orden de los temas', () => {
    for (const [origin] of entries) {
      const ranks = buildCasaProfile(origin).access!.facts.map(fact =>
        ACCESS_TOPICS.indexOf(fact.topic)
      )
      expect(ranks, origin).toEqual([...ranks].sort((a, b) => a - b))
    }
  })

  it('un monto viaja con espacio duro: «$ 1.500» no se parte en dos renglones', () => {
    const access = buildCasaProfile('prex').access!
    const texts = [...access.steps!.app!, ...access.costs.map(cost => cost.value), ...access.notes]
    expect(texts.join(' ')).toContain('$\u00A01.500')
    for (const text of texts) expect(text).not.toMatch(/\$ \d/)
    const brou = buildCasaProfile('brou').access!
    expect(brou.costs[0]!.value).toContain('$\u00A0300.000')
  })

  it('un origen que nadie relevó no inventa nada', () => {
    expect(buildCasaProfile('cambio_que_no_existe')).toEqual({
      origin: 'cambio_que_no_existe',
      category: 'casa',
      founded: null,
      strengths: [],
      weaknesses: [],
      researchedOn: null,
      access: null,
      website: '',
      bcu: '',
      currencies: [],
      branches: { total: 0, departments: [], shown: [], weekday: null },
      whatsapp: null,
    })
  })

  it('con el directorio suma sitio, ficha del BCU, monedas y sucursales', () => {
    const profile = buildCasaProfile('gales', {
      branches: [branch({ name: 'Casa Central' })],
      casas: { gales: { website: 'https://www.gales.com.uy/home/', bcu: 'ftp://no' } },
      quotes: { gales: ['USD', 'EUR'] },
    })
    expect(profile.website).toBe('https://www.gales.com.uy/home/')
    expect(profile.bcu).toBe('')
    expect(profile.currencies).toEqual(['USD', 'EUR'])
    expect(profile.branches.total).toBe(1)
  })
})

describe('WhatsApp', () => {
  it('el número se enlaza a wa.me y se escribe como se lee', () => {
    expect(whatsappLink('59899045303')).toEqual({
      href: 'https://wa.me/59899045303',
      label: '+598 99 045 303',
    })
    expect(whatsappLink('59824004577')).toEqual({
      href: 'https://wa.me/59824004577',
      label: '+598 2400 4577',
    })
  })

  it('un número que no es uruguayo, o no tiene forma de número, no es un enlace', () => {
    expect(whatsappLink('5491112345678')).toBeNull()
    expect(whatsappLink('598123')).toBeNull()
    expect(whatsappLink('')).toBeNull()
    expect(whatsappLink(null)).toBeNull()
  })

  const withWhatsapp = Object.entries(CASA_ACCESS).filter(([, access]) => access.whatsapp)
  const withBranches = Object.entries(CASA_ACCESS).filter(([, access]) => access.branchWhatsapp)

  it('las entidades que publican WhatsApp lo tienen', () => {
    expect(withWhatsapp.length).toBeGreaterThanOrEqual(10)
    for (const origin of ['gales', 'cambio18', 'la_favorita', 'matriz', 'suizo', 'cambio_fenix']) {
      expect(CASA_ACCESS[origin]?.whatsapp, origin).toBeTruthy()
    }
    for (const origin of ['gales', 'aeromar', 'cambio_oriental']) {
      expect(CASA_ACCESS[origin]?.branchWhatsapp, origin).toBeTruthy()
    }
  })

  it.each(withWhatsapp)('%s: número uruguayo válido y para qué sirve', (_origin, access) => {
    expect(whatsappLink(access.whatsapp!.number)).not.toBeNull()
    expect(access.whatsapp!.purpose.length).toBeGreaterThan(5)
    expect(access.whatsapp!.purpose).not.toMatch(/[.|]$/)
  })

  it.each(withBranches)('%s: cada sucursal con un número válido y distinto', (_origin, access) => {
    const numbers = Object.values(access.branchWhatsapp!)
    for (const number of numbers) expect(whatsappLink(number), number).not.toBeNull()
    expect(new Set(numbers).size).toBe(numbers.length)
    for (const slug of Object.keys(access.branchWhatsapp!)) expect(slug).toMatch(/^[a-z0-9-]+$/)
  })

  it('el número ya no se repite como dato de texto: lo dice el botón', () => {
    for (const [origin, access] of withWhatsapp) {
      const digits = access.whatsapp!.number.slice(3)
      for (const fact of access.facts) {
        expect(fact.text.replace(/\D/g, ''), origin).not.toContain(digits)
      }
    }
  })

  it('el perfil arma el enlace de la entidad y el de cada sucursal', () => {
    const profile = buildCasaProfile('gales', {
      branches: [
        branch({ name: 'Casa Central', slug: 'cambio-gales-av-18-de-julio-1046' }),
        branch({ name: 'Otra', slug: 'cambio-gales-sin-whatsapp' }),
      ],
      casas: {},
    })
    expect(profile.whatsapp).toEqual({
      href: 'https://wa.me/59891001976',
      label: '+598 91 001 976',
      purpose: 'Operativa online y consultas',
    })
    const [central, other] = profile.branches.shown
    expect(central!.whatsapp).toEqual({
      href: 'https://wa.me/59892300889',
      label: '+598 92 300 889',
    })
    expect(other!.whatsapp).toBeNull()
  })

  it('el componente abre WhatsApp en otra pestaña y mide el clic', () => {
    const component = read('components/casa/HowItWorks.vue')
    expect(component).toContain('data-testid="casa-how-whatsapp"')
    expect(component).toMatch(
      /:href="whatsapp\.href"\s+target="_blank"\s+rel="noopener noreferrer"/
    )
    expect(component).toContain(':data-cta="`casa-how-whatsapp-${origin}`"')
  })
})

describe('dónde va el bloque', () => {
  const component = read('components/casa/HowItWorks.vue')
  const branches = read('components/casa/Branches.vue')

  it('lo que llega al navegador no arrastra los archivos de lo relevado', () => {
    expect(component).not.toMatch(/casasDirectory|casaAccessData/)
    expect(component).toMatch(/import type \{[^}]*\} from '~\/utils\/casaProfile'/)
    expect(component).not.toMatch(/import \{[^}]*\} from '~\/utils\/casaProfile'/)
    expect(read('utils/casaHowItWorks.ts')).not.toMatch(
      /from '\.\/(casasDirectory|casaProfile|casaAccessData|branches)'/
    )
  })

  it('el BCU no es una casa donde se cambie: el componente no se dibuja', () => {
    expect(component).toContain('v-if="visible"')
    expect(component).toContain("props.origin.toLowerCase() !== 'bcu'")
  })

  it('«abierto ahora» se calcula en el navegador, no en el HTML que se guarda en el borde', () => {
    expect(branches).toMatch(/onMounted\(\(\) => \{\s*now\.value = new Date\(\)/)
    expect(branches).toMatch(/now\.value \? openStatus\(branch\.windows, now\.value\) : null/)
  })

  it('el orden es el de las preguntas del lector', () => {
    const order = [
      'data-testid="casa-how-glance"',
      'data-testid="casa-how-quotes"',
      'data-testid="casa-how-calc"',
      'data-testid="casa-how-steps"',
      'data-testid="casa-how-facts"',
      '<CasaBranches',
      'data-testid="casa-how-costs"',
    ].map(marker => component.indexOf(marker))
    expect(order.every(index => index > -1)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('/historico/<casa>/<moneda>: precio, gráfico, y «Cómo cambiar» en su pestaña', () => {
    const src = read('pages/historico/[origin]/[currency]/[[type]].vue')
    expect(src.match(/<CasaHowItWorks\b/g)).toHaveLength(1)
    expect(src.match(/<CasaBranches\b/g)).toHaveLength(1)
    const order = [
      '<h1',
      'data-testid="history-now"',
      '<VTabs',
      'id="historico"',
      'data-testid="history-period"',
      '<Line',
      '{{ answerSentence }}\n                  <time',
      '<CasaHowItWorks',
      '<CasaBranches',
      'class="cu-changes"',
      '<dl v-if="periodRecords"',
      '<VDataTable',
    ].map(marker => src.indexOf(marker))
    expect(order.every(index => index > -1)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(src).toContain('history-anchor="historico"')
    // Las sucursales tienen su pestaña: el bloque no las repite.
    expect(src).toContain(':show-branches="false"')
    // Un solo precio elegido: el de «Cómo cambiar» y el del encabezado son el mismo.
    expect(src).toContain('@update:type="pickedType = $event"')
    const component = read('components/casa/HowItWorks.vue')
    expect(component).toMatch(/emit\('update:type', quote\.type\)/)
    expect(component).toMatch(/watch\(\s*\(\) => props\.type,\s*\(\) => \{\s*picked\.value = null/)
  })

  it('/historico/<casa>: el bloque va entre el encabezado y la tabla de monedas', () => {
    const src = read('pages/historico/[origin]/index.vue')
    expect(src.match(/<CasaHowItWorks\b/g)).toHaveLength(1)
    const h1 = src.indexOf('<h1')
    const block = src.indexOf('<CasaHowItWorks')
    const table = src.indexOf('id="cotizaciones"')
    expect(h1).toBeLessThan(block)
    expect(block).toBeLessThan(table)
    expect(table).toBeLessThan(src.indexOf('<VDataTable'))
  })

  it('/casa/<casa>: el bloque va antes de la tabla, con las filas del dólar y su tipo', () => {
    const src = read('pages/casa/[origin]/index.vue')
    expect(src.match(/<CasaHowItWorks\b/g)).toHaveLength(1)
    expect(src.indexOf('<CasaHowItWorks')).toBeLessThan(src.indexOf('data-testid="casa-rates"'))
    expect(src).toContain(':rows="data.howRows"')
    expect(src).toMatch(/howRows: rows\s*\.filter\(row => row\.origin === casaOrigin/)
  })
})

describe('isKnownCasaOrigin', () => {
  const directory = {
    branches: [{ origin: 'aspen' }],
    casas: { gales: {} },
    quotes: { varlix: ['USD'] },
  } as unknown as CasaDirectorySlice

  it('an origin nobody knows is not a casa (the API used to invent a profile for «zzz»)', () => {
    expect(isKnownCasaOrigin('zzz', directory)).toBe(false)
  })

  it('knows a casa by its curated data, its directory entry, its quotes or its branches', () => {
    expect(isKnownCasaOrigin('brou', directory)).toBe(true)
    expect(isKnownCasaOrigin('gales', directory)).toBe(true)
    expect(isKnownCasaOrigin('varlix', directory)).toBe(true)
    expect(isKnownCasaOrigin('aspen', directory)).toBe(true)
  })

  it('without the directory it does not refuse what only the directory could vouch for', () => {
    expect(isKnownCasaOrigin('zzz', null)).toBe(true)
  })
})
