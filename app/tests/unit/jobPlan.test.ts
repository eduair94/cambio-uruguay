import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { linkPath } from '../../utils/contentPage'
import { JOB_SECTORS, JOB_ZONES } from '../../utils/jobEmployers'
import {
  DEFAULT_ANSWERS,
  PLAN_AGES,
  PLAN_FACTS,
  PLAN_WHEN,
  PLAN_ZONES,
  buildPlan,
  type PlanAnswers,
} from '../../utils/jobPlan'

const plan = (answers: Partial<PlanAnswers> = {}) =>
  buildPlan({ ...DEFAULT_ANSWERS, ...answers }).flatMap(group => group.steps)
const ids = (answers: Partial<PlanAnswers> = {}) => plan(answers).map(step => step.id)
const facts = PLAN_FACTS.map(fact => fact.id)

const everyAnswer: PlanAnswers[] = PLAN_WHEN.flatMap(when =>
  PLAN_ZONES.flatMap(zone =>
    PLAN_AGES.flatMap(age => [
      { when: when.id, zone: zone.id, age: age.id, facts: [] },
      { when: when.id, zone: zone.id, age: age.id, facts },
    ])
  )
)

describe('buildPlan', () => {
  it('gives every combination something to do today, this week and this month', () => {
    for (const answers of everyAnswer) {
      expect(buildPlan(answers).map(group => group.id)).toEqual(['hoy', 'semana', 'mes'])
    }
  })

  it('puts a roof before anything else', () => {
    expect(ids({ facts: ['techo'] })[0]).toBe('techo')
    expect(ids()).not.toContain('techo')
  })

  it('does not send a minor to what they cannot do', () => {
    const minor = ids({ age: 'menor', when: 'semana', facts })
    expect(minor).toContain('menor')
    for (const step of ['empresas', 'llamados', 'changas', 'reparto', 'alimentos', 'salud'])
      expect(minor).not.toContain(step)
  })

  it('offers paid odd jobs only to who needs the money this week', () => {
    expect(ids({ when: 'semana' })).toContain('changas')
    expect(ids({ when: 'mes' })).not.toContain('changas')
  })

  it('links to pages that exist, with filters the employers page understands', () => {
    const sectors = JOB_SECTORS.map(sector => sector.id as string)
    const zones = JOB_ZONES.map(zone => zone.id as string)
    for (const { to } of everyAnswer.flatMap(answers => plan(answers))) {
      if (to.startsWith('#')) continue
      const file = fileURLToPath(new URL(`../../pages${linkPath(to)}.vue`, import.meta.url))
      expect(existsSync(file), to).toBe(true)
      const query = new URL(to, 'https://x.uy').searchParams
      for (const zone of query.get('zona')?.split(',') ?? []) expect(zones).toContain(zone)
      for (const sector of query.get('rubro')?.split(',') ?? []) expect(sectors).toContain(sector)
    }
  })
})
