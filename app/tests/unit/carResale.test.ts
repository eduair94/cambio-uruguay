import { describe, expect, it } from 'vitest'
import {
  CAR_RESALE_SOURCES,
  RETURNEE_BAN_DISCREPANCY,
  resaleBudget,
  resaleLossUsd,
  validCarResaleSnapshot,
} from '../../utils/carResale'
import { discrepancyProblems } from '../../utils/sourceDiscrepancy'

// The object of the page (title, links, sources…) is already checked by contentPages.test.ts.
describe('/mejores-autos-para-revender-uruguay', () => {
  it('cita sus fuentes por https', () => {
    for (const source of CAR_RESALE_SOURCES) expect(source.url).toMatch(/^https:/)
  })

  it('publica el desacuerdo entre fuentes completo', () => {
    expect(discrepancyProblems(RETURNEE_BAN_DISCREPANCY)).toEqual([])
  })

  it('pasa a dólares lo que el modelo deja de valer', () => {
    expect(resaleLossUsd({ medianUsd: 20_000, keep3: 0.85 })).toBe(3_000)
  })

  describe('hasta cuánto pagar afuera', () => {
    const input = {
      priceUsd: 40_000,
      keep3: 0.8,
      negotiationCut: 0.05,
      bringingUsd: 3_000,
      profitUsd: 0,
    }

    it('va de la venta para atrás', () => {
      const budget = resaleBudget(input)
      // 40.000 × 0,8 × 0,95
      expect(budget.saleUsd).toBe(30_400)
      // 4,5 % de lo que vale en el año 1 (37.133) y en el 2 (34.471): 1.671 + 1.551
      expect(budget.patenteUsd).toBe(3_200)
      // 2,4 % de la venta, por la regla general de DGI
      expect(budget.irpfUsd).toBe(700)
      expect(budget.maxPurchaseUsd).toBe(23_400)
    })

    it('cada dólar que querés ganar es uno menos para pagar', () => {
      expect(resaleBudget({ ...input, profitUsd: 5_000 }).maxPurchaseUsd).toBe(18_400)
    })

    it('cobra al menos el piso de la patente en un auto barato', () => {
      expect(resaleBudget({ ...input, priceUsd: 2_000 }).patenteUsd).toBe(400)
    })

    it('puede no cerrar a ningún precio', () => {
      expect(resaleBudget({ ...input, bringingUsd: 40_000 }).maxPurchaseUsd).toBeLessThan(0)
    })
  })

  it('no sirve un documento a medias', () => {
    const good = {
      version: 1,
      generatedAt: '2026-12-26T12:29:00.000Z',
      data: { models: [{}], families: [] },
    }
    expect(validCarResaleSnapshot(good)).toBe(true)
    expect(validCarResaleSnapshot({ ...good, version: 2 })).toBe(false)
    expect(validCarResaleSnapshot({ ...good, data: { models: [], families: [] } })).toBe(false)
    expect(validCarResaleSnapshot(null)).toBe(false)
  })
})
