import { describe, expect, it } from 'vitest'
import { capMonthNotice, itauPrexState, itauPrexTitle, parseMonthlyUsd } from '~/utils/itauPrexCopy'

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
