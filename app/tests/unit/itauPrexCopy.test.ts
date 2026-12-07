import { describe, expect, it } from 'vitest'
import {
  capMonthNotice,
  itauPrexFigures,
  itauPrexState,
  itauPrexTitle,
  parseDirection,
  parseMonthlyUsd,
} from '~/utils/itauPrexCopy'

/** Pizarras del 5/12/2026: la diferencia es la misma en los dos sentidos. */
const R = { itauBuy: 39.9, itauSell: 42.5, prexBuy: 40.79, prexSell: 41.61 }

describe('itauPrexState', () => {
  it('vender: Prex compra más caro, la diferencia por US$ 1.000 redondeada a peso', () => {
    expect(itauPrexState('vender', { ...R, prexBuy: 40.99 })).toEqual({
      kind: 'gain',
      gapPerThousand: 1090,
    })
  })

  it('comprar: Prex vende más barato', () => {
    expect(itauPrexState('comprar', R)).toEqual({ kind: 'gain', gapPerThousand: 890 })
  })

  it('igual o peor: hoy no conviene, con las dos tasas de esa dirección', () => {
    expect(itauPrexState('vender', { ...R, prexBuy: 39.5 })).toEqual({
      kind: 'worse',
      itau: 39.9,
      prex: 39.5,
    })
    expect(itauPrexState('comprar', { ...R, prexSell: 42.5 })).toEqual({
      kind: 'worse',
      itau: 42.5,
      prex: 42.5,
    })
  })

  it('sin alguna de las dos pizarras de esa dirección no afirma nada', () => {
    expect(itauPrexState('vender', { ...R, itauBuy: null }).kind).toBe('unknown')
    expect(itauPrexState('comprar', { ...R, prexSell: undefined }).kind).toBe('unknown')
  })
})

describe('itauPrexTitle', () => {
  it('el título por defecto no cambia y el de comprar entra en el SERP', () => {
    // formatUYU separa el signo con un espacio duro.
    expect(itauPrexTitle('vender', itauPrexState('vender', R)).replace(/\s/g, ' ')).toBe(
      'Itaú → Prex: $ 890 más por US$ 1.000'
    )
    expect(itauPrexTitle('comprar', itauPrexState('comprar', R)).length).toBeLessThanOrEqual(45)
    expect(itauPrexTitle('comprar', itauPrexState('comprar', R))).toContain('890')
  })

  it('sin ganancia no promete un monto', () => {
    expect(itauPrexTitle('vender', { kind: 'unknown' })).not.toContain('$')
    expect(itauPrexTitle('comprar', { kind: 'worse', itau: 42, prex: 43 })).not.toContain('$')
  })
})

describe('parseDirection', () => {
  it('sólo «comprar» es comprar', () => {
    expect(parseDirection('comprar')).toBe('comprar')
    expect(parseDirection('xyz')).toBe('vender')
    expect(parseDirection(undefined)).toBe('vender')
    expect(parseDirection(['comprar'])).toBe('vender')
  })
})

describe('capMonthNotice', () => {
  it('nombra el mes en que se pasa el acumulado de Prex', () => {
    expect(capMonthNotice(8)).toContain('mes 8')
    expect(capMonthNotice(null)).toBeNull()
  })
})

describe('parseMonthlyUsd', () => {
  it('sólo números finitos y no negativos', () => {
    expect(parseMonthlyUsd('')).toBe(0)
    expect(parseMonthlyUsd(-5)).toBe(0)
    expect(parseMonthlyUsd(Number.NaN)).toBe(0)
    expect(parseMonthlyUsd(2000)).toBe(2000)
    expect(parseMonthlyUsd('1500')).toBe(1500)
  })

  it('lee el punto de miles y la coma decimal', () => {
    expect(parseMonthlyUsd('2.000')).toBe(2000)
    expect(parseMonthlyUsd('1.000,5')).toBe(1000.5)
    expect(parseMonthlyUsd('-5')).toBe(0)
  })
})

describe('itauPrexFigures', () => {
  it('vender: $ 890 por US$ 1.000, US$ 22 en dólares, año 21.360 y mes 8', () => {
    const f = itauPrexFigures('vender', R, 2000)
    expect(Math.round(f.today.net!)).toBe(890)
    expect(f.today.fees).toBe(0)
    expect(Math.round(f.today.netUsd!)).toBe(22)
    expect(Math.round(f.year!.yearNetUyu)).toBe(21360)
    expect(Math.round(f.year!.yearNetUsd)).toBe(535)
    expect(f.capNotice).toContain('mes 8')
    expect(f.pesosPerMonth).toBeNull()
    expect(f.warnings).toEqual([])
  })

  it('comprar: $ 890 menos por US$ 1.000, US$ 21 más, año 21.360, sin mes y con «no aclara»', () => {
    const f = itauPrexFigures('comprar', R, 2000)
    expect(Math.round(f.today.net!)).toBe(890)
    expect(f.today.fees).toBe(0)
    expect(Math.round(f.today.netUsd!)).toBe(21)
    expect(Math.round(f.year!.yearNetUyu)).toBe(21360)
    expect(Math.round(f.year!.yearNetUsd)).toBe(513)
    expect(f.year!.capMonth).toBeNull()
    expect(f.capNotice).toContain('no aclara')
    expect(Math.round(f.pesosPerMonth!)).toBe(83220)
  })

  it('falta sólo la venta de Prex: comprar sin cifra, vender con cifra', () => {
    const r = { ...R, prexSell: null }
    const comprar = itauPrexFigures('comprar', r, 2000)
    expect(comprar.today.net).toBeNull()
    expect(comprar.today.netUsd).toBeNull()
    expect(comprar.year).toBeNull()
    expect(comprar.warnings).toEqual([])
    expect(comprar.capNotice).toBeNull()
    expect(itauPrexFigures('vender', r, 2000).today.net).not.toBeNull()
  })

  it('carga chica: vender US$ 45 y comprar US$ 30 avisan; US$ 50 no', () => {
    expect(itauPrexFigures('vender', R, 45).warnings.join()).toMatch(/U\$S 50/)
    expect(itauPrexFigures('comprar', R, 30).warnings.join()).toMatch(/\$ 1\.500/)
    expect(itauPrexFigures('vender', R, 50).warnings).toEqual([])
    expect(itauPrexFigures('comprar', R, 50).warnings).toEqual([])
  })

  it('comprar menos de US$ 1.250 por mes no llega al acumulado y no avisa', () => {
    expect(itauPrexFigures('comprar', R, 1000).capNotice).toBeNull()
  })

  it('con monto 0 no dibuja el año', () => {
    expect(itauPrexFigures('vender', R, 0).year).toBeNull()
    expect(itauPrexFigures('comprar', R, 0).year).toBeNull()
  })

  it('el día que Prex está peor tampoco dibuja el año', () => {
    expect(itauPrexFigures('vender', { ...R, prexBuy: 39 }, 2000).year).toBeNull()
    expect(itauPrexFigures('comprar', { ...R, prexSell: 43 }, 2000).year).toBeNull()
  })
})
