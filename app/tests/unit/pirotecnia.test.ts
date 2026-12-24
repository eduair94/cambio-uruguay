import { describe, expect, it } from 'vitest'
import { pirotecniaGuide as guide } from '../../utils/guidePirotecnia'
import { getGuide } from '../../utils/guides'
import {
  MULTA_FRANJA_UR,
  PIROTECNIA_DEPARTAMENTOS,
  PIROTECNIA_TOPE_DB,
  PIROTECNIA_VERIFIED_AT,
} from '../../utils/pirotecnia'

describe('pirotecnia prohibida', () => {
  it('está en el catálogo, con una fila por departamento leído', () => {
    expect(getGuide(guide.slug)).toBe(guide)
    expect(PIROTECNIA_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const table = guide.sections.find(s => s.heading === 'Qué dice cada departamento')?.table
    expect(table?.rows).toHaveLength(PIROTECNIA_DEPARTAMENTOS.length)
  })

  it('cada departamento de la tabla tiene su fuente', () => {
    const labels = (guide.sources ?? []).map(s => `${s.label} ${s.publisher}`).join(' ')
    for (const d of PIROTECNIA_DEPARTAMENTOS) expect(labels, d.id).toContain(d.nombre)
  })

  it('dice el tope vigente y la multa de la franja costera', () => {
    expect(guide.description).toContain(`${PIROTECNIA_TOPE_DB} decibeles`)
    const multa = guide.faqs?.find(f => f.q.includes('multa'))?.a
    expect(multa).toContain(`${MULTA_FRANJA_UR.min} a ${MULTA_FRANJA_UR.max} UR`)
  })

  it('no dice que toda la pirotecnia está prohibida', () => {
    expect(guide.faqs?.[0]?.a).toMatch(/^No toda/)
  })
})
