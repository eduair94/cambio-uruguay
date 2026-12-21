import { describe, expect, it } from 'vitest'

import {
  LICENCIA_CALCULADORA_SOURCES,
  LICENCIA_CALCULADORA_VERIFIED_AT,
  LICENCIA_POR_MES,
  calcularDiasDeLicencia,
  calcularDineroDeLicencia,
  diasJornalero,
  mesesTrabajadosEnElAnio,
} from '../../utils/licenciaCalculadora'
import { simularSalarioVacacional } from '../../utils/salarioVacacional'

const anual = (ingreso: string, anio = 2026) =>
  calcularDiasDeLicencia({ modo: 'anual', regimen: 'mensual', ingreso, anio })

describe('mesesTrabajadosEnElAnio', () => {
  it('cuenta meses enteros y la parte de los días de un mes partido', () => {
    expect(mesesTrabajadosEnElAnio('2026-01-01', '2026-12-31')).toBe(12)
    expect(mesesTrabajadosEnElAnio('2026-07-01', '2026-12-31')).toBe(6)
    // Del 15 al 31 de julio: 17 de 31 días.
    expect(mesesTrabajadosEnElAnio('2026-07-15', '2026-07-31')).toBeCloseTo(17 / 31, 4)
  })

  it('febrero vale sus 28 o 29 días', () => {
    expect(mesesTrabajadosEnElAnio('2026-02-15', '2026-02-28')).toBe(0.5)
    expect(mesesTrabajadosEnElAnio('2028-02-15', '2028-02-29')).toBeCloseTo(15 / 29, 4)
  })

  it('devuelve 0 con fechas inválidas, invertidas o de dos años', () => {
    expect(mesesTrabajadosEnElAnio('2026-02-30', '2026-03-31')).toBe(0)
    expect(mesesTrabajadosEnElAnio('2026-06-01', '2026-05-01')).toBe(0)
    expect(mesesTrabajadosEnElAnio('2025-12-01', '2026-01-31')).toBe(0)
    expect(mesesTrabajadosEnElAnio('hoy', '2026-01-31')).toBe(0)
  })
})

describe('calcularDiasDeLicencia › año completo (Ley 12.590, arts. 1 y 2)', () => {
  it('un mensual que trabajó todo el año genera 20 días', () => {
    const r = anual('2024-03-10')
    expect(r.anioCompleto).toBe(true)
    expect(r.meses).toBe(12)
    expect(r.total).toBe(20)
  })

  it('entrar el 1 de enero ya es el año completo', () => {
    const r = anual('2026-01-01')
    expect(r.anioCompleto).toBe(true)
    expect(r.total).toBe(20)
  })

  // La antigüedad que cuenta es la que se cumple DENTRO del año civil: el MTSS ubica el primer día
  // en el año en que se cumplen los cinco (ingreso en mayo de 1993 → 1998).
  it('suma un día al cumplir 5 años, dos a los 8 y tres a los 12', () => {
    expect(anual('2022-05-01').total).toBe(20) // 4 años en 2026
    expect(anual('2021-05-01').total).toBe(21) // 5
    expect(anual('2018-05-01').total).toBe(22) // 8
    expect(anual('2017-05-01').total).toBe(22) // 9
    expect(anual('2014-05-01').total).toBe(23) // 12
  })

  it('reproduce el ejemplo del MTSS: ingreso en mayo de 1993', () => {
    expect(anual('1993-05-15', 1997).total).toBe(20)
    expect(anual('1993-05-15', 1998).total).toBe(21)
    expect(anual('1993-05-15', 2001).total).toBe(22)
  })

  it('separa los días base de los de antigüedad', () => {
    const r = anual('2018-05-01')
    expect(r.diasBase).toBe(20)
    expect(r.diasAntiguedad).toBe(2)
    expect(r.diasAntiguedadSinSumar).toBe(0)
  })
})

describe('calcularDiasDeLicencia › año incompleto (art. 4: proporcional al 31 de diciembre)', () => {
  it('ingreso el 1 de julio: 6 meses × 20/12 = 10 días', () => {
    const r = anual('2026-07-01')
    expect(r.anioCompleto).toBe(false)
    expect(r.meses).toBe(6)
    expect(r.total).toBe(10)
  })

  it('ingreso el 31 de diciembre: un día de 31 genera 0,1 días', () => {
    expect(anual('2026-12-31').total).toBe(0.1)
  })

  it('ingreso a mitad de febrero: 10,5 meses = 17,5 días (y en un año bisiesto, casi igual)', () => {
    expect(anual('2026-02-15').total).toBe(17.5)
    expect(anual('2028-02-15', 2028).total).toBe(17.5)
  })

  it('usa 20/12 por mes, el 1,66 del MTSS sin redondear', () => {
    expect(LICENCIA_POR_MES).toBeCloseTo(1.6667, 4)
  })

  it('un año anterior al ingreso no genera nada', () => {
    expect(anual('2027-03-01').total).toBe(0)
  })

  it('una fecha inválida no genera nada', () => {
    expect(anual('2026-13-01').total).toBe(0)
  })
})

describe('calcularDiasDeLicencia › jornalero (la cuenta del MTSS)', () => {
  it('reproduce el ejemplo del MTSS: 5 días por semana, todo el año = 17 días', () => {
    expect(diasJornalero(5, 12)).toBeCloseTo(17.1072, 4)
    const r = calcularDiasDeLicencia({
      modo: 'anual',
      regimen: 'jornalero',
      ingreso: '2025-02-01',
      anio: 2026,
      diasPorSemana: 5,
    })
    expect(r.total).toBe(17.1)
  })

  it('seis días por semana da unos 20,5 días; medio año, la mitad', () => {
    const base = { modo: 'anual', regimen: 'jornalero', anio: 2026, diasPorSemana: 6 } as const
    expect(calcularDiasDeLicencia({ ...base, ingreso: '2025-01-01' }).total).toBe(20.5)
    expect(calcularDiasDeLicencia({ ...base, ingreso: '2026-07-01' }).total).toBe(10.3)
  })

  it('suma la antigüedad con el año completo', () => {
    const r = calcularDiasDeLicencia({
      modo: 'anual',
      regimen: 'jornalero',
      ingreso: '2018-01-01',
      anio: 2026,
      diasPorSemana: 5,
    })
    expect(r.diasAntiguedad).toBe(2)
    expect(r.total).toBe(19.1)
  })
})

describe('calcularDiasDeLicencia › egreso (art. 9: la licencia no gozada se paga)', () => {
  it('cuenta lo generado en el año hasta el egreso más lo pendiente', () => {
    const r = calcularDiasDeLicencia({
      modo: 'egreso',
      regimen: 'mensual',
      ingreso: '2024-03-01',
      egreso: '2026-06-30',
      pendientes: 5,
    })
    expect(r.anio).toBe(2026)
    expect(r.meses).toBe(6)
    expect(r.diasBase).toBe(10)
    expect(r.diasPendientes).toBe(5)
    expect(r.total).toBe(15)
  })

  it('con 5 años o más y el año incompleto, NO suma el día por antigüedad y lo informa', () => {
    const r = calcularDiasDeLicencia({
      modo: 'egreso',
      regimen: 'mensual',
      ingreso: '2018-01-10',
      egreso: '2026-09-30',
    })
    expect(r.antiguedad).toBe(8)
    expect(r.diasAntiguedad).toBe(0)
    expect(r.diasAntiguedadSinSumar).toBe(2)
    expect(r.total).toBe(15)
  })

  it('la antigüedad es la cumplida al día del egreso, no al 31 de diciembre', () => {
    const r = calcularDiasDeLicencia({
      modo: 'egreso',
      regimen: 'mensual',
      ingreso: '2021-10-01',
      egreso: '2026-06-30',
    })
    expect(r.antiguedad).toBe(4)
    expect(r.diasAntiguedadSinSumar).toBe(0)
  })

  it('irse el 31 de diciembre es el año completo, con su antigüedad', () => {
    const r = calcularDiasDeLicencia({
      modo: 'egreso',
      regimen: 'mensual',
      ingreso: '2010-01-01',
      egreso: '2026-12-31',
    })
    expect(r.anioCompleto).toBe(true)
    expect(r.total).toBe(24)
  })

  it('egreso anterior al ingreso, o sin fecha, deja sólo lo pendiente', () => {
    const base = { modo: 'egreso', regimen: 'mensual', ingreso: '2026-05-01' } as const
    expect(calcularDiasDeLicencia({ ...base, egreso: '2026-04-01', pendientes: 3 }).total).toBe(3)
    expect(calcularDiasDeLicencia({ ...base, egreso: '' }).total).toBe(0)
    expect(calcularDiasDeLicencia({ ...base, egreso: '2026-06-30', pendientes: -4 }).total).toBe(
      3.3
    )
  })
})

describe('calcularDineroDeLicencia', () => {
  // A mano: 15 % jubilatorio (9.000), FONASA 4,5 % (2.700, sueldo > 2,5 BPC, sin hijos) y FRL
  // 0,1 % (60) → 11.760. (60.000 − 11.760) ÷ 30 = 1.608 de jornal líquido; × 21 = 33.768. El
  // sueldo no paga IRPF (el crédito por deducciones supera el impuesto), así que la suma tampoco.
  it('mensual de $ 60.000 con 21 días', () => {
    const r = calcularDineroDeLicencia({ regimen: 'mensual', sueldoNominal: 60000, dias: 21 })
    expect(r.descuentos.map(d => d.amount)).toEqual([9000, 2700, 60])
    expect(r.baseConDescuentos).toBe(48240)
    expect(r.jornalNominal).toBe(2000)
    expect(r.jornalLiquido).toBe(1608)
    expect(r.jornalesDeLicencia).toBe(42000)
    expect(r.salarioVacacional).toBe(33768)
    expect(r.tasaIrpf).toBe(0)
    expect(r.salarioVacacionalNeto).toBe(33768)
  })

  it('el mensual da EXACTAMENTE lo mismo que el simulador de /salario-vacacional-uruguay', () => {
    for (const [sueldoNominal, dias, hijos] of [
      [60000, 20, 0],
      [100000, 22, 2],
      [25000, 10, 1],
    ] as const) {
      const r = calcularDineroDeLicencia({ regimen: 'mensual', sueldoNominal, dias, hijos })
      const sim = simularSalarioVacacional({ sueldoNominal, diasDeLicencia: dias, hijos })
      expect(r.jornalLiquido).toBe(sim.jornalLiquido)
      expect(r.salarioVacacional).toBe(sim.salarioVacacional)
      expect(r.tasaIrpf).toBe(sim.tasaMarginalMaxima)
      expect(r.salarioVacacionalNeto).toBe(sim.neto)
    }
  })

  it('con un sueldo que paga IRPF, la suma lo paga a la tasa marginal máxima', () => {
    const r = calcularDineroDeLicencia({ regimen: 'mensual', sueldoNominal: 100000, dias: 20 })
    // 100.000 − (15.000 + 4.500 + 100) = 80.400; ÷ 30 = 2.680; × 20 = 53.600.
    expect(r.salarioVacacional).toBe(53600)
    expect(r.tasaIrpf).toBeGreaterThan(0)
    expect(r.irpfSalarioVacacional).toBe(Math.round(53600 * r.tasaIrpf) / 100)
    expect(r.salarioVacacionalNeto).toBe(53600 - r.irpfSalarioVacacional)
  })

  // A mano: el mes del jornalero = 2.000 × 5 × 4,32 = 43.200 (FONASA 4,5 %: pasa de 2,5 BPC). Por
  // jornal: 300 + 90 + 2 = 392 → jornal líquido 1.608; × 17,1 días = 27.496,80. Sin IRPF.
  it('jornalero de $ 2.000 por día, 5 días por semana, 17,1 días', () => {
    const r = calcularDineroDeLicencia({
      regimen: 'jornalero',
      jornalNominal: 2000,
      diasPorSemana: 5,
      dias: 17.1,
    })
    expect(r.sueldoMensualEstimado).toBe(43200)
    expect(r.descuentos.map(d => d.amount)).toEqual([300, 90, 2])
    expect(r.jornalLiquido).toBe(1608)
    expect(r.divisor).toBe(1)
    expect(r.salarioVacacional).toBe(27496.8)
    expect(r.jornalesDeLicencia).toBe(34200)
    expect(r.salarioVacacionalNeto).toBe(27496.8)
  })

  it('sin sueldo ni días, todo es cero', () => {
    const r = calcularDineroDeLicencia({ regimen: 'jornalero', dias: 0 })
    expect(r.salarioVacacional).toBe(0)
    expect(r.jornalLiquido).toBe(0)
  })
})

describe('fuentes', () => {
  it('tiene fecha de verificación y sólo fuentes oficiales', () => {
    expect(LICENCIA_CALCULADORA_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of LICENCIA_CALCULADORA_SOURCES) {
      expect(s.url).toMatch(/^https:\/\/(www\.)?(impo\.com\.uy|gub\.uy|bps\.gub\.uy)\//)
    }
  })

  it('cita el decreto que dice qué días se cuentan dentro de la licencia', () => {
    const decree = LICENCIA_CALCULADORA_SOURCES.find(s => s.url.endsWith('/decretos/497-1978'))
    expect(decree?.label).toMatch(/sábados/)
    expect(decree?.label).toMatch(/domingos/)
  })
})
