import { describe, expect, it } from 'vitest'
import {
  BONUS_EDITIONS,
  CASE_ROWS,
  EDITION_ROWS,
  LAST_AMOUNT,
  MARCH_ROWS,
  SCHOOL_BONUS_FAQS,
  SCHOOL_BONUS_PAGE,
} from '../../contenido/paginas/bonoEscolar'

const faq = (id: string) => SCHOOL_BONUS_FAQS.find(f => f.id === id)!.answer

describe('/bono-escolar-uruguay', () => {
  it('suma un quintil y más escolares por año, hasta todas las públicas en 2028', () => {
    BONUS_EDITIONS.slice(1).forEach((row, i) => {
      const before = BONUS_EDITIONS[i]!
      expect(row.year).toBe(before.year + 1)
      expect(row.lastQuintile).toBe(before.lastQuintile + 1)
      expect(row.pupils).toBeGreaterThan(before.pupils)
    })
    expect(BONUS_EDITIONS.at(-1)).toMatchObject({ year: 2028, lastQuintile: 5 })
  })

  it('lo previsto no lleva ni monto ni día, y se lee como previsto', () => {
    for (const [i, row] of BONUS_EDITIONS.entries()) {
      if (!row.planned) continue
      expect(row).toMatchObject({ amount: null, firstDay: null })
      expect(EDITION_ROWS[i]).toMatchObject({ amount: 'Sin anunciar', firstDay: 'Sin anunciar' })
      expect(EDITION_ROWS[i]!.pupils).toMatch(/^Previstos: /)
    }
  })

  it('el snippet y las respuestas dicen el monto que se pagó, con su año', () => {
    expect(LAST_AMOUNT).toBe('$\u00A02.500')
    expect(SCHOOL_BONUS_PAGE.description).toContain('En 2026 fueron $ 2.500')
    expect(faq('monto-2027')).toContain('No está anunciado')
    expect(faq('cuando-se-paga')).toContain('todavía no anunció')
  })

  it('las fechas de marzo son las tres de activos del calendario del BPS', () => {
    expect(MARCH_ROWS.map(row => row.when)).toEqual([
      '2 de marzo',
      'Del 3 al 18 de marzo',
      'Del 2 al 18 de marzo',
    ])
    expect(faq('cuando-se-paga')).toContain('desde el 2')
  })

  it('el quintil 5 espera a 2028 y la privada queda afuera', () => {
    const row = (text: string) => CASE_ROWS.find(r => r.situation.includes(text))!.answer
    expect(row('quintil 5')).toContain('2028')
    expect(row('privado')).toMatch(/^No/)
  })
})
