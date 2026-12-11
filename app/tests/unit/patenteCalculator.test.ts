import { describe, expect, it } from 'vitest'
import { estimatePatenteUyu, PATENTE_2026 } from '../../utils/carAdvisorFigures'
import {
  calculatePatente,
  parsePatenteAmount,
  PATENTE_2027,
  PATENTE_CALCULATOR_FAQ,
  PATENTE_CHOICES,
  PATENTE_KINDS,
  PATENTE_MISS_SHORT,
  PATENTE_MISS_TEXT,
  PATENTE_MOTO_MONTEVIDEO,
  patenteAmounts,
  patenteElectricNewRate2027,
  patenteValueFromUsd,
} from '../../utils/patenteCalculator'

const usd = patenteValueFromUsd

describe('importe escrito o pegado en la calculadora', () => {
  it('reconoce miles y centésimos en formato uruguayo sin multiplicar el importe', () => {
    for (const input of ['20000', '20.000', '20.000,00', ' 20000,00 ']) {
      expect(parsePatenteAmount(input)).toBe(20_000)
    }
    expect(parsePatenteAmount('20.000,50')).toBe(20_000.5)
  })

  it('rechaza formatos ajenos, signos y separadores en posiciones inválidas', () => {
    for (const input of ['', '20,000.00', '20,000', '-20000', '$ 20000', '20..000', '20.00']) {
      expect(parsePatenteAmount(input)).toBeNull()
    }
  })

  it('conserva la patente al pegar la base sin IVA de la factura', () => {
    const amount = parsePatenteAmount('20.000,00')!
    const result = calculatePatente({
      kind: 'electrico-usado',
      exercise: 2027,
      electricRegistration: '2026',
      valueUyu: usd(amount, 2027),
      modelYear: 2025,
    }).result
    expect(result?.annualUyu).toBe(25_095.6)
  })
})

describe('la patente de un auto usado', () => {
  it('es el 4,5 % del valor ENTERO, con el dólar del texto ordenado', () => {
    const { result } = calculatePatente({
      kind: 'auto-usado',
      valueUyu: usd(15_000),
      modelYear: 2018,
    })
    // US$ 15.000 × $ 41,826 = $ 627.390; × 4,5 % = $ 28.232,55. Sin sacarle el IVA.
    expect(result).toMatchObject({
      annualUyu: 28_232.55,
      basis: 'alicuota',
      rate: 0.045,
      taxableUyu: 627_390,
      withoutIva: false,
    })
  })

  it('reparte en seis cuotas, con 10 % en fecha o 20 % al contado, que no se suman', () => {
    const amounts = patenteAmounts(30_000)
    expect(amounts).toEqual({
      annualUyu: 30_000,
      instalmentUyu: 5_000,
      instalmentOnTimeUyu: 4_500,
      yearOnTimeUyu: 27_000,
      yearUpfrontUyu: 24_000,
      // Contra las cuotas en fecha, el contado ahorra el 10 % del importe anual.
      upfrontSavingUyu: 3_000,
    })
  })

  it('nunca baja del piso de los modelos 1992 o posteriores', () => {
    const { result } = calculatePatente({
      kind: 'auto-usado',
      valueUyu: usd(1_500),
      modelYear: 2005,
    })
    expect(result).toMatchObject({ annualUyu: PATENTE_2026.floorUyu, basis: 'piso' })
  })

  it('los modelos de 1991 o anteriores pagan su banda, valgan lo que valgan', () => {
    const annual = (modelYear: number) =>
      calculatePatente({ kind: 'auto-usado', valueUyu: usd(40_000), modelYear }).result
    expect(annual(1975)).toMatchObject({ annualUyu: 0, basis: 'banda' })
    expect(annual(1980)).toMatchObject({ annualUyu: 2_923.37, basis: 'banda' })
    expect(annual(1985)).toMatchObject({ annualUyu: 4_385.05, basis: 'banda' })
    expect(annual(1991)).toMatchObject({ annualUyu: 8_770.1, basis: 'banda' })
    expect(annual(1992)).toMatchObject({ basis: 'alicuota' })
  })

  it('sin valor no inventa un número', () => {
    expect(calculatePatente({ kind: 'auto-usado', valueUyu: 0, modelYear: 2018 })).toEqual({
      result: null,
      miss: 'sin-valor',
    })
  })
})

describe('el «sin IVA» es sólo para los 0 km y los eléctricos', () => {
  it('un 0 km paga 5 % del valor sin IVA', () => {
    const { result } = calculatePatente({ kind: 'auto-0km', valueUyu: 1_220_000, modelYear: 2026 })
    expect(result).toMatchObject({ annualUyu: 50_000, taxableUyu: 1_000_000, withoutIva: true })
  })

  it('un eléctrico usado paga 2,25 % sin IVA', () => {
    const { result } = calculatePatente({
      kind: 'electrico-usado',
      valueUyu: 1_220_000,
      modelYear: 2023,
    })
    expect(result).toMatchObject({ annualUyu: 22_500, rate: 0.0225, withoutIva: true })
  })

  it('dice la misma cifra que el asesor de compra, que usa la otra función', () => {
    // Dos funciones con la misma fórmula se separan solas: este cotejo es el que lo impide.
    for (const priceUsd of [900, 4_000, 12_500, 38_000]) {
      for (const year of [1970, 1988, 1999, 2019]) {
        expect(
          calculatePatente({ kind: 'auto-usado', valueUyu: usd(priceUsd), modelYear: year }).result!
            .annualUyu
        ).toBe(estimatePatenteUyu(priceUsd, 'nafta', year))
        expect(
          calculatePatente({ kind: 'electrico-usado', valueUyu: usd(priceUsd), modelYear: year })
            .result!.annualUyu
        ).toBe(estimatePatenteUyu(priceUsd, 'electrico', year))
      }
    }
  })
})

describe('la patente 2027', () => {
  it('no cambia nada para un vehículo a combustión', () => {
    const input = { kind: 'auto-usado' as const, valueUyu: usd(15_000), modelYear: 2018 }
    expect(calculatePatente({ ...input, exercise: 2027 })).toEqual(calculatePatente(input))
  })

  it('pone a los eléctricos 0 km en franjas según su valor sin IVA en dólares', () => {
    expect(patenteElectricNewRate2027(18_999)).toBe(0.03)
    expect(patenteElectricNewRate2027(19_000)).toBeNull()
    expect(patenteElectricNewRate2027(19_000.5)).toBeNull()
    expect(patenteElectricNewRate2027(19_001)).toBe(0.04)
    expect(patenteElectricNewRate2027(25_000)).toBe(0.04)
    expect(patenteElectricNewRate2027(25_000.5)).toBeNull()
    expect(patenteElectricNewRate2027(25_001)).toBe(0.05)
  })

  it('la franja se decide con el valor SIN IVA, no con el precio de lista', () => {
    // US$ 22.000 de lista son US$ 18.033 sin IVA: franja baja. US$ 24.000 son 19.672: la del medio.
    const rate = (listUsd: number) =>
      calculatePatente({
        kind: 'electrico-0km',
        exercise: 2027,
        valueUyu: usd(listUsd),
        modelYear: 2027,
      }).result!.rate
    expect(rate(22_000)).toBe(0.03)
    expect(rate(24_000)).toBe(0.04)
    expect(rate(40_000)).toBe(0.05)
  })

  it('un eléctrico 0 km de 2026 sigue con su alícuota única', () => {
    expect(
      calculatePatente({ kind: 'electrico-0km', valueUyu: usd(40_000), modelYear: 2026 }).result!
        .rate
    ).toBe(PATENTE_2026.electricNewRate)
  })

  it('no estima en una franja oficial sin aclarar', () => {
    expect(
      calculatePatente({
        kind: 'electrico-0km',
        exercise: 2027,
        valueUyu: usd(19_000 * 1.22, 2027),
        modelYear: 2027,
      })
    ).toEqual({ result: null, miss: 'electrico-franja-no-confirmada' })
  })

  it('cita el Texto Ordenado oficial y usa su dólar y bonificaciones', () => {
    expect(PATENTE_2027.publishedOn).toBe('2026-12-09')
    expect(PATENTE_2027.sourceUrl).toMatch(/nota-circular-20626$/)
    expect(usd(1, 2027)).toBe(41.826)
    expect(patenteAmounts(30_000, 2027)).toMatchObject({
      instalmentOnTimeUyu: 4_500,
      yearOnTimeUyu: 27_000,
      yearUpfrontUyu: 24_000,
    })
  })

  const usedEv = {
    kind: 'electrico-usado',
    exercise: 2027,
    valueUyu: usd(20_000, 2027),
    modelYear: 2024,
  } as const

  it('un eléctrico empadronado en 2026 paga 3% de su valor original 0 km ya sin IVA', () => {
    expect(calculatePatente({ ...usedEv, electricRegistration: '2026' }).result).toMatchObject({
      annualUyu: 25_095.6,
      taxableUyu: 836_520,
      rate: 0.03,
    })
  })

  it('un eléctrico empadronado hasta 2025 paga 2,25% de su aforo al 30/09/2025', () => {
    expect(
      calculatePatente({ ...usedEv, electricRegistration: 'hasta-2025' }).result
    ).toMatchObject({
      annualUyu: 18_821.7,
      taxableUyu: 836_520,
      rate: 0.0225,
    })
  })

  it('no confunde el año del modelo ni un precio cualquiera con los datos fiscales', () => {
    expect(calculatePatente({ ...usedEv, modelYear: 2026 })).toEqual({
      result: null,
      miss: 'electrico-sin-empadronamiento',
    })
    expect(calculatePatente({ ...usedEv, electricRegistration: '2026', valueUyu: 0 })).toEqual({
      result: null,
      miss: 'sin-valor',
    })
  })

  it('las motos usadas mantienen el importe de 2026, no recalculan sobre los avisos', () => {
    expect(
      calculatePatente({
        kind: 'moto-usada',
        exercise: 2027,
        modelYear: 2025,
        valueUyu: 400_000,
        displacement: 650,
      })
    ).toEqual({ result: null, miss: 'moto-importe-2026' })
  })
})

describe('las motos', () => {
  const moto = (
    displacement: number | null,
    modelYear: number | null,
    kind = 'moto-usada' as const
  ) => calculatePatente({ kind, valueUyu: usd(9_000), modelYear, displacement })

  it('hasta 499 cc no tienen fórmula: no se inventa un porcentaje', () => {
    expect(moto(150, 2025)).toEqual({ result: null, miss: 'moto-menor' })
    expect(moto(499, 2025)).toEqual({ result: null, miss: 'moto-menor' })
  })

  it('una usada de 500 cc o más sólo tributa por alícuota si es de los dos últimos años', () => {
    expect(moto(650, 2023)).toEqual({ result: null, miss: 'moto-arrastre' })
    expect(moto(650, null)).toEqual({ result: null, miss: 'moto-arrastre' })
    expect(moto(650, 2024).result).toMatchObject({ rate: 0.045, withoutIva: false })
    expect(moto(500, 2025).result).toMatchObject({ rate: 0.045 })
  })

  it('una 0 km desde 500 cc paga 5 % sin IVA', () => {
    const { result } = calculatePatente({
      kind: 'moto-0km',
      valueUyu: 1_220_000,
      modelYear: 2026,
      displacement: 800,
    })
    expect(result).toMatchObject({ annualUyu: 50_000, withoutIva: true })
  })

  it('sin cilindrada dice que falta, y el piso de los autos no se le aplica', () => {
    expect(moto(null, 2025)).toEqual({ result: null, miss: 'moto-sin-cilindrada' })
    const cheap = calculatePatente({
      kind: 'moto-usada',
      valueUyu: usd(2_000),
      modelYear: 2025,
      displacement: 500,
    }).result!
    expect(cheap.basis).toBe('alicuota')
    expect(cheap.annualUyu).toBeLessThan(PATENTE_2026.floorUyu)
  })

  it('la tabla de Montevideo lleva su año y su fuente, y no pasa de los 500 cc', () => {
    expect(PATENTE_MOTO_MONTEVIDEO.year).toBe(2024)
    expect(PATENTE_MOTO_MONTEVIDEO.sourceUrl).toMatch(/normativa\.montevideo\.gub\.uy/)
    expect(PATENTE_MOTO_MONTEVIDEO.rows.at(-1)!.cc).toBe('251 a 500 cc')
  })
})

describe('los registros de la página', () => {
  it('cada opción del selector es de un tipo que existe, sin ids repetidos', () => {
    const kinds = new Set(PATENTE_KINDS.map(rule => rule.kind))
    expect(new Set(PATENTE_CHOICES.map(choice => choice.id)).size).toBe(PATENTE_CHOICES.length)
    for (const choice of PATENTE_CHOICES) expect(kinds.has(choice.kind), choice.id).toBe(true)
    for (const kind of kinds)
      expect(
        PATENTE_CHOICES.some(choice => choice.kind === kind),
        kind
      ).toBe(true)
  })

  it('cada motivo de «sin número» tiene su texto largo y su renglón corto', () => {
    expect(Object.keys(PATENTE_MISS_SHORT).sort()).toEqual(Object.keys(PATENTE_MISS_TEXT).sort())
  })

  it('aclara que el mínimo de 2026 por marca y modelo no entra en la estimación 0 km', () => {
    const faq = PATENTE_CALCULATOR_FAQ.find(item => item.id === 'patente-minimo-0km')!
    expect(faq.answer).toMatch(/No incluye el mínimo por marca y modelo/)
    expect(faq.answer).toMatch(/motos 0 km de más de 500 cc/)
    expect(faq.answer).toMatch(/SUCIVE/)
  })

  it('las preguntas dicen las cifras de la norma y no las de una cuenta rápida', () => {
    expect(new Set(PATENTE_CALCULATOR_FAQ.map(item => item.id)).size).toBe(
      PATENTE_CALCULATOR_FAQ.length
    )
    const formula = PATENTE_CALCULATOR_FAQ.find(item => item.id === 'patente-formula')!.answer
    expect(formula).toMatch(/4,5 % del valor de mercado/)
    expect(formula).toMatch(/\$ 41,826/)
    expect(formula).toMatch(/\$ 8\.770,10/)
    // El error que este sitio no repite: el «sin IVA» en un usado a combustión.
    expect(formula).not.toMatch(/4,5 %[^.]*sin IVA/)
  })
})
