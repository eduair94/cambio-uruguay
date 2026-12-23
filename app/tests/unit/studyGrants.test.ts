import { describe, expect, it } from 'vitest'
import { discrepancyProblems } from '../../utils/sourceDiscrepancy'
import {
  BUTIA_AGE_DISCREPANCY,
  FUND_FIRST_YEAR_2026,
  FUND_LIMIT_ROWS,
  FUND_RENEWAL_YEAR_2026,
  FUND_STEPS,
  GRANT_2026_UYU,
  GRANT_WINDOWS,
  fundIncomeCheck,
  longDay,
  STUDY_GRANTS_FAQS,
  WELFARE_ROWS,
} from '../../utils/studyGrants'
import { STUDENT_HOUSING_BPC, STUDENT_HOUSING_FAQS } from '../../utils/studentHousing'

const window = (id: string) => GRANT_WINDOWS.find(w => w.id === id)!

describe('/becas-para-estudiar-uruguay', () => {
  it('2 BPC de 2026 son los $ 13.728 que publica el Fondo', () => {
    expect(GRANT_2026_UYU).toBe(13728)
    expect(GRANT_2026_UYU).toBe(2 * STUDENT_HOUSING_BPC)
    expect(FUND_FIRST_YEAR_2026).toBe('$\u00A0109.824')
    expect(FUND_RENEWAL_YEAR_2026).toBe('$\u00A0137.280')
  })

  it('cada llamado abre antes de cerrar', () => {
    for (const w of GRANT_WINDOWS) expect(w.opens < w.closes, w.id).toBe(true)
    expect(longDay('2027-02-28')).toBe('28 de febrero de 2027')
  })

  it('el Fondo cierra antes que el llamado de ingreso de Bienestar, como dice la nota', () => {
    expect(window('fondo-nueva').closes < window('bienestar-ingreso').closes).toBe(true)
    const deadline = STUDY_GRANTS_FAQS.find(f => f.id === 'hasta-cuando')!
    expect(deadline.answer).toContain(longDay(window('fondo-nueva').closes))
  })

  it('cada paso lleva el texto que dibuja StepList', () => {
    for (const step of FUND_STEPS) expect(step.text.length, step.title).toBeGreaterThan(20)
  })

  it('Bienestar tiene ocho becas', () => expect(WELFARE_ROWS).toHaveLength(8))

  it('el aviso de la edad de Butiá se puede publicar', () => {
    expect(discrepancyProblems(BUTIA_AGE_DISCREPANCY)).toEqual([])
  })

  it('la página de pensiones no manda a octubre a quien recién entra', () => {
    const answers = STUDENT_HOUSING_FAQS.map(f => f.a).join(' ')
    expect(answers).toContain('del 25 de febrero al 18 de marzo de 2027')
    expect(answers).toContain('deberán optar por una sola')
  })

  it('los topes por persona, en pesos de 2026', () => {
    expect(FUND_LIMIT_ROWS[0]!.limit).toBe('3,25 BPC ($\u00A022.308)')
    expect(FUND_LIMIT_ROWS[1]!.exception).toBe('4,8 BPC ($\u00A032.947)')
  })

  const check = (income: number | null, people = 1, kind: 'first' | 'renewal' = 'first') =>
    fundIncomeCheck({ income, people, kind })?.verdict ?? null

  it.each([
    [22308, 1, 'first', 'within'],
    [22308.01, 1, 'first', 'exception'],
    [29172, 1, 'first', 'exception'],
    [29172.01, 1, 'first', 'over'],
    [28485.6, 1, 'renewal', 'within'],
    [28486, 1, 'renewal', 'exception'],
    [32947.2, 1, 'renewal', 'exception'],
    [32948, 1, 'renewal', 'over'],
    [89232, 4, 'first', 'within'],
    [89233, 4, 'first', 'exception'],
    [0, 3, 'first', 'within'],
    [1e12, 12, 'first', 'over'],
  ] as const)('%s entre %s, %s: %s', (income, people, kind, verdict) => {
    expect(check(income, people, kind)).toBe(verdict)
  })

  it.each([null, -1, Number.NaN, Number.POSITIVE_INFINITY])('sin un ingreso válido (%s) calla', v =>
    expect(check(v)).toBeNull()
  )

  it.each([0, -2, 1.5, Number.NaN])('una cantidad de personas imposible (%s) calla', people =>
    expect(check(1000, people)).toBeNull()
  )

  it('el sueldo de un hermano cuenta por la mitad', () => {
    const result = fundIncomeCheck({
      income: 60000,
      siblingsIncome: 30000,
      people: 4,
      kind: 'first',
    })
    expect(result?.perPerson).toBe(18750)
    expect(
      fundIncomeCheck({ income: 60000, siblingsIncome: -1, people: 4, kind: 'first' })
    ).toBeNull()
  })
})
