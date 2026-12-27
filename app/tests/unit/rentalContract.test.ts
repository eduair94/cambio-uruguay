import { describe, expect, it } from 'vitest'
import {
  CONTRACT_CLAUSES,
  NULL_CLAUSES,
  REGIME_SOURCES,
  RENTAL_CHECKLIST,
  RENTAL_CHECKLIST_TOTAL,
  RENTAL_CONTRACT_SOURCES,
  WHO_PAYS,
  pendingChecklistText,
  sanitizeRentalChecklist,
} from '../../utils/rentalContract'

const ids = RENTAL_CHECKLIST.flatMap(group => group.items.map(item => item.id))

describe('the list to tick', () => {
  it('has one id per item, because the id is what the browser stores', () => {
    expect(new Set(ids).size).toBe(RENTAL_CHECKLIST_TOTAL)
  })

  it('keeps only the stored ids that exist today', () => {
    expect(sanitizeRentalChecklist(['agua', 'agua', 'inventada', 7, null])).toEqual(['agua'])
    expect(sanitizeRentalChecklist({ agua: true })).toEqual([])
  })

  it('copies what is still open, without the groups that are done', () => {
    const visit = RENTAL_CHECKLIST.find(group => group.id === 'visita')!
    const text = pendingChecklistText(visit.items.map(item => item.id))
    expect(text).not.toContain(visit.title)
    expect(text).toContain('Inventario firmado por los dos')
    expect(text).toContain('https://cambio-uruguay.com/contrato-de-alquiler-uruguay')
    expect(pendingChecklistText(ids)).toBe('')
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
