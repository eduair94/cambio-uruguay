import { describe, expect, it } from 'vitest'
import {
  JOB_PROGRAMMES,
  NO_PROGRAMME_FILTERS,
  datedProgrammes,
  filterProgrammes,
  programmeState,
} from '../../utils/jobProgrammes'

const byId = (id: string) => JOB_PROGRAMMES.find(programme => programme.id === id)!

describe('jobProgrammes', () => {
  it('has unique ids, a secure address and windows in order', () => {
    expect(new Set(JOB_PROGRAMMES.map(programme => programme.id)).size).toBe(JOB_PROGRAMMES.length)
    for (const programme of JOB_PROGRAMMES) {
      expect(programme.url).toMatch(/^https:\/\//)
      expect(programme.ages.length).toBeGreaterThan(0)
      const days = (programme.windows ?? []).flatMap(({ from, to }) => [from, to])
      expect(days).toEqual([...days].sort())
    }
  })

  it('takes the state from the dates, both ends included', () => {
    const utu = byId('utu')
    expect(programmeState(utu, '2026-12-10').state).toBe('proximo')
    expect(programmeState(utu, '2026-12-11').state).toBe('abierto')
    expect(programmeState(utu, '2026-12-29').stateText).toBe('Abierto hasta el 29 de diciembre')
    expect(programmeState(utu, '2026-12-30').stateText).toBe('Abre el 1 de febrero')
    expect(programmeState(utu, '2027-02-24').state).toBe('cerrado')
    expect(programmeState(byId('inefop-cursos'), '2030-01-01').state).toBe('siempre')
  })

  it('puts what can be used today first', () => {
    const states = datedProgrammes('2026-12-23').map(programme => programme.state)
    expect(states[0]).toBe('abierto')
    expect(states.at(-1)).toBe('cerrado')
    expect(states.lastIndexOf('siempre')).toBeLessThan(states.indexOf('cerrado'))
  })

  it('adds options up inside a filter and crosses the filters', () => {
    const all = datedProgrammes('2026-12-23')
    const found = filterProgrammes(all, {
      ...NO_PROGRAMME_FILTERS,
      kind: 'trabajo,curso',
      age: 'menor',
    })
    expect(found.map(programme => programme.id).sort()).toEqual(['utu', 'yo-estudio-y-trabajo'])
    expect(filterProgrammes(all, NO_PROGRAMME_FILTERS)).toHaveLength(all.length)
  })
})
