import { describe, expect, it } from 'vitest'
import {
  capMonthNotice,
  itauPrexFigures,
  itauPrexState,
  itauPrexTitle,
  parseMonthlyUsd,
} from '~/utils/itauPrexCopy'

describe('itauPrexState', () => {
  it('Prex por encima de Itaú: la diferencia por US$ 1.000, redondeada a peso', () => {
    expect(itauPrexState(39.9, 40.99)).toEqual({ kind: 'gain', gapPerThousand: 1090 })
  })

  it('Prex igual o por debajo de Itaú: hoy no conviene', () => {
    expect(itauPrexState(40.99, 40.5).kind).toBe('worse')
    expect(itauPrexState(40, 40).kind).toBe('worse')
  })

  it('sin alguna de las dos pizarras no afirma nada', () => {
    expect(itauPrexState(null, 40.99).kind).toBe('unknown')
    expect(itauPrexState(39.9, undefined).kind).toBe('unknown')
  })
})

describe('itauPrexTitle', () => {
  it('con ganancia lleva la cifra y entra en el SERP con la marca', () => {
    const t = itauPrexTitle(itauPrexState(39.9, 40.99))
    expect(t).toContain('1.090')
    expect(t.length).toBeLessThanOrEqual(45)
  })

  it('sin ganancia no promete un monto', () => {
    expect(itauPrexTitle(itauPrexState(41, 40))).not.toContain('$')
    expect(itauPrexTitle({ kind: 'unknown' })).not.toContain('$')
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
})

describe('parseMonthlyUsd con formato uruguayo', () => {
  it('lee el punto de miles y la coma decimal', () => {
    expect(parseMonthlyUsd('2.000')).toBe(2000)
    expect(parseMonthlyUsd('1.000,5')).toBe(1000.5)
    expect(parseMonthlyUsd('-5')).toBe(0)
  })
})

describe('itauPrexFigures', () => {
  it('sin pizarra de Prex no inventa una pérdida ni avisos', () => {
    const f = itauPrexFigures(39.9, null, 2000)
    expect(f.today.net).toBeNull()
    expect(f.today.fees).toBeNull()
    expect(f.year).toBeNull()
    expect(f.warnings).toEqual([])
    expect(f.capNotice).toBeNull()
  })

  it('sin pizarra de Itaú tampoco', () => {
    const f = itauPrexFigures(null, 40.99, 2000)
    expect(f.today.net).toBeNull()
    expect(f.warnings).toEqual([])
  })

  it('con las dos pizarras: la cuenta de hoy, el año y el mes del acumulado', () => {
    const f = itauPrexFigures(39.9, 40.99, 2000)
    expect(Math.round(f.today.net!)).toBe(1090)
    expect(f.today.fees).toBe(0)
    expect(Math.round(f.year!.yearNetUyu)).toBe(26160)
    expect(f.capNotice).toContain('mes 8')
  })

  it('con monto 0 no dibuja el año', () => {
    expect(itauPrexFigures(39.9, 40.99, 0).year).toBeNull()
  })

  it('el día que Prex paga menos tampoco dibuja el año', () => {
    expect(itauPrexFigures(41, 40, 2000).year).toBeNull()
  })
})
