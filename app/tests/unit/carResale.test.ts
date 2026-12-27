import { describe, expect, it } from 'vitest'
import {
  CAR_RESALE_SOURCES,
  RETURNEE_BAN_DISCREPANCY,
  resaleBudget,
  resaleFamilyTile,
  resaleLossUsd,
  resalePicks,
  resaleTile,
  validCarResaleSnapshot,
} from '../../utils/carResale'
import type { PublicCarResaleModel } from '../../utils/carsPublic'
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

  describe('las tarjetas', () => {
    const model = (slug: string, over: Partial<PublicCarResaleModel>): PublicCarResaleModel => ({
      marketSlug: slug,
      brand: 'Marca',
      model: slug,
      adverts: 60,
      medianYear: 2020,
      medianUsd: 10_000,
      keep3: 0.9,
      early: null,
      both: false,
      ...over,
    })
    const early = (share: number, tier: 'fast' | 'normal' | 'slow') => ({
      share,
      adverts: 90,
      tier,
    })
    const data = {
      models: [
        model('logan', { keep3: 0.96, medianUsd: 9_000, early: early(0.2, 'slow') }),
        model('dzire', { keep3: 0.92, medianUsd: 13_000, early: early(0.42, 'fast'), both: true }),
        model('gol', { keep3: 0.8, medianUsd: 7_000, early: early(0.5, 'fast') }),
        model('raro', { keep3: 0.7 }),
      ],
    }
    const slugs = (goal: 'keep' | 'fast' | 'both', budget = 0) =>
      resalePicks(data, goal, budget).map(row => row.marketSlug)

    it('ordenan por lo que el lector eligió', () => {
      expect(slugs('keep')).toEqual(['logan', 'dzire', 'gol', 'raro'])
      expect(slugs('fast')).toEqual(['gol', 'dzire'])
      expect(slugs('both')).toEqual(['dzire'])
    })

    it('respetan lo que quiere gastar', () => {
      expect(slugs('keep', 9_000)).toEqual(['logan', 'gol'])
      expect(slugs('both', 9_000)).toEqual([])
    })

    it('sin la velocidad medida no inventan cuáles se venden rápido', () => {
      expect(
        resalePicks({ models: data.models.map(row => ({ ...row, early: null })) }, 'fast', 0)
      ).toEqual([])
    })

    it('un documento de antes no llama rápido a uno que no lo es', () => {
      const old = model('berlingo', { early: { share: 0.3, adverts: 90 }, both: true })
      expect(resalePicks({ models: [old] }, 'both', 0)).toEqual([])
      expect(resaleTile(old, 'keep').badge).toBeUndefined()
    })

    it('marcan lo que el modelo suma a lo elegido', () => {
      const [, dzire] = data.models
      expect(resaleTile(dzire!, 'keep').badge).toBe('Se vende rápido')
      expect(resaleTile(dzire!, 'fast').badge).toBe('Conserva el precio')
      expect(resaleTile(dzire!, 'both').badge).toBeUndefined()
      expect(resaleTile(data.models[0]!, 'keep')).toMatchObject({ keep: '96\u00A0%', tier: 'slow' })
    })

    it('una familia con pocos avisos no dice un precio', () => {
      const family = {
        id: 'evo',
        label: 'Evo',
        group: 'deportivo' as const,
        adverts: 1,
        years: { from: 2008, to: 2008 },
        price: null,
        search: null,
      }
      expect(resaleFamilyTile(family)).toMatchObject({
        price: null,
        adverts: '1 aviso',
        years: '2008',
      })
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
