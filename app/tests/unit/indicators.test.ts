import { describe, expect, it } from 'vitest'
import type { ExchangeRate } from '../../types/api'
import { URUGUAY } from '../../utils/calculators'
import {
  EQUIVALENCE_AMOUNTS,
  STATIC_SNIPPET_UNITS,
  changeOverDays,
  currentIndicatorValue,
  dayLabelEs,
  equivalenceTable,
  indicatorFromSlug,
  indicators,
  isoDayLabelEs,
  listIndicatorSlugs,
  liveIndicatorReading,
  monthLabelEs,
  montevideoMonthKey,
  montevideoYear,
  monthlyHistory,
  staticIndicatorSnippet,
  staticValueIsCurrent,
} from '../../utils/indicators'
import { BPC_2025, BPC_2026 } from '../../utils/irpfCasos'

const row = (origin: string, code: string, value: number): ExchangeRate => ({
  origin,
  date: '2026-06-20',
  type: '',
  code,
  name: code,
  buy: value,
  sell: value,
})

describe('indicatorFromSlug / listIndicatorSlugs', () => {
  it('resolves every catalogue slug', () => {
    for (const slug of listIndicatorSlugs()) {
      expect(indicatorFromSlug(slug)?.slug).toBe(slug)
    }
  })

  it('is case-insensitive and trims', () => {
    expect(indicatorFromSlug('  UNIDAD-INDEXADA ')?.code).toBe('UI')
  })

  it('returns null for unknown or empty slugs', () => {
    expect(indicatorFromSlug('zzz')).toBeNull()
    expect(indicatorFromSlug('')).toBeNull()
    expect(indicatorFromSlug('   ')).toBeNull()
  })

  it('includes UI, UR, UP and BPC', () => {
    expect(listIndicatorSlugs()).toEqual([
      'unidad-indexada',
      'unidad-reajustable',
      'unidad-previsional',
      'bpc',
    ])
  })
})

describe('catalogue integrity', () => {
  it('gives every indicator non-empty copy and at least three FAQs', () => {
    for (const ind of indicators) {
      expect(ind.name.length).toBeGreaterThan(0)
      expect(ind.whatItIs.length).toBeGreaterThan(60)
      expect(ind.faqs.length).toBeGreaterThanOrEqual(3)
      expect(ind.referenceValue).toBeGreaterThan(0)
    }
  })

  /**
   * «¿Para qué se usa?» es un título que promete una respuesta, así que o hay tres usos o hay un
   * `useUnknown` que cambia el título y dice qué se leyó para no encontrarla. Lo que NO puede
   * haber es una lista corta rellenada para llenar el hueco: ésa es la forma en que una página
   * termina afirmando algo que ninguna norma dice.
   */
  it('lists at least three uses, or says explicitly that no source states one', () => {
    for (const ind of indicators) {
      if (ind.useUnknown) {
        expect(ind.usedFor, `${ind.slug} no puede tener las dos cosas`).toEqual([])
        expect(ind.useUnknown.heading.length, ind.slug).toBeGreaterThan(10)
        expect(ind.useUnknown.body.length, ind.slug).toBeGreaterThan(120)
        expect(ind.useUnknown.checked.length, ind.slug).toBeGreaterThanOrEqual(2)
        for (const src of ind.useUnknown.checked) {
          expect(src.url, `${ind.slug}: ${src.label}`).toMatch(/^https:\/\//)
          expect(src.label.length).toBeGreaterThan(5)
        }
        expect(ind.useUnknown.seenOn, ind.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      } else {
        expect(ind.usedFor.length, ind.slug).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('only allows UI/UR/UP/null as live codes', () => {
    for (const ind of indicators) {
      expect([null, 'UI', 'UR', 'UP']).toContain(ind.code)
    }
  })

  /** Una unidad sin decreto que fije su valor cita la norma que la CREA, no una que no existe. */
  it('cites a creating act only on live-valued units, never alongside a fixed legal value', () => {
    for (const ind of indicators) {
      if (!ind.createdBy) continue
      expect(ind.code, ind.slug).not.toBeNull()
      expect(ind.legal, ind.slug).toBeUndefined()
      expect(ind.createdBy.url).toMatch(/^https:\/\/www\.impo\.com\.uy\//)
      expect(ind.createdBy.promulgated).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(ind.createdBy.published).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(ind.createdBy.published >= ind.createdBy.promulgated).toBe(true)
    }
  })
})

describe('currentIndicatorValue', () => {
  const ui = indicatorFromSlug('unidad-indexada')!
  const ur = indicatorFromSlug('unidad-reajustable')!
  const bpc = indicatorFromSlug('bpc')!

  it('prefers the authoritative BCU row', () => {
    const rows = [
      row('itau', 'UI', 6.5),
      row('bcu', 'UI', 6.5827),
      row('cambio_argentino', 'UI', 6.6),
    ]
    expect(currentIndicatorValue(rows, ui)).toBe(6.5827)
  })

  it('falls back to the first valid non-BCU row when no BCU row exists', () => {
    const rows = [row('itau', 'UI', 6.5), row('cambio_argentino', 'UI', 6.6)]
    expect(currentIndicatorValue(rows, ui)).toBe(6.5)
  })

  it('falls back to the static reference value when the code is absent', () => {
    expect(currentIndicatorValue([], ur)).toBe(ur.referenceValue)
  })

  it('ignores zero / non-positive quotes', () => {
    const rows = [row('cambio_argentino', 'UI', 0), row('bcu', 'UI', 6.59)]
    expect(currentIndicatorValue(rows, ui)).toBe(6.59)
  })

  it('always returns the reference value for statically-valued indicators (BPC)', () => {
    const rows = [row('bcu', 'UI', 6.5827)]
    expect(currentIndicatorValue(rows, bpc)).toBe(bpc.referenceValue)
  })
})

describe('liveIndicatorReading', () => {
  const ui = indicatorFromSlug('unidad-indexada')!
  const ur = indicatorFromSlug('unidad-reajustable')!
  const bpc = indicatorFromSlug('bpc')!

  it('returns the BCU value with its date', () => {
    const rows = [row('itau', 'UI', 6.64), row('bcu', 'UI', 6.6436)]
    expect(liveIndicatorReading(rows, ui)).toEqual({ value: 6.6436, date: '2026-06-20' })
  })

  it('returns null — never the reference value — when the code is absent', () => {
    // The regression this exists for: a failed API read used to reach the <title> as "hoy".
    expect(liveIndicatorReading([], ur)).toBeNull()
    expect(liveIndicatorReading([row('bcu', 'UI', 6.64)], ur)).toBeNull()
  })

  it('has no live reading for statically-valued indicators', () => {
    expect(liveIndicatorReading([row('bcu', 'UI', 6.64)], bpc)).toBeNull()
  })

  it('skips non-positive and non-finite quotes', () => {
    const rows = [row('brou', 'UI', 0), row('bcu', 'UI', Number.NaN), row('itau', 'UI', 6.64)]
    expect(liveIndicatorReading(rows, ui)?.value).toBe(6.64)
  })

  it('keeps currentIndicatorValue falling back to the reference for the calculator', () => {
    expect(currentIndicatorValue([], ui)).toBe(ui.referenceValue)
  })
})

describe('equivalenceTable', () => {
  it('lists amounts for every indicator in the catalogue', () => {
    for (const ind of indicators) {
      expect(EQUIVALENCE_AMOUNTS[ind.slug]?.length).toBeGreaterThanOrEqual(8)
    }
  })

  it('multiplies and rounds to cents', () => {
    expect(equivalenceTable([1, 1.25, 10], 1940.77)).toEqual([
      { units: 1, pesos: 1940.77 },
      { units: 1.25, pesos: 2425.96 },
      { units: 10, pesos: 19407.7 },
    ])
    expect(equivalenceTable([1000], 6.6436)).toEqual([{ units: 1000, pesos: 6643.6 }])
  })

  it('returns nothing for a missing or invalid value', () => {
    expect(equivalenceTable([1, 2], 0)).toEqual([])
    expect(equivalenceTable([1, 2], Number.NaN)).toEqual([])
  })
})

describe('monthlyHistory', () => {
  const p = (date: string, value: number) => ({ date, buy: value, sell: value })

  it('keeps the last observation of each Montevideo month, oldest first', () => {
    const points = [
      p('2026-07-01T03:00:00.000Z', 1900),
      p('2026-07-31T03:00:00.000Z', 1910),
      p('2026-08-15T03:00:00.000Z', 1920),
      p('2026-09-16T03:00:00.000Z', 1940.77),
    ]
    const months = monthlyHistory(points)
    expect(months.map(m => [m.month, m.value])).toEqual([
      ['2026-07', 1910],
      ['2026-08', 1920],
      ['2026-09', 1940.77],
    ])
    expect(months[0]!.changePct).toBeNull()
    expect(months[2]!.changePct).toBeCloseTo(((1940.77 - 1920) / 1920) * 100, 6)
  })

  it('puts a row written before local midnight on the 1st in the previous month', () => {
    expect(montevideoMonthKey('2026-09-01T01:00:00.000Z')).toBe('2026-08')
    expect(montevideoMonthKey('2026-09-01T03:00:00.000Z')).toBe('2026-09')
    expect(montevideoMonthKey('nope')).toBeNull()
  })

  it('computes the first kept month against the month before the window', () => {
    const points = [
      p('2026-06-10T03:00:00.000Z', 100),
      p('2026-07-10T03:00:00.000Z', 110),
      p('2026-08-10T03:00:00.000Z', 121),
    ]
    const months = monthlyHistory(points, 2)
    expect(months.map(m => m.month)).toEqual(['2026-07', '2026-08'])
    expect(months[0]!.changePct).toBeCloseTo(10, 6)
  })

  it('ignores invalid dates and non-positive values, falling back to buy', () => {
    const months = monthlyHistory([
      { date: 'bad', sell: 5 },
      { date: '2026-08-10T03:00:00.000Z', sell: 0, buy: 0 },
      { date: '2026-08-11T03:00:00.000Z', sell: null, buy: 7 },
    ])
    expect(months).toEqual([
      { month: '2026-08', date: '2026-08-11T03:00:00.000Z', value: 7, changePct: null },
    ])
  })
})

describe('changeOverDays', () => {
  const p = (date: string, value: number) => ({ date, sell: value })

  it('compares the newest point with the one a year earlier', () => {
    const points = [p('2025-09-16T03:00:00.000Z', 1835.93), p('2026-09-16T03:00:00.000Z', 1940.77)]
    expect(changeOverDays(points)).toBeCloseTo(5.7105, 3)
  })

  it('refuses to label a shorter window as twelve months', () => {
    const points = [p('2026-01-16T03:00:00.000Z', 1880), p('2026-09-16T03:00:00.000Z', 1940.77)]
    expect(changeOverDays(points)).toBeNull()
    expect(changeOverDays([p('2026-09-16T03:00:00.000Z', 1)])).toBeNull()
  })
})

describe('date labels', () => {
  it('writes the Uruguayan "setiembre"', () => {
    expect(monthLabelEs('2026-09')).toBe('setiembre de 2026')
    expect(monthLabelEs('garbage')).toBe('garbage')
  })

  it('formats the day in Montevideo time', () => {
    expect(dayLabelEs('2026-09-16T03:00:00.000Z')).toBe('16 de setiembre de 2026')
    // 01:00 UTC on the 16th is still the 15th in Montevideo.
    expect(dayLabelEs('2026-09-16T01:00:00.000Z')).toBe('15 de setiembre de 2026')
    expect(dayLabelEs('nope')).toBeNull()
  })
})

// La BPC es el único indicador de valor fijo: un decreto por año. Lo que estos tests cuidan es que
// el número que va al título sea el del decreto vigente, el mismo que usan las calculadoras, y que
// el 1° de enero deje de llamarse "el de hoy" hasta que alguien cargue el nuevo.
describe('BPC: el valor del decreto vigente', () => {
  const bpc = indicatorFromSlug('bpc')!
  const in2026 = new Date('2026-10-19T15:00:00.000Z')

  it('es el mismo número en el indicador, la calculadora de sueldo y los casos de IRPF', () => {
    expect(bpc.referenceValue).toBe(BPC_2026)
    expect(bpc.referenceValue).toBe(URUGUAY.bpc)
    expect(bpc.legal?.previous.value).toBe(BPC_2025)
  })

  it('cita el decreto con su vigencia, y el aumento que declara cierra con los dos valores', () => {
    const legal = bpc.legal!
    expect(legal.act).toBe('Decreto N° 11/026')
    expect(legal.url).toBe('https://www.impo.com.uy/bases/decretos/11-2026')
    expect(legal.validFrom).toBe('2026-01-01')
    expect(legal.promulgated < legal.published).toBe(true)
    const change = (bpc.referenceValue / legal.previous.value - 1) * 100
    expect(change).toBeCloseTo(legal.previous.changePct, 2)
  })

  it('es el vigente sólo durante el año del decreto, en hora de Montevideo', () => {
    expect(staticValueIsCurrent(bpc, in2026)).toBe(true)
    // 31/12 a las 23:59 en Montevideo sigue siendo 2026; la medianoche ya es 2027.
    expect(staticValueIsCurrent(bpc, new Date('2027-01-01T02:59:00.000Z'))).toBe(true)
    expect(staticValueIsCurrent(bpc, new Date('2027-01-01T03:00:00.000Z'))).toBe(false)
    expect(montevideoYear(new Date('2027-01-01T02:59:00.000Z'))).toBe(2026)
    // Los de valor vivo nunca pasan por acá.
    expect(staticValueIsCurrent(indicatorFromSlug('unidad-reajustable')!, in2026)).toBe(false)
  })

  it('arma el snippet con el año, el decreto y los múltiplos que la gente busca', () => {
    const snippet = staticIndicatorSnippet(bpc, in2026)!
    expect(snippet.title).toBe('Valor de la BPC 2026: 1 BPC = $ 6.864')
    expect(`${snippet.title} | Cambio Uruguay`.length).toBeLessThanOrEqual(60)
    expect(snippet.description.length).toBeLessThanOrEqual(155)
    expect(snippet.description).toContain('rige desde el 1° de enero de 2026 (Decreto 11/026)')
    for (const n of STATIC_SNIPPET_UNITS) {
      const pesos = Math.round(n * bpc.referenceValue).toLocaleString('es-UY')
      expect(snippet.description).toContain(`${n} BPC = $ ${pesos}`)
    }
  })

  it('no publica snippet con cifra cuando el decreto ya no es el del año', () => {
    expect(staticIndicatorSnippet(bpc, new Date('2027-02-01T12:00:00.000Z'))).toBeNull()
    expect(staticIndicatorSnippet(indicatorFromSlug('unidad-indexada')!, in2026)).toBeNull()
  })

  it('la tabla de la UR tiene los montos que se buscan y no tenía (40, 75, 2, 6, 60, 8, 125 UR)', () => {
    // Search Console, 2026-10-17..11-13: cada uno con 100+ impresiones y 0 clics.
    for (const n of [2, 3, 4, 6, 8, 40, 60, 75, 125]) {
      expect(EQUIVALENCE_AMOUNTS['unidad-reajustable']).toContain(n)
    }
    for (const n of [30, 75, 750]) expect(EQUIVALENCE_AMOUNTS['unidad-indexada']).toContain(n)
  })

  it('las tablas van de menor a mayor y sin repetidos', () => {
    for (const amounts of Object.values(EQUIVALENCE_AMOUNTS)) {
      expect([...amounts].sort((a, b) => a - b)).toEqual([...amounts])
      expect(new Set(amounts).size).toBe(amounts.length)
    }
  })

  it('la tabla tiene los montos que se buscan (2, 3, 4 y 5 BPC) y los cortes del sueldo', () => {
    for (const n of [2, 2.5, 3, 4, 5, 7, 10]) expect(EQUIVALENCE_AMOUNTS.bpc).toContain(n)
  })

  it('las cifras de las preguntas frecuentes salen del mismo valor', () => {
    const text = bpc.faqs.map(f => f.answer).join(' ')
    for (const n of [1, 2, 3, 5, 7, 10]) {
      expect(text).toContain(`$ ${Math.round(n * BPC_2026).toLocaleString('es-UY')}`)
    }
    expect(text).toContain(`$ ${BPC_2025.toLocaleString('es-UY')}`)
  })

  it('fecha un día del calendario sin correrlo de zona', () => {
    expect(isoDayLabelEs('2026-01-01')).toBe('1° de enero de 2026')
    expect(isoDayLabelEs('2026-01-29')).toBe('29 de enero de 2026')
    expect(isoDayLabelEs('2026-01')).toBeNull()
  })
})
