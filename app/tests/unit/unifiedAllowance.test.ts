import { describe, expect, it } from 'vitest'
import {
  EQUIDAD_BASE,
  FRANJAS_CONTRIBUTIVAS,
  equidadPorBeneficiario,
  equidadTotalHogar,
} from '../../utils/asignacionFamiliar'
import {
  CARD_AMOUNT_ROWS,
  CARD_DEPOSIT_DAYS,
  HOME_EXAMPLES,
  SITUATION_ROWS,
  UNIFIED_ALLOWANCE_FAQS,
  UNIFIED_AMOUNTS,
} from '../../contenido/paginas/uruguayAbraza'

const { early } = UNIFIED_AMOUNTS
const example = (home: string, today: string) =>
  HOME_EXAMPLES.find(e => e.home.startsWith(home) && e.today === today)!

describe('/uruguay-abraza-asignacion-unificada', () => {
  it('la tabla del artículo 226, como salió en el Diario Oficial', () => {
    expect(UNIFIED_AMOUNTS).toEqual({
      early: { most: 10000, middle: 6600, least: 3300 },
      older: { most: 6600, middle: 4400, least: 2200 },
    })
  })

  it('los ejemplos cierran con los montos de la ley y con los que publica el BPS hoy', () => {
    const common = FRANJAS_CONTRIBUTIVAS[0]!.montoMensual
    const alone = 'Embarazada'
    expect(example(alone, 'Plan de Equidad')).toMatchObject({
      now: Math.round(EQUIDAD_BASE),
      next: early.middle,
    })
    expect(example(alone, 'Asignación común')).toMatchObject({ now: common, next: early.least })

    const two = 'Dos niños'
    expect(example(two, 'Plan de Equidad')).toMatchObject({
      now: Math.round(equidadTotalHogar(2)),
      next: early.middle * 2,
    })
    expect(example(two, 'Plan de Equidad, TUS y Bono Crianza').next).toBe(early.most * 2)
    expect(example(two, 'Asignación común')).toMatchObject({
      now: common * 2,
      next: early.least * 2,
    })
  })

  it('el hermano mayor sigue cobrando como si fueran dos en el hogar (art. 236)', () => {
    const mixed = 'Un niño chico'
    expect(example(mixed, 'Plan de Equidad').next).toBe(
      Math.round(early.middle + equidadPorBeneficiario(2))
    )
    expect(example(mixed, 'Asignación común').next).toBe(
      early.least + FRANJAS_CONTRIBUTIVAS[0]!.montoMensual
    )
  })

  it('nadie cobra menos en ningún ejemplo', () => {
    for (const e of HOME_EXAMPLES) expect(e.next, `${e.home}, ${e.today}`).toBeGreaterThan(e.now)
  })

  it('cada dígito de la cédula tiene un solo día de depósito', () => {
    const digits = CARD_DEPOSIT_DAYS.flatMap(row => row.digits.split(' y '))
    expect(digits.sort()).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])
  })

  it('la TUS va de $ 1.935 a $ 10.410', () => {
    expect(CARD_AMOUNT_ROWS[0]!.single).toBe('$\u00A01.935')
    expect(CARD_AMOUNT_ROWS[3]!.double).toBe('$\u00A010.410')
  })

  it('un embarazo múltiple no pasa solo, y un nacido hasta 2024 no hace nada', () => {
    const row = (text: string) => SITUATION_ROWS.find(r => r.situation.includes(text))!
    expect(row('múltiple').todo).toContain('no pasás solo')
    expect(row('hasta 2024').todo).toContain('Nada')
  })

  it('la respuesta del monto avisa que son valores de 2026', () => {
    expect(UNIFIED_ALLOWANCE_FAQS.find(f => f.id === 'cuanto-paga')!.answer).toContain(
      'enero de 2026'
    )
  })
})
