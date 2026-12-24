import { describe, expect, it } from 'vitest'
import {
  ANTEL_2027_CHANGES,
  ANTEL_HOME_PLANS,
  ANTEL_HOME_PROMO,
  ANTEL_MOBILE_PLANS,
  ANTEL_MOBILE_PROMO,
  ANTEL_PLANS_FAQS,
  ANTEL_PLANS_SOURCES,
  contractMonthlyAverage,
  estimateHomeUse,
  homeOptions,
  mobileChoice,
} from '../../utils/antelPlans'

const best = (use: number, tech: 'fibra' | 'inalambrico' = 'fibra') => {
  const { plan, monthly, topUps } = homeOptions(use, tech)[0]!
  return [plan.id, monthly, topUps]
}

describe('/planes-antel-uruguay: las tablas', () => {
  it('el aumento cita el comunicado de Antel y no da por segura la velocidad de los planes con límite', () => {
    expect(ANTEL_PLANS_SOURCES.map(source => source.url).join()).toContain(
      'antel.com.uy/institucional/sala-de-prensa/comunicados'
    )
    expect(ANTEL_PLANS_FAQS.find(faq => faq.id === 'limite-1-velocidad')!.answer).toMatch(
      /según el cuadro.*comunicado de Antel/
    )
  })

  it('ordena el celular de menos a más, en precio y en gigas', () => {
    const prices = ANTEL_MOBILE_PLANS.map(plan => plan.price)
    const gigas = ANTEL_MOBILE_PLANS.map(plan => plan.gb)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
    expect(gigas).toEqual([...gigas].sort((a, b) => a - b))
  })

  it('no repite un plan y enlaza cada uno a su ficha en la tienda', () => {
    const plans = [...ANTEL_MOBILE_PLANS, ...ANTEL_HOME_PLANS]
    expect(new Set(plans.map(plan => plan.id)).size).toBe(plans.length)
    expect(new Set(plans.map(plan => plan.url)).size).toBe(plans.length)
    for (const plan of plans)
      expect(plan.url).toMatch(/^https:\/\/tienda\.antel\.com\.uy\/plan\/\d+\/[a-z0-9-]+$/)
  })

  it('el «antes» del aumento es el precio de la tabla', () => {
    const before = Object.fromEntries(ANTEL_2027_CHANGES.map(row => [row.id, row.before]))
    expect(before.movil40).toBe(ANTEL_MOBILE_PLANS[0]!.price)
    expect(before.basico).toBe(ANTEL_HOME_PLANS.find(plan => plan.id === 'basico')!.price)
  })
})

describe('/planes-antel-uruguay: qué plan de internet conviene', () => {
  it('estima el consumo por horas y calidad', () => {
    expect(estimateHomeUse(3, 'hd', 60)).toBe(330)
    expect(estimateHomeUse(1, 'uhd', 0)).toBe(210)
    expect(estimateHomeUse(null, 'sd', null)).toBe(0)
    expect(estimateHomeUse(-4, 'sd', Number.NaN)).toBe(0)
  })

  it('cuenta las recargas y el teléfono que exige el plan sin cuota', () => {
    expect(best(10)).toEqual(['universal', 236, 0])
    expect(best(90)).toEqual(['universal', 636, 4])
    expect(best(100)).toEqual(['limite1', 665, 0])
    expect(best(250)).toEqual(['limite1', 665, 0])
    expect(best(330)).toEqual(['limite1', 1065, 4])
    expect(best(400)).toEqual(['limite2', 1196, 0])
  })

  it('un plan que baja la velocidad cuenta sólo si el consumo entra', () => {
    expect(homeOptions(600, 'fibra').some(option => option.plan.id === 'basico')).toBe(false)
    expect(best(1400)).toEqual(['super', 3420, 0])
  })

  it('si nada alcanza ofrece el más grande y avisa que baja la velocidad', () => {
    const [option] = homeOptions(4000, 'fibra')
    expect(option).toMatchObject({ plan: { id: 'ultra' }, slows: true, monthly: 4342 })
  })

  it('sin fibra elige entre los inalámbricos', () => {
    expect(best(150, 'inalambrico')).toEqual(['inalambrico1', 665, 0])
    for (const option of homeOptions(300, 'inalambrico'))
      expect(option.plan.tech).toBe('inalambrico')
  })
})

describe('/planes-antel-uruguay: qué plan de celular conviene', () => {
  it('el más barato que cubre gigas y llamadas', () => {
    expect(mobileChoice(20, 'few')).toMatchObject({ prepaid: false, plan: { id: 'm40' } })
    expect(mobileChoice(20, 'antel').plan!.id).toBe('m50')
    expect(mobileChoice(20, 'others').plan!.id).toBe('m90')
    expect(mobileChoice(40.5, 'few').plan!.id).toBe('m50')
  })

  it('manda al prepago sólo a quien casi no usa datos ni llama', () => {
    expect(mobileChoice(0.5, 'few').prepaid).toBe(true)
    expect(mobileChoice(null, 'few').prepaid).toBe(true)
    expect(mobileChoice(0.5, 'antel').prepaid).toBe(false)
    expect(mobileChoice(2, 'few').prepaid).toBe(false)
  })

  it('pasado el plan más grande no inventa uno', () => {
    expect(mobileChoice(500, 'few')).toMatchObject({ plan: null, next: null })
  })
})

describe('/planes-antel-uruguay: el promedio del contrato con la promoción', () => {
  it('reparte el descuento en los 24 meses', () => {
    expect(contractMonthlyAverage(1650, ANTEL_HOME_PROMO)).toBeCloseTo(1512.5)
    expect(contractMonthlyAverage(1435, ANTEL_MOBILE_PROMO)).toBeCloseTo(1327.375)
  })
})
