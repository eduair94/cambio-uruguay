import { describe, expect, it } from 'vitest'
import {
  SUBSIDY_CAP_2026,
  hiringSubsidy,
  percentText,
  type SubsidyAnswers,
} from '../../utils/hiringSubsidy'

const ask = (answers: Partial<SubsidyAnswers>) =>
  hiringSubsidy({ age: 30, months: 12, woman: false, vulnerable: false, groups: [], ...answers })

// Each case is an article of the Decreto 276/026.
describe('hiringSubsidy', () => {
  it('art. 17: from 15 to 24 it takes more than three months', () => {
    expect(ask({ age: 20, months: 4 })).toEqual({ kind: 'yes', percent: 25, articles: [17] })
    expect(ask({ age: 20, months: 4, woman: true })).toMatchObject({ percent: 33.3 })
    expect(ask({ age: 20, months: 3 })).toEqual({ kind: 'soon', months: 3, percent: 25 })
  })

  it('art. 17: from 25 to 29, more than six', () => {
    expect(ask({ age: 26, months: 5 })).toEqual({ kind: 'soon', months: 6, percent: 25 })
    expect(ask({ age: 29, months: 7 })).toMatchObject({ kind: 'yes', percent: 25 })
  })

  it('without a group, between 30 and 45 there is none', () => {
    for (const age of [30, 45]) expect(ask({ age })).toEqual({ kind: 'no' })
  })

  it('art. 19: older than 45', () => {
    expect(ask({ age: 46 })).toEqual({ kind: 'yes', percent: 25, articles: [19] })
  })

  it('when the household is under the line it doubles and there is no waiting', () => {
    expect(ask({ age: 26, months: 0, vulnerable: true })).toMatchObject({
      kind: 'yes',
      percent: 50,
    })
    expect(ask({ age: 50, months: 0, vulnerable: true, woman: true })).toMatchObject({
      percent: 66.6,
    })
    expect(ask({ vulnerable: true })).toEqual({ kind: 'no' })
  })

  it('arts. 18, 20 and 21: groups at any age', () => {
    expect(ask({ groups: ['afro'] })).toMatchObject({ percent: 25, articles: [20] })
    expect(ask({ groups: ['cuidado'], woman: true })).toMatchObject({ percent: 33.3 })
    expect(ask({ groups: ['jefa'], woman: true })).toMatchObject({ articles: [18] })
    expect(ask({ groups: ['jefa'] })).toEqual({ kind: 'no' })
  })

  it('arts. 22 to 25: 80 % without waiting, and only the highest counts', () => {
    expect(ask({ groups: ['afro', 'discapacidad'], months: 0 })).toEqual({
      kind: 'yes',
      percent: 80,
      articles: [22],
    })
  })

  it('says nothing until there is an age and a number of months', () => {
    expect(ask({ age: null })).toEqual({ kind: 'incomplete' })
    expect(ask({ months: null })).toEqual({ kind: 'incomplete' })
    expect(ask({ age: 12 })).toEqual({ kind: 'incomplete' })
  })

  it('writes the figures as they are read here', () => {
    expect(percentText(33.3)).toBe('33,3 %')
    expect(SUBSIDY_CAP_2026).toBe(25397)
  })
})
