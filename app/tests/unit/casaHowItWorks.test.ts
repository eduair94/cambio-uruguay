// El bloque «Cómo cambiar en <casa>»: qué canal le toca a cada fila, qué precio se explica, la
// cuenta del ejemplo, los textos en tres idiomas, el perfil relevado y dónde va en cada página.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  accessForRate,
  exampleAmount,
  isoDayToDmy,
  journeyFor,
  latestRowsByType,
  quotesFor,
  workedExample,
} from '../../utils/casaHowItWorks'
import { casaHowItWorksMessages } from '../../utils/casaHowItWorksMessages'
import { buildCasaProfile, CASA_ACCESS } from '../../utils/casaProfile'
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

describe('workedExample: la cuenta de comprar y vender', () => {
  it('se compra a la venta y se vende a la compra', () => {
    const example = workedExample({ buy: 40.55, sell: 40.95 })!
    expect(example.amount).toBe(100)
    expect(example.cost).toBeCloseTo(4095, 6)
    expect(example.proceeds).toBeCloseTo(4055, 6)
    expect(example.roundTripLossPct).toBeCloseTo(((40.95 - 40.55) / 40.95) * 100, 9)
  })

  it('la cantidad del ejemplo sigue al valor de la moneda', () => {
    expect(exampleAmount(41.9)).toBe(100)
    expect(exampleAmount(7.4)).toBe(100)
    expect(exampleAmount(0.9)).toBe(1000)
    expect(exampleAmount(0.03)).toBe(10_000)
    expect(exampleAmount(170_000)).toBe(1)
  })

  it('un precio que no cierra no arma ejemplo', () => {
    expect(workedExample(null)).toBeNull()
    expect(workedExample({ buy: 42, sell: 41 })).toBeNull()
    expect(workedExample({ buy: 0, sell: 41 })).toBeNull()
  })

  it('la fecha del relevamiento se escribe día/mes/año sin pasar por Date', () => {
    expect(isoDayToDmy('2026-11-30')).toBe('30/11/2026')
    expect(isoDayToDmy('2026-07-24T10:00:00Z')).toBe('24/07/2026')
    expect(isoDayToDmy('sin fecha')).toBe('sin fecha')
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

  it('cada recorrido tiene sus cuatro pasos y cada canal su etiqueta', () => {
    for (const journey of ['counter', 'account', 'app']) {
      for (const step of ['s1', 's2', 's3', 's4'])
        expect(es[`steps.${journey}.${step}`]).toBeTruthy()
    }
    for (const access of ['counter', 'bankCounter', 'app', 'bankApp', 'transfer']) {
      expect(es[`channel.${access}`]).toBeTruthy()
      expect(es[`how.${access}`]).toBeTruthy()
    }
  })
})

describe('el perfil relevado de una entidad', () => {
  it('Prex: fintech, con sus pasos, costos y fuentes propias', () => {
    const profile = buildCasaProfile('prex')
    expect(profile.category).toBe('fintech')
    expect(profile.founded).toBe('2015')
    expect(profile.access?.steps).toHaveLength(4)
    expect(profile.access?.costs.map(cost => cost.label)).toContain('Cambiar moneda')
    expect(profile.strengths.length).toBeGreaterThan(0)
    expect(profile.strengths.length).toBeLessThanOrEqual(4)
    expect(profile.weaknesses.length).toBeLessThanOrEqual(4)
    expect(profile.researchedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('un origen que nadie relevó no inventa nada: una casa de cambio sin listas', () => {
    expect(buildCasaProfile('cambio_que_no_existe')).toEqual({
      origin: 'cambio_que_no_existe',
      category: 'casa',
      founded: null,
      strengths: [],
      weaknesses: [],
      researchedOn: null,
      access: null,
    })
  })

  it('todo acceso relevado es de una entidad del directorio, con fuente https y fecha', () => {
    const known = new Set(CASAS_REPUTATION.map(entry => entry.code))
    for (const [origin, access] of Object.entries(CASA_ACCESS)) {
      expect(known.has(origin), origin).toBe(true)
      expect(access.steps.length, origin).toBeGreaterThan(0)
      expect(access.sources.length, origin).toBeGreaterThan(0)
      for (const source of access.sources) expect(source.url, origin).toMatch(/^https:\/\//)
      expect(access.checkedOn, origin).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      for (const cost of access.costs) {
        expect(cost.label, origin).toBeTruthy()
        expect(cost.value, origin).toBeTruthy()
      }
    }
  })

  it('un monto no se parte entre el signo y la cifra: «$ 1.500» viaja con espacio duro', () => {
    const access = buildCasaProfile('prex').access!
    const texts = [...access.steps, ...access.costs.map(cost => cost.value), ...access.notes]
    expect(texts.join(' ')).toContain('$\u00A01.500')
    for (const text of texts) expect(text).not.toMatch(/\$ \d/)
    for (const lang of ['es', 'en', 'pt'] as const) {
      expect(casaHowItWorksMessages[lang].example).toContain('$\u00A0{cost}')
      expect(casaHowItWorksMessages[lang].loss).toContain('{pct}\u00A0%')
    }
  })
})

describe('dónde va el bloque', () => {
  it('lo que llega al navegador no arrastra el archivo de reputación', () => {
    const component = read('components/casa/HowItWorks.vue')
    expect(component).not.toMatch(/casasDirectory/)
    expect(component).toMatch(/import type \{ CasaProfile \} from '~\/utils\/casaProfile'/)
    expect(read('utils/casaHowItWorks.ts')).not.toMatch(/from '\.\/(casasDirectory|casaProfile)'/)
  })

  it('el BCU no es una casa donde se cambie: el componente no se dibuja', () => {
    const component = read('components/casa/HowItWorks.vue')
    expect(component).toContain('v-if="visible"')
    expect(component).toContain("props.origin.toLowerCase() !== 'bcu'")
  })

  it('/historico/<casa>/<moneda>: precio de hoy, cómo se toma y recién después el histórico', () => {
    const src = read('pages/historico/[origin]/[currency]/[[type]].vue')
    expect(src.match(/<CasaHowItWorks\b/g)).toHaveLength(1)
    const answer = src.indexOf('{{ answerSentence }}')
    const block = src.indexOf('<CasaHowItWorks')
    const history = src.indexOf('id="historico"')
    const records = src.indexOf('<dl v-if="periodRecords"')
    const changes = src.indexOf('class="cu-changes')
    const period = src.indexOf('<!-- Period Selection -->')
    expect(answer).toBeGreaterThan(-1)
    expect(answer).toBeLessThan(block)
    expect(block).toBeLessThan(history)
    expect(history).toBeLessThan(records)
    expect(records).toBeLessThan(changes)
    expect(changes).toBeLessThan(period)
    expect(src).toContain('history-anchor="historico"')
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
