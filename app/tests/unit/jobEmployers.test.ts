import { describe, expect, it } from 'vitest'
import {
  EMPLOYERS_PAGE,
  NO_EMPLOYER_FILTERS,
  employerFilterOptions,
  filterEmployers,
  zonesText,
} from '../../utils/jobEmployers'
import { JOB_EMPLOYERS } from '../../utils/jobEmployersData'

const find = (filters: Partial<typeof NO_EMPLOYER_FILTERS>) =>
  filterEmployers(JOB_EMPLOYERS, { ...NO_EMPLOYER_FILTERS, ...filters })

describe('jobEmployers', () => {
  it('keeps every employer whole: unique id, secure page, a zone', () => {
    expect(new Set(JOB_EMPLOYERS.map(employer => employer.id)).size).toBe(JOB_EMPLOYERS.length)
    for (const employer of JOB_EMPLOYERS) {
      expect(employer.url, employer.id).toMatch(/^https?:\/\//)
      expect(employer.zones.length, employer.id).toBeGreaterThan(0)
      if (employer.kind === 'correo')
        expect(employer.email, employer.id).toMatch(/^[^\s@]+@[^\s@]+$/)
    }
  })

  it('has as many as its page says', () => {
    expect(EMPLOYERS_PAGE.description).toContain('Más de cien')
    expect(JOB_EMPLOYERS.length).toBeGreaterThan(100)
  })

  it('adds zones up and crosses them with the traits', () => {
    const both = find({ zone: 'montevideo,maldonado' })
    expect(both.length).toBeGreaterThanOrEqual(find({ zone: 'maldonado' }).length)
    for (const employer of find({ zone: 'maldonado', trait: 'sin-experiencia' })) {
      expect(employer.zones).toContain('maldonado')
      expect(employer.traits).toContain('sin-experiencia')
    }
  })

  it('finds by text without accents, and offers only options with rows', () => {
    expect(find({ search: 'farmashop' })).toHaveLength(1)
    for (const { value } of employerFilterOptions(JOB_EMPLOYERS).sector)
      expect(find({ sector: value }).length).toBeGreaterThan(0)
  })

  it('names the zones', () => {
    expect(zonesText(['montevideo', 'canelones', 'maldonado', 'interior'])).toBe('Todo el país')
    expect(zonesText(['montevideo', 'canelones'])).toBe('Montevideo y Canelones')
  })
})
