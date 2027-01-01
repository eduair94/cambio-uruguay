import { describe, expect, it } from 'vitest'
import { checklistIds } from '../../utils/checklist'
import {
  CONTRACT_CLAUSES,
  NULL_CLAUSES,
  REGIME_SOURCES,
  RENTAL_CHECKLIST,
  RENTAL_CHECKLIST_STORAGE,
  RENTAL_CONTRACT_SOURCES,
  WHO_PAYS,
} from '../../utils/rentalContract'

const ids = checklistIds(RENTAL_CHECKLIST)

describe('the list to tick', () => {
  it('has one id per item, because the id is what the browser stores', () => {
    expect(new Set(ids).size).toBe(ids.length)
    expect(RENTAL_CHECKLIST_STORAGE).toBe('cu_rental_checklist')
  })
})

describe('the rules', () => {
  it('cite an official page each', () => {
    const rules = [...CONTRACT_CLAUSES, ...NULL_CLAUSES, ...WHO_PAYS, ...REGIME_SOURCES]
    for (const { cite, url } of [
      ...rules,
      ...RENTAL_CONTRACT_SOURCES.map(source => ({ cite: source.label, url: source.url })),
    ]) {
      expect(url, cite).toMatch(/^https:\/\/www\.(impo\.com|gub)\.uy\//)
    }
  })

  // Art. 102 leaves the buildings after June 1968 out of art. 76: telling its list as everyone's is
  // the mistake this page exists to avoid.
  it('never presents art. 76 as valid for every contract', () => {
    const fromArticle76 = NULL_CLAUSES.filter(clause => clause.cite.includes('art. 76'))
    expect(fromArticle76.length).toBeGreaterThan(0)
    for (const clause of fromArticle76) {
      expect(clause.where, clause.clause).toContain('Edificio anterior a 1968')
    }
  })

  // Ley 19.889, art. 428: tres nulidades (A, B y C). La multa (C) faltaba hasta el 27/12/2026.
  it('lists the three clauses the no-guarantee law voids', () => {
    const law = NULL_CLAUSES.filter(clause => clause.cite.includes('Ley 19.889, art. 428'))
    expect(law).toHaveLength(3)
    const fine = law.find(clause => clause.clause.startsWith('Multa'))!
    expect(fine.where).toBe('Régimen sin garantía')
  })
})
