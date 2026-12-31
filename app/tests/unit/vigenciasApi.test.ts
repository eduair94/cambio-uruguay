import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { applyCostOverrides, baselineCosts } from '../../server/utils/costsMerge'
import { figuresCacheKey } from '../../server/utils/uyFiguresFallback'

const antes = new Date('2027-01-01T02:59:59Z')
const enero = new Date('2027-01-01T03:00:00Z')
const julio = new Date('2027-07-01T03:00:00Z')
const anterior = {
  figures: { boletoStm: 52, salarioMinimo: 25383, rentMono: 20000 },
  updated: ['boletoStm', 'salarioMinimo', 'rentMono'],
  asOf: antes.toISOString(),
  sources: [],
}

afterEach(() => {
  vi.useRealTimers()
})

it('el mismo proceso cambia de salario y de boleto aunque el job todavía traiga los anteriores', () => {
  vi.useFakeTimers()
  vi.setSystemTime(antes)
  expect(applyCostOverrides(anterior).model.transportPerAdult).toBe(2300)
  expect(baselineCosts().salary.minimoNacional).toBe(25383)
  vi.setSystemTime(enero)
  const out = applyCostOverrides(anterior)
  expect(out.salary.minimoNacional).toBe(26300)
  expect(out.model.transportPerAdult).toBe(2400)
  expect(out.model.rentMontevideo.monoambiente).toBe(20000)
  expect(out.asOf).toBe(anterior.asOf)
  expect(baselineCosts().salary.minimoNacional).toBe(26300)
  vi.setSystemTime(julio)
  expect(applyCostOverrides(anterior).salary.minimoNacional).toBe(27150)
  expect(baselineCosts().salary.minimoNacional).toBe(27150)
  expect(anterior.figures.salarioMinimo).toBe(25383)
})

it('un relevamiento más alto no baja y los demás campos quedan como estaban', () => {
  vi.useFakeTimers()
  vi.setSystemTime(enero)
  const out = applyCostOverrides({ ...anterior, figures: { boletoStm: 60, salarioMinimo: 28000 } })
  expect(out.salary.minimoNacional).toBe(28000)
  expect(out.model.transportPerAdult).toBe(2600)
})

it('no adelanta los escalones ya anunciados si el relevamiento trae el dato futuro', () => {
  const futuro = { ...anterior, figures: { boletoStm: 54.5, salarioMinimo: 27150 } }
  expect(applyCostOverrides(futuro, antes).salary.minimoNacional).toBe(25383)
  expect(applyCostOverrides(futuro, antes).model.transportPerAdult).toBe(2300)
  expect(applyCostOverrides(futuro, enero).salary.minimoNacional).toBe(26300)
})

it('sin datos del job usa la vigencia pedida, incluyendo los 44 viajes mensuales', () => {
  expect(applyCostOverrides(null, julio).salary.minimoNacional).toBe(27150)
  expect(applyCostOverrides(null, enero).model.transportPerAdult).toBe(2400)
})

it('no reutiliza una entrada anterior al cambio de vigencia en las tres rutas', () => {
  expect(figuresCacheKey(enero)).not.toBe(figuresCacheKey(antes))
  expect(figuresCacheKey(julio)).not.toBe(figuresCacheKey(enero))
  expect(figuresCacheKey(new Date('2027-03-12'))).toBe(figuresCacheKey(enero))
  for (const file of ['uy-figures', 'cost-of-living', 'transporte/comparador']) {
    const src = readFileSync(join(__dirname, '../../server/api', file + '.get.ts'), 'utf8')
    expect(src.slice(src.indexOf('getKey:'))).toContain('figuresCacheKey()')
  }
})
