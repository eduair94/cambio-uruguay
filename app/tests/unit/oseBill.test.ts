import { describe, expect, it } from 'vitest'

import {
  OSE_ADJUSTMENT,
  OSE_BILL_COMPONENTS,
  OSE_DECREE,
  OSE_FAQ,
  OSE_FIXED_CHARGES,
  OSE_INCREASES,
  OSE_SOURCES,
  OSE_SUMMER_SURCHARGE,
  SANEAMIENTO_RULE,
  fixedMonthlyFloor,
  oseIncreasePct,
} from '../../utils/oseBill'
import {
  OSE_BLOCKS,
  OSE_FIXED_CHARGES as UTE_PAGE_OSE_FIXED,
  OSE_SANEAMIENTO_FIXED,
} from '../../utils/householdBills'

describe('los cargos fijos de OSE', () => {
  it('suma los dos cargos fijos cuando hay saneamiento', () => {
    // 358,61 + 150,07. El piso mensual que paga el hogar antes del primer metro cúbico.
    expect(fixedMonthlyFloor(true)).toBeCloseTo(508.68, 2)
  })

  it('cobra solo el cargo de agua cuando no hay saneamiento', () => {
    expect(fixedMonthlyFloor(false)).toBeCloseTo(358.61, 2)
  })

  it('trata el saneamiento como el caso por defecto', () => {
    expect(fixedMonthlyFloor()).toBe(fixedMonthlyFloor(true))
  })

  // La razón por la que `fixedMonthlyFloor` es una función y no una constante: si alguien actualiza
  // un cargo por el decreto del año que viene y el total quedó escrito a mano en otro lado, la
  // página publicaría una suma que no es la de sus propios sumandos.
  it('el piso es exactamente la suma de sus dos sumandos, no un número aparte', () => {
    expect(fixedMonthlyFloor(true)).toBeCloseTo(
      OSE_FIXED_CHARGES.agua.monto + OSE_FIXED_CHARGES.saneamiento.monto,
      10
    )
  })
})

describe('el ajuste de 2027', () => {
  it('se descompone exactamente en precios más crecimiento real', () => {
    const { total, precios, crecimientoReal } = OSE_ADJUSTMENT
    expect(precios + crecimientoReal).toBeCloseTo(total, 10)
  })

  it('cada cargo sube lo que dice la respuesta', () => {
    expect(OSE_INCREASES.map(oseIncreasePct)).toEqual([9.5, 9.5, 3.5, 13])
    const answer = OSE_FAQ.find(f => f.question.includes('aumentó OSE'))!.answer
    for (const pct of ['8,5 %', '9,5 %', '3,5 %', '13 %']) expect(answer).toContain(pct)
  })

  it('usa los mismos precios que los cuadros de la página de UTE', () => {
    expect(OSE_FIXED_CHARGES.agua.monto).toBe(UTE_PAGE_OSE_FIXED[0].amount)
    expect(OSE_FIXED_CHARGES.saneamiento.monto).toBe(OSE_SANEAMIENTO_FIXED)
    const perM3 = OSE_BLOCKS.filter(b => b.kind === 'perM3').map(b => b.amount)
    expect(OSE_INCREASES.slice(2).map(i => i.ahora)).toEqual(perM3.slice(0, 2))
  })

  it('el sobreprecio de verano no se presenta como vigente', () => {
    expect(OSE_SUMMER_SURCHARGE.desde).toBe('diciembre de 2027')
    const answer = OSE_FAQ.find(f => f.question.includes('sobreprecio'))!.answer
    expect(answer).toContain('Empieza en diciembre de 2027')
  })
})

describe('la regla del saneamiento', () => {
  it('es del 100 %, que es lo que hace que el agua se pague dos veces', () => {
    expect(SANEAMIENTO_RULE.porcentaje).toBe(100)
  })

  it('conserva la cita del decreto y la nota de la discrepancia con URSEA', () => {
    expect(SANEAMIENTO_RULE.citaDecreto).toContain('100%')
    expect(SANEAMIENTO_RULE.citaDecreto).toContain('cargo variable de agua')
    // La nota no es decorativa: es la única señal de que las dos fuentes describen bases distintas.
    expect(SANEAMIENTO_RULE.notaUrsea).toMatch(/URSEA/)
  })
})

describe('el contrato de fuentes', () => {
  it('cita solo dominios oficiales uruguayos', () => {
    expect(OSE_SOURCES.length).toBeGreaterThan(0)
    for (const source of OSE_SOURCES) {
      expect(source.url).toMatch(
        /^https:\/\/(www\.impo\.com\.uy|www\.gub\.uy|medios\.presidencia\.gub\.uy|www\.ose\.com\.uy)\//
      )
      expect(source.label.length).toBeGreaterThan(10)
    }
  })

  it('apunta al decreto vigente', () => {
    expect(OSE_DECREE.url).toMatch(/decretos\/12\/mamb_80\.pdf$/)
    expect(OSE_SOURCES.some(s => s.url === OSE_DECREE.url)).toBe(true)
  })
})

describe('el contenido de la página', () => {
  it('describe los cuatro componentes de la factura', () => {
    expect(OSE_BILL_COMPONENTS).toHaveLength(4)
    expect(OSE_BILL_COMPONENTS.filter(c => c.servicio === 'Agua')).toHaveLength(2)
    expect(OSE_BILL_COMPONENTS.filter(c => c.servicio === 'Saneamiento')).toHaveLength(2)
  })

  it('no promete un precio del metro cúbico que el módulo no publica', () => {
    // El módulo publica DOS importes y ninguno es un precio por m³. Si alguien agrega la tabla de
    // bloques sin resolver antes la ambigüedad del decreto, este test es el que se lo recuerda.
    const faq = OSE_FAQ.find(f => f.question.includes('metro cúbico'))
    expect(faq).toBeDefined()
    expect(faq?.answer).toMatch(/no publica la tabla/)
  })

  it('cada respuesta de la FAQ dice algo, no solo remite', () => {
    for (const entry of OSE_FAQ) {
      expect(entry.question.length).toBeGreaterThan(10)
      expect(entry.answer.length).toBeGreaterThan(80)
    }
  })
})
