import { describe, expect, it } from 'vitest'
import { SALARY_REFERENCE } from '../../utils/costOfLiving'
import { getGuide } from '../../utils/guides'
import { SMN_2026, SMN_2027, SMN_VIGENTE } from '../../utils/lowWage'
import { PERSONAL_FAQS } from '../../utils/personalFinanceFaq'
import { SMN_TABLA, SMN_TRAMOS, smnPesos } from '../../utils/salarioMinimo'
import { SMN_ESCALONES, smnEn } from '../../utils/salarioMinimoVigente'
import { MINIMUM_WAGE_STEPS } from '../../../classes/figures/bands'

/**
 * La guía lleva la cifra en el título porque «sueldo mínimo uruguay» busca un número. Un número en
 * un título envejece: si el decreto cambia en `lowWage.ts` y el título no, esto rompe.
 */
describe('salario mínimo: el título publica el último decreto', () => {
  const guide = getGuide('salario-minimo-uruguay-cuanto-es')!
  const enero27 = smnPesos(SMN_2027.enero)

  it('Decreto 333/026, arts. 1 y 2: $ 26.300 desde enero y $ 27.150 desde julio de 2027', () => {
    expect(SMN_2027.enero).toBe(26300)
    expect(SMN_2027.julio).toBe(27150)
    expect(Math.round((SMN_2027.enero / SMN_2026.julio - 1) * 1000) / 10).toBe(SMN_2027.eneroPct)
    expect(Math.round((SMN_2027.julio / SMN_2027.enero - 1) * 1000) / 10).toBe(SMN_2027.julioPct)
    expect(Math.round((SMN_2027.julio / SMN_2026.julio - 1) * 100)).toBe(SMN_2027.aumentoAnualPct)
  })

  it('título y descripción nombran el mínimo de 2027, y la descripción también el de 2026', () => {
    expect(guide.title).toContain('2027')
    expect(guide.title).toContain(enero27)
    expect(guide.description).toContain(enero27)
    expect(guide.description).toContain(smnPesos(SMN_2027.julio))
    expect(guide.description).toContain(smnPesos(SMN_2026.julio))
  })

  it('el cuerpo respalda la cifra del título y cita el decreto', () => {
    expect(guide.sections[0]!.body).toContain(enero27)
    expect(guide.sections[0]!.body).toContain(SMN_2027.decreto)
    expect(guide.sources?.map(s => s.url)).toContain(SMN_2027.url)
  })

  it('la tabla trae los cuatro tramos con jornal, hora y líquido', () => {
    expect(SMN_TABLA.rows).toHaveLength(4)
    expect(SMN_TABLA.rows[0]).toEqual([
      '1.º de julio de 2027',
      '$ 27.150',
      '$ 1.086',
      '$ 135,75',
      '$ 21.829',
    ])
    expect(SMN_TABLA.rows[1]).toEqual([
      '1.º de enero de 2027',
      '$ 26.300',
      '$ 1.052',
      '$ 131,50',
      '$ 21.145',
    ])
    expect(SMN_TRAMOS[2]!.mensual).toBe(SMN_2026.julio)
    expect(guide.sections[0]!.table?.rows).toEqual(SMN_TABLA.rows)
  })

  it('el mínimo vigente cambia solo a la medianoche de Uruguay del día que dice el decreto', () => {
    const en = (iso: string) => smnEn(new Date(iso))
    expect(en('2026-12-30T12:00:00Z').vigente.mensual).toBe(SMN_2026.julio)
    expect(en('2026-12-30T12:00:00Z').proximo?.mensual).toBe(SMN_2027.enero)
    expect(en('2027-01-01T02:59:59Z').vigente.mensual).toBe(SMN_2026.julio)
    expect(en('2027-01-01T03:00:00Z').vigente.mensual).toBe(SMN_2027.enero)
    expect(en('2027-06-30T12:00:00Z').proximo?.mensual).toBe(SMN_2027.julio)
    expect(en('2027-07-01T12:00:00Z').vigente.mensual).toBe(SMN_2027.julio)
    expect(en('2028-01-01T12:00:00Z').proximo).toBeNull()
  })

  it('los escalones son los del backend y los de los decretos', () => {
    expect(SMN_ESCALONES.map(e => ({ from: e.desde, amount: e.mensual }))).toEqual([
      ...MINIMUM_WAGE_STEPS,
    ])
    expect(SMN_ESCALONES.map(e => e.decreto)).toEqual([
      SMN_2026.decreto,
      SMN_2027.decreto,
      SMN_2027.decreto,
    ])
  })

  it('el título entra en el SERP con la marca', () => {
    expect(`${guide.title} | Cambio Uruguay`.length).toBeLessThanOrEqual(60)
    expect(guide.description.length).toBeLessThanOrEqual(155)
  })

  it('las demás páginas dicen el mismo mínimo de 2027', () => {
    const faq = PERSONAL_FAQS.find(f => f.id === 'salario-minimo-2026')!
    expect(faq.shortAnswer).toContain(enero27)
    expect(SALARY_REFERENCE.minimoNacional).toBe(SMN_VIGENTE)
  })
})
