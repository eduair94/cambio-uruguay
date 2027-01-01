import { describe, expect, it } from 'vitest'
import { buildAumentoSalarialGuide } from '../../utils/guideAumentoSalarial'
import { guides } from '../../utils/guides'

// The 2027 minimum wage is in force since January 1st, 2027. Both guides kept telling the 2026 one
// as the current value the day the year changed.
const plain = (value: unknown) => JSON.stringify(value).replaceAll('\u00A0', ' ')

describe('el salario mínimo de 2026 ya es pasado', () => {
  it('la guía del salario mínimo lo cuenta en pasado', () => {
    const guide = guides.find(item => item.slug === 'salario-minimo-uruguay-cuanto-es')!
    expect(guide.description).toContain('Es $ 26.300')
    expect(guide.description).toContain('En 2026 fue $ 25.383')
    expect(plain(guide)).not.toMatch(/En 2026 es \$|rige el valor anterior|y es de \$ 25/)
  })

  it('la guía de aumento salarial da el de 2027 como vigente', () => {
    const text = plain(buildAumentoSalarialGuide())
    expect(text).toMatch(
      /El salario mínimo nacional es de \$ 26\.300 por mes desde el 1\.º de enero/
    )
    expect(text).toMatch(/Hasta el 31 de diciembre de 2026 fue de \$ 25\.383/)
    expect(text).not.toMatch(/Hasta el 31 de diciembre el piso sigue/)
  })
})
