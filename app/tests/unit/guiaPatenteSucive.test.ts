import { describe, expect, it } from 'vitest'

import { getGuide } from '../../utils/guides'

const g = getGuide('pagar-patente-sucive-uruguay')!

describe('guía: patente del SUCIVE', () => {
  it('abre con las cuotas de 2027 y sigue con la consulta de deuda', () => {
    const [first, second] = g.sections
    expect(first!.heading).toContain('2027')
    expect(first!.body).toContain('enero, marzo, mayo, julio, setiembre y noviembre')
    expect(second!.heading).toMatch(/consultar la deuda/)
    expect(second!.body).toContain('sucive.gub.uy')
    expect(g.sections.at(-1)!.heading).toContain('2026')
  })

  it('no dice que falta el Texto Ordenado 2027, publicado el 9 de diciembre de 2026', () => {
    const text = [...g.sections.map(s => s.body), ...(g.faqs ?? []).map(f => f.a)].join(' ')
    expect(text).not.toMatch(/no había publicado el Texto Ordenado|ni el Texto Ordenado/)
  })
})
