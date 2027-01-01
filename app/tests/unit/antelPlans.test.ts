import { describe, expect, it } from 'vitest'
import {
  ANTEL_2027_CHANGES,
  ANTEL_DISNEY_ADDON,
  ANTEL_HOME_PLANS,
  ANTEL_HOME_PROMO,
  ANTEL_LANDLINE_FEE,
  ANTEL_MOBILE_PLANS,
  ANTEL_MOBILE_PROMO,
  ANTEL_PLANS_FAQS,
  ANTEL_PLANS_PAGE,
  ANTEL_PLANS_SOURCES,
  ANTEL_PLANS_VERIFIED_AT,
  ANTEL_PREPAID_TOPUP,
  ANTEL_PRICES_UNTIL,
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
  it('los precios son los del tarifario y la tienda de 2027, leídos ese año', () => {
    expect(ANTEL_PLANS_VERIFIED_AT >= '2027-01-01').toBe(true)
    expect(ANTEL_PRICES_UNTIL).toBe('2027-12-31')
    expect(ANTEL_PLANS_SOURCES.map(source => source.url).join()).toContain(
      'precios-generales-datos-2027-v2.pdf'
    )
    const price = (id: string) =>
      [...ANTEL_MOBILE_PLANS, ...ANTEL_HOME_PLANS].find(plan => plan.id === id)?.price
    expect([price('m40'), price('limite1'), price('basico'), price('ultra')]).toEqual([
      667, 698, 1729, 4559,
    ])
    // Antel stopped selling these two on that day: their pages lead to the home of the store.
    expect([price('m180'), price('estandar')]).toEqual([undefined, undefined])
  })

  it('el resumen y las preguntas dicen los mismos precios que la tabla', () => {
    const [cheapest] = ANTEL_MOBILE_PLANS
    const limit1 = ANTEL_HOME_PLANS.find(plan => plan.id === 'limite1')!
    expect(ANTEL_PLANS_PAGE.description).toContain(`$ ${cheapest!.price} por ${cheapest!.gb} GB`)
    expect(ANTEL_PLANS_PAGE.description).toContain(`$ ${limit1.price} por ${limit1.gb} GB`)
    const answer = (id: string) => ANTEL_PLANS_FAQS.find(faq => faq.id === id)!.answer
    expect(answer('mas-barato')).toContain(`$\u00A0${cheapest!.price} `)
    expect(answer('mas-barato')).toContain(`$\u00A0${ANTEL_PREPAID_TOPUP} `)
    expect(answer('whatsapp')).toContain(`$\u00A0${ANTEL_PREPAID_TOPUP} `)
    expect(answer('internet-gratis')).toContain(`$\u00A0${ANTEL_LANDLINE_FEE}.`)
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

  it('el «después» del aumento es el precio de la tabla', () => {
    const after = Object.fromEntries(ANTEL_2027_CHANGES.map(row => [row.id, row.after]))
    for (const plan of [...ANTEL_MOBILE_PLANS, ...ANTEL_HOME_PLANS])
      if (plan.id in after) expect(after[plan.id], plan.id).toBe(plan.price)
    expect(after.telefono).toBe(ANTEL_LANDLINE_FEE)
    expect(after.disney).toBe(ANTEL_DISNEY_ADDON.premium)
    expect(after.prepago).toBe(ANTEL_PREPAID_TOPUP)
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
    expect(best(10)).toEqual(['universal', 248, 0])
    expect(best(90)).toEqual(['universal', 648, 4])
    expect(best(100)).toEqual(['limite1', 698, 0])
    expect(best(250)).toEqual(['limite1', 698, 0])
    expect(best(330)).toEqual(['limite1', 1098, 4])
    expect(best(400)).toEqual(['limite2', 1256, 0])
  })

  it('un plan que baja la velocidad cuenta sólo si el consumo entra', () => {
    expect(homeOptions(600, 'fibra').some(option => option.plan.id === 'basico')).toBe(false)
    expect(best(1400)).toEqual(['super', 3591, 0])
  })

  it('si nada alcanza ofrece el más grande y avisa que baja la velocidad', () => {
    const [option] = homeOptions(4000, 'fibra')
    expect(option).toMatchObject({ plan: { id: 'ultra' }, slows: true, monthly: 4559 })
  })

  it('sin fibra elige entre los inalámbricos', () => {
    expect(best(150, 'inalambrico')).toEqual(['inalambrico1', 698, 0])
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
    expect(contractMonthlyAverage(1729, ANTEL_HOME_PROMO)).toBeCloseTo(1584.917)
    expect(contractMonthlyAverage(1500, ANTEL_MOBILE_PROMO)).toBeCloseTo(1387.5)
  })
})
