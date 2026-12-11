import { describe, expect, it } from 'vitest'
import { consumoGuides } from '../../utils/guidesConsumo'
import { PATENTE_CALCULATOR_FAQ } from '../../utils/patenteCalculator'
import { SUCIVE_2027, SUCIVE_2027_BONUS_TEXT, SUCIVE_2027_DUE_TEXT } from '../../utils/sucive2027'

describe('publicación del Texto Ordenado SUCIVE 2027', () => {
  it('la guía y su FAQ comparten bonificaciones confirmadas y un calendario aún no verificado', () => {
    const guide = consumoGuides.find(item => item.slug === 'pagar-patente-sucive-uruguay')!
    const section = guide.sections.find(item => item.heading.includes('patente 2027'))!
    const faq = guide.faqs!.find(item => item.q.includes('vence la patente 2027'))!
    for (const body of [section.body, faq.a]) {
      expect(body).toContain(SUCIVE_2027_BONUS_TEXT)
      expect(body).toContain(SUCIVE_2027_DUE_TEXT)
    }
    expect(guide.sources?.some(item => item.url === SUCIVE_2027.sourceUrl)).toBe(true)
  })

  it('la FAQ de la calculadora no presenta el cronograma de 2026 como el de 2027', () => {
    const dates = PATENTE_CALCULATOR_FAQ.find(item => item.id === 'patente-vencimientos')!
    expect(dates.answer).toContain(SUCIVE_2027_DUE_TEXT)
    expect(dates.answer).toMatch(/Como referencia, en 2026/)
  })
})
