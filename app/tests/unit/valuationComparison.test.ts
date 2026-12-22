import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PATENTE_2026 } from '../../utils/carAdvisorFigures'
import { CAR_VALUATION_MEASURED_ERROR } from '../../utils/carsValuation'
import { calculatePatente, patenteValueFromUsd } from '../../utils/patenteCalculator'
import {
  VALUATION_BACKTEST,
  VALUATION_COMPARISON_CARS,
  VALUATION_COMPARISON_DATE,
  VALUATION_COMPARISON_FAQ,
  VALUATION_COMPARISON_MOTOS,
  VALUATION_COMPARISON_PATH,
  VALUATION_COST_LINES,
  VALUATION_COST_TOTALS,
  VALUATION_DIFFERENCES,
  VALUATION_IMPROVEMENTS,
  VALUATION_MOTO_CHANGE,
  VALUATION_PATENTE_CASES,
  VALUATION_PATENTE_PROOF,
  VALUATION_PENDING,
  VALUATION_REFERENCE,
  valuationAforoGap,
  valuationCarQuery,
  valuationCentreGap,
  valuationComparisonSummary,
  valuationMotoGap,
  valuationMotoQuery,
  valuationOursPatenteUpfront,
} from '../../utils/valuationComparison'

const PAGE = readFileSync(
  join(__dirname, '..', '..', 'pages', 'comparativa-tasadores-de-autos-uruguay.vue'),
  'utf8'
)

describe('los doce autos', () => {
  it('cada fila es un rango de verdad y enlaza a la página de donde salió', () => {
    expect(VALUATION_COMPARISON_CARS).toHaveLength(12)
    for (const row of VALUATION_COMPARISON_CARS) {
      const label = `${row.name} ${row.year}`
      expect(row.reference.low, label).toBeLessThan(row.reference.high)
      expect(row.ours.low, label).toBeLessThanOrEqual(row.ours.mid)
      expect(row.ours.mid, label).toBeLessThanOrEqual(row.ours.high)
      expect(row.ours.adverts, label).toBeGreaterThanOrEqual(5)
      expect(row.ours.modelAdverts, label).toBeGreaterThanOrEqual(row.ours.adverts)
      expect(row.reference.url).toBe(`${VALUATION_REFERENCE.url}precio/${row.slug}-${row.year}`)
      // La consulta nuestra es la que el tasador acepta: modelo, año y los MISMOS km.
      expect(valuationCarQuery(row)).toEqual({
        modelo: row.slug,
        anio: String(row.year),
        km: String(row.km),
      })
    }
    const ids = VALUATION_COMPARISON_CARS.map(row => `${row.slug}-${row.year}`)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('van del que menos se diferencia al que más', () => {
    const gaps = VALUATION_COMPARISON_CARS.map(row => Math.abs(valuationCentreGap(row)))
    expect([...gaps].sort((a, b) => a - b)).toEqual(gaps)
  })

  it('el resumen sale de las filas, no de un texto', () => {
    const summary = valuationComparisonSummary()
    expect(summary.cars).toBe(12)
    expect(summary.within2).toBe(7)
    expect(summary.within5).toBe(9)
    expect(summary.medianGap).toBeCloseTo(0.014, 3)
    expect(summary.widest.name).toBe('Toyota Hilux 2019')
    expect(summary.widest.gap).toBeCloseTo(0.142, 3)
    expect(summary.patenteGap).toBeCloseTo(0.21, 2)
    // Con una fila sola no hay mediana que inventar.
    const one = valuationComparisonSummary([VALUATION_COMPARISON_CARS[0]!])
    expect(one.medianGap).toBe(Math.abs(valuationCentreGap(VALUATION_COMPARISON_CARS[0]!)))
  })

  it('la patente de cada fila es la que da la calculadora para ese precio', () => {
    for (const row of VALUATION_COMPARISON_CARS) {
      const outcome = calculatePatente({
        kind: 'auto-usado',
        valueUyu: patenteValueFromUsd(row.ours.mid),
        modelYear: row.year,
      }).result!
      expect(Math.abs(outcome.annualUyu - row.ours.patenteUyu), row.name).toBeLessThanOrEqual(1)
      expect(valuationOursPatenteUpfront(row)).toBe(
        Math.round(row.ours.patenteUyu * (1 - PATENTE_2026.payYearBonus))
      )
      // Lo que sale del bolsillo nunca supera al total con la pérdida de valor.
      expect(row.ours.monthlyCashUyu, row.name).toBeLessThan(row.ours.monthlyUyu)
    }
  })
})

describe('la prueba del IVA', () => {
  const proof = VALUATION_PATENTE_PROOF

  it('el mismo auto: 5 % sin IVA cuando era 0 km, 4,5 % del valor entero ya usado', () => {
    const asNew = (proof.asNew.taxableUyu / (1 + PATENTE_2026.ivaRate)) * PATENTE_2026.newRate
    expect(Math.round(asNew)).toBe(proof.asNew.patenteUyu)
    const asUsed = proof.asUsed.taxableUyu * PATENTE_2026.usedRate
    expect(Math.round(asUsed)).toBe(proof.asUsed.patenteUyu)
    expect(Math.round(asUsed * (1 - PATENTE_2026.payYearBonus))).toBe(proof.asUsed.upfrontUyu)
    // Con el IVA afuera el usado habría pagado otra cosa: la diferencia es de miles de pesos.
    const withoutVat = asUsed / (1 + PATENTE_2026.ivaRate)
    expect(proof.asUsed.patenteUyu - withoutVat).toBeGreaterThan(4_000)
    expect(Math.round(proof.asUsed.taxableUyu / PATENTE_2026.usdUyu)).toBe(proof.taxableUsd)
  })

  it('lo que da cada calculadora para ese auto sale de su propia cuenta', () => {
    const ours = calculatePatente({
      kind: 'auto-usado',
      valueUyu: patenteValueFromUsd(proof.ours.medianUsd),
      modelYear: 2024,
    }).result!
    expect(Math.abs(ours.annualUyu - proof.ours.patenteUyu)).toBeLessThanOrEqual(1)
    // La suya se publica pagando el año en enero: el importe del año es sin el 20 %.
    expect(proof.reference.patenteUyu).toBe(
      Math.round(proof.reference.upfrontUyu / (1 - PATENTE_2026.payYearBonus))
    )
    // Las dos quedan por debajo de lo que cobró el SUCIVE, y la nuestra, menos lejos.
    expect(proof.ours.patenteUyu).toBeLessThan(proof.asUsed.patenteUyu)
    expect(proof.reference.patenteUyu).toBeLessThan(proof.ours.patenteUyu)
  })

  it('el aviso de la calculadora cita los mismos casos que la página', () => {
    const gap = valuationAforoGap()
    expect(gap.cases).toBe(2)
    expect(gap.low).toBeCloseTo(0.138, 3)
    expect(gap.high).toBeCloseTo(0.168, 3)
    // El texto de pendientes dice esos dos números redondeados: si cambian los casos, cambia.
    const pending = VALUATION_PENDING.join(' ')
    expect(pending).toContain(`${Math.round(gap.low * 100)}\u00A0%`)
    expect(pending).toContain(`${Math.round(gap.high * 100)}\u00A0%`)
    for (const item of VALUATION_PATENTE_CASES) expect(item.taxableUsd).toBeGreaterThan(10_000)
  })
})

describe('el costo de tenerlo', () => {
  it('los renglones suman el total de cada página', () => {
    const reference = VALUATION_COST_LINES.reduce((sum, line) => sum + line.referenceUyu, 0)
    const ours = VALUATION_COST_LINES.reduce((sum, line) => sum + line.oursUyu, 0)
    expect(reference).toBe(VALUATION_COST_TOTALS.referenceUyu)
    expect(ours).toBe(VALUATION_COST_TOTALS.oursUyu)
  })

  it('son los del Onix 2019 de la tabla de autos', () => {
    const onix = VALUATION_COMPARISON_CARS.find(row => row.slug === 'chevrolet-onix')!
    expect(onix.reference.monthlyUyu).toBe(VALUATION_COST_TOTALS.referenceUyu)
    expect(onix.ours.monthlyUyu).toBe(VALUATION_COST_TOTALS.oursUyu)
    expect(onix.ours.monthlyCashUyu).toBe(VALUATION_COST_TOTALS.oursCashUyu)
    const patente = VALUATION_COST_LINES.find(line => line.label === 'Patente')!
    expect(patente.oursUyu).toBe(Math.round(onix.ours.patenteUyu / 12))
  })
})

describe('las motos', () => {
  it('cada fila enlaza a su página y a la misma consulta en el tasador', () => {
    expect(VALUATION_COMPARISON_MOTOS).toHaveLength(8)
    for (const row of VALUATION_COMPARISON_MOTOS) {
      expect(row.reference.url.startsWith(`${VALUATION_REFERENCE.url}moto/`)).toBe(true)
      expect(row.ours.low, row.name).toBeLessThanOrEqual(row.ours.mid)
      expect(row.ours.mid, row.name).toBeLessThanOrEqual(row.ours.high)
      expect(row.ours.adverts, row.name).toBeGreaterThanOrEqual(5)
      expect(valuationMotoQuery(row)).toEqual({
        marca: row.brand,
        modelo: row.model,
        anio: String(row.year),
        km: String(row.km),
      })
    }
  })

  it('la fila que nos hizo cambiar el cálculo dice cuánto daba antes', () => {
    const changed = VALUATION_COMPARISON_MOTOS.filter(row => row.ours.midBefore !== null)
    expect(changed.map(row => row.name)).toEqual(['Yamaha FZ'])
    const fz = changed[0]!
    expect(fz.ours.mid).toBeLessThan(fz.ours.midBefore!)
    // Sigue siendo la mayor diferencia de la tabla: el cambio la achicó, no la escondió.
    const gaps = VALUATION_COMPARISON_MOTOS.map(row => Math.abs(valuationMotoGap(row)))
    expect(Math.max(...gaps)).toBe(Math.abs(valuationMotoGap(fz)))
    for (const step of Object.values(VALUATION_MOTO_CHANGE)) {
      if (typeof step === 'number') continue
      expect(step.after).toBeLessThanOrEqual(step.before)
    }
  })
})

describe('la prueba sobre los avisos', () => {
  it('los escalones suman el alcance y llevan el error que publica el tasador', () => {
    const { ladder, cohort } = VALUATION_BACKTEST
    const share = ladder.steps.reduce((sum, step) => sum + step.share, 0)
    expect(Math.abs(share - ladder.coverage)).toBeLessThan(0.005)
    expect(ladder.steps[0]).toMatchObject({ share: cohort.coverage, error: cohort.error })
    expect(ladder.steps.map(step => step.error)).toEqual([
      CAR_VALUATION_MEASURED_ERROR.year,
      CAR_VALUATION_MEASURED_ERROR[1],
      CAR_VALUATION_MEASURED_ERROR[2],
      CAR_VALUATION_MEASURED_ERROR[3],
    ])
    expect(ladder.coverage).toBeGreaterThan(cohort.coverage)
  })

  it('no esconde lo que el otro método hacía mejor', () => {
    // El suyo alcanzaba mucho más que el nuestro de antes; con el escalón nuevo quedan parejos
    // (los dos piden cinco avisos del modelo a tres años o menos), y la página cuenta las dos cosas.
    expect(VALUATION_BACKTEST.regression.coverage).toBeGreaterThan(
      VALUATION_BACKTEST.cohort.coverage + 0.2
    )
    expect(VALUATION_BACKTEST.ladder.coverage).toBe(VALUATION_BACKTEST.regression.coverage)
    expect(VALUATION_BACKTEST.ladder.errorWhereCohortAbstained).toBeLessThan(
      VALUATION_BACKTEST.regression.errorWhereCohortAbstains
    )
    expect(PAGE).toContain('ganaba el suyo por lejos')
    // Y no culpa a la lectura de avisos de lo que era la regla.
    const { mercadoLibre, tinyModels, of } = VALUATION_BACKTEST.unanswered
    expect(mercadoLibre.read / mercadoLibre.reported).toBeGreaterThan(0.95)
    expect(tinyModels.adverts / of).toBeLessThan(0.06)
    expect(PAGE).toContain('reimplementación nuestra')
    expect(PAGE).toContain('No es su código ni su muestra')
  })

  it('los veredictos de cada regla suman el total', () => {
    const { ours, reference } = VALUATION_BACKTEST.verdicts
    expect(Math.abs(ours.fair + ours.mild + ours.far - 1)).toBeLessThan(0.005)
    expect(Math.abs(reference.fair + reference.outside - 1)).toBeLessThan(0.005)
  })
})

describe('los textos', () => {
  it('cada lista tiene ids únicos y las dos columnas escritas', () => {
    for (const list of [VALUATION_DIFFERENCES, VALUATION_IMPROVEMENTS, VALUATION_COMPARISON_FAQ]) {
      const ids = list.map(item => item.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
    for (const item of VALUATION_DIFFERENCES) {
      expect(item.ours.length, item.id).toBeGreaterThan(40)
      expect(item.reference.length, item.id).toBeGreaterThan(40)
      expect(item.effect.length, item.id).toBeGreaterThan(40)
    }
  })

  it('no promete una tasación ni habla de ventas cerradas como si las tuviera', () => {
    const text = JSON.stringify([
      VALUATION_DIFFERENCES,
      VALUATION_IMPROVEMENTS,
      VALUATION_COMPARISON_FAQ,
      VALUATION_PENDING,
    ])
    expect(text).not.toMatch(/tasación oficial|precio de venta real|garantiz/i)
    expect(
      VALUATION_COMPARISON_FAQ.some(item => /no con ventas|precios publicados/.test(item.answer))
    ).toBe(true)
  })

  it('lo que cita de la otra herramienta es lo que publica su página de fuentes', () => {
    expect(VALUATION_REFERENCE.methodUrl).toBe('https://usadojusto.uy/fuentes')
    expect(VALUATION_REFERENCE.verdictQuote).toContain('8%')
    expect(VALUATION_REFERENCE.patenteQuote).toContain('sin IVA')
  })
})

describe('la página', () => {
  it('es una foto fechada: no le pide nada a ningún servidor', () => {
    expect(PAGE).not.toMatch(/\$fetch|useFetch|useAsyncData|useLazyFetch/)
    expect(VALUATION_COMPARISON_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(PAGE).toContain('VALUATION_COMPARISON_DATE')
  })

  it('la ruta del archivo es la que publica el módulo', () => {
    expect(VALUATION_COMPARISON_PATH).toBe('/comparativa-tasadores-de-autos-uruguay')
  })

  it('todo enlace a la otra herramienta abre aparte y no lleva seguimiento', () => {
    const external = PAGE.match(/<a\s[^>]*>/g) ?? []
    expect(external.length).toBeGreaterThan(5)
    // `PROOF_REFERENCE_LINK` es el mismo `NEW_TAB` con su href adentro.
    for (const tag of external) expect(tag, tag).toMatch(/v-bind="(NEW_TAB|PROOF_REFERENCE_LINK)"/)
    expect(PAGE).toContain('const PROOF_REFERENCE_LINK = { href:')
    expect(PAGE).toMatch(/PROOF_REFERENCE_LINK = \{[^}]*\.\.\.NEW_TAB \}/)
    expect(PAGE).not.toMatch(/utm_|[?&]ref=/)
  })
})
