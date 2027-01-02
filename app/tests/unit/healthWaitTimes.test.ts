import { describe, expect, it } from 'vitest'
import {
  checkWait,
  isWorkingDay,
  waitComplaint,
  waitDeadline,
  waitProblem,
  waitRuleById,
  WAIT_RULES,
  type WaitInput,
} from '../../utils/healthWaitTimes'

// The object of the page (title, links, sources…) is already checked by contentPages.test.ts. Here
// goes what only this topic knows: how Decreto 44/026 counts, and what the complaint says.
const TODAY = '2027-01-01'
const ask = (id: string, requested: string, given: string | null, today = TODAY): WaitInput => ({
  rule: waitRuleById(id),
  requested,
  given,
  today,
})

describe('the limits of Decreto 44/026', () => {
  it('has one rule per limit, each with its article', () => {
    const limits = Object.fromEntries(WAIT_RULES.map(r => [r.id, [r.days, r.unit, r.article]]))
    expect(limits).toEqual({
      'primer-nivel': [1, 'habiles', 5],
      'medico-tratante': [30, 'corridos', 6],
      'ginecologo-tratante': [90, 'corridos', 6],
      especialista: [30, 'corridos', 8],
      'especialista-tratante': [90, 'corridos', 8],
      'consulta-priorizada': [10, 'habiles', 9],
      cirujano: [2, 'habiles', 7],
      tomografia: [60, 'corridos', 12],
      resonancia: [90, 'corridos', 13],
      'estudio-priorizado': [30, 'corridos', 14],
      'cirugia-oncologica': [30, 'corridos', 10],
      'otra-cirugia': [179, 'corridos', 11],
    })
  })
})

describe('how the days are counted (art. 4)', () => {
  it('a holiday is not a working day, paid or not', () => {
    expect(isWorkingDay('2026-11-02')).toBe(false) // Difuntos, a Monday and not a paid holiday
    expect(isWorkingDay('2026-12-25')).toBe(false)
    expect(isWorkingDay('2027-01-02')).toBe(false) // Saturday
    expect(isWorkingDay('2026-11-03')).toBe(true)
  })

  it('running days count weekends and holidays', () => {
    expect(waitDeadline(waitRuleById('especialista'), '2026-11-03')).toBe('2026-12-03')
  })

  it('a last day that is not a working one moves to the next', () => {
    // 30 days from Thursday 5/11 is Saturday 5/12: Monday 7/12.
    expect(waitDeadline(waitRuleById('especialista'), '2026-11-05')).toBe('2026-12-07')
    // 30 days from 2/12 is 1/1, a Friday and a holiday: Monday 4/1, across the year.
    expect(waitDeadline(waitRuleById('especialista'), '2026-12-02')).toBe('2027-01-04')
  })

  it('working days skip the weekend and the holidays', () => {
    const general = waitRuleById('primer-nivel')
    expect(waitDeadline(general, '2026-11-10')).toBe('2026-11-11')
    expect(waitDeadline(general, '2026-11-13')).toBe('2026-11-16') // Friday to Monday
    expect(waitDeadline(general, '2026-10-30')).toBe('2026-11-03') // over the 2/11 holiday
    expect(waitDeadline(waitRuleById('cirujano'), '2026-11-12')).toBe('2026-11-16')
    // Asked for on a Saturday, the 24 working hours start on Monday.
    expect(waitDeadline(general, '2026-11-14')).toBe('2026-11-17')
  })

  it('«menos de 180 días»: day 179 complies and day 180 does not', () => {
    // 179 days from 11/5/2026 is Friday 6/11.
    const rule = ['otra-cirugia', '2026-05-11'] as const
    expect(checkWait(ask(...rule, '2026-11-06'))!.status).toBe('on-time')
    expect(checkWait(ask(...rule, '2026-11-07'))!.status).toBe('late')
  })

  it('the three studies of art. 13 shorten to 60 days from December 2027', () => {
    const after = '2028-01-10'
    expect(checkWait(ask('resonancia', '2027-11-30', null, after))!.limit).toBe('90 días corridos')
    expect(checkWait(ask('resonancia', '2027-12-01', null, after))!.limit).toBe('60 días corridos')
    expect(waitDeadline(waitRuleById('resonancia'), '2027-12-01')).toBe('2028-01-31')
  })
})

describe('the verdict', () => {
  it('the last day complies and the next one does not', () => {
    expect(checkWait(ask('especialista', '2026-11-03', '2026-12-03'))).toMatchObject({
      status: 'on-time',
      overBy: 0,
    })
    expect(checkWait(ask('especialista', '2026-11-03', '2026-12-04'))).toMatchObject({
      status: 'late',
      overBy: 1,
      waited: 31,
    })
  })

  it('without a date it looks at today', () => {
    expect(checkWait(ask('especialista', '2026-11-03', null))!.status).toBe('overdue')
    expect(checkWait(ask('especialista', '2026-12-20', null))!.status).toBe('waiting')
  })

  it('says nothing while a date is missing', () => {
    expect(checkWait(ask('especialista', '', null))).toBeNull()
    expect(checkWait(ask('especialista', '2026-11-03', ''))).toBeNull()
  })

  it('refuses dates it cannot judge, and says why', () => {
    const cases = [
      [ask('especialista', '2027-01-02', null), 'requested-in-future'],
      [ask('especialista', '2026-11-03', '2026-11-02'), 'given-before-request'],
      [ask('especialista', '2026-05-03', '2026-09-01'), 'before-decree'],
    ] as const
    for (const [input, problem] of cases) {
      expect(waitProblem(input)).toBe(problem)
      expect(checkWait(input)).toBeNull()
    }
    expect(waitProblem(ask('especialista', '2026-05-04', null))).toBeNull()
  })
})

describe('the complaint', () => {
  const textFor = (input: WaitInput) => waitComplaint(input, checkWait(input)!)

  it('carries the two dates, the limit, its article and the day it expired', () => {
    const text = textFor(ask('especialista', '2026-11-03', '2027-01-20'))
    expect(text).toContain('El 3 de noviembre de 2026 pedí una consulta con un especialista.')
    expect(text).toContain('para el 20 de enero de 2027, 78 días después')
    expect(text).toContain('El artículo 8 del Decreto 44/026')
    expect(text).toContain('venció el 3 de diciembre de 2026')
    expect(text).toContain('10 días corridos')
  })

  it('a deadline still ahead is not said as past', () => {
    const input = ask('especialista', '2027-01-04', '2027-04-20', '2027-01-04')
    expect(checkWait(input)).toMatchObject({ status: 'late', expired: false })
    expect(textFor(input)).toContain('El plazo vence el 3 de febrero de 2027')
  })

  it('a surgery is counted from the indication, and no date is said as such', () => {
    const text = textFor(ask('cirugia-oncologica', '2026-11-03', null))
    expect(text).toContain('me indicaron una cirugía oncológica')
    expect(text).toContain('Todavía no me dieron fecha.')
  })

  it('asks for the personal data in brackets: the page never has it', () => {
    const text = textFor(ask('especialista', '2026-11-03', '2027-01-20'))
    for (const field of ['[nombre y apellido]', '[número]', '[firma y aclaración]'])
      expect(text).toContain(field)
  })
})
