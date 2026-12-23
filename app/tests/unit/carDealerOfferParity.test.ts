// The dealer offer is computed twice: by currency-autos for every listing (classes/autos/dealerOffer.ts)
// and by the app for a car typed into the appraiser (utils/carDealerOffer.ts), which cannot import the
// backend at runtime. The same car must get the same number on both sides, and the same policy.
import { describe, expect, it } from 'vitest'
import {
  createDealerOffer,
  dealerFitOf,
  DEALER_OFFER_POLICY,
} from '../../../classes/autos/dealerOffer'
import { dealerCar, dealerContext, dealerMarket } from '../../../tests/autos/dealerOfferFixtures'
import {
  CAR_DEALER_OFFER_POLICY,
  carDealerFitOf,
  carDealerOfferRow,
  carDealerOfferSteps,
  estimateCarDealerOffer,
  type CarDealerOfferInputs,
  carDamageText,
} from '../../utils/carDealerOffer'
import type { PublicCarMarketSnapshot, PublicCarReportSnapshot } from '../../utils/carsPublic'

const inputs: CarDealerOfferInputs = {
  market: dealerMarket as unknown as PublicCarMarketSnapshot,
  report: {
    data: {
      valuation: dealerContext.valuation,
      negotiation: dealerContext.negotiation,
      rotation: dealerContext.rotation,
      sellerGaps: dealerContext.sellerGaps,
    },
  } as unknown as PublicCarReportSnapshot,
  partsIndex: dealerContext.partsIndex.get('chevrolet-onix') ?? null,
  riskCategories: dealerContext.riskCategories,
}

const backend = createDealerOffer(dealerContext)

describe('carDamageText', () => {
  it('concuerda el artículo con la parte del auto', () => {
    const text = (zone: 'puerta' | 'capot') =>
      carDamageText({ picture: '', zone, kind: 'rayon', severity: 'leve' } as never)
    expect(text('puerta')).toMatch(/ en la puerta$/)
    expect(text('capot')).toMatch(/ en el capó$/)
  })
})

describe('dealer offer parity', () => {
  it('shares one policy', () => {
    expect(CAR_DEALER_OFFER_POLICY).toEqual(DEALER_OFFER_POLICY)
  })

  it.each([
    { label: 'the version cohort', overrides: {} },
    { label: 'the year cohort', overrides: { trim: 'ltz' } },
    { label: 'more km', overrides: { km: 160_000 } },
    { label: 'a price above the offer', overrides: { price: 15_500, priceUsd: 15_500 } },
  ])('gives the same number for $label', ({ overrides }) => {
    const car = dealerCar(overrides)
    const server = backend(car)!
    const app = estimateCarDealerOffer(
      {
        marketSlug: car.marketSlug,
        year: car.year,
        km: car.km,
        trim: car.trim,
        engine: car.engine,
        transmission: car.transmission,
        priceUsd: car.priceUsd,
        damage: 'sin_revisar',
      },
      inputs
    )!
    expect(app).toEqual(server)
  })

  it('cuts the fit at the same thresholds', () => {
    for (const gap of [-0.1, 0, 0.05, 0.1, 0.11, 0.25, 0.26, 1])
      expect(carDealerFitOf(gap)).toBe(dealerFitOf(gap))
  })

  it('reads back what the backend stores, and explains every line', () => {
    const server = backend(dealerCar())!
    expect(carDealerOfferRow(JSON.parse(JSON.stringify(server)))).toEqual(server)
    expect(carDealerOfferRow({ ...server, version: 2 })).toBeNull()
    const steps = carDealerOfferSteps(server)
    expect(steps.at(-1)?.total).toBe(true)
    expect(steps.at(-1)?.usd).toBe(server.mid)
    for (const step of steps) expect(step.label).toBeTruthy()
  })
})
