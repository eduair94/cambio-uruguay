// What a dealer would pay, for a car that is NOT in the directory: the appraiser
// (/api/cars/tasar) and the sell request (/api/cars/sell-request). Listings in the directory already
// carry `dealerOffer`, computed by currency-autos with the same formula (classes/autos/dealerOffer.ts
// ↔ utils/carDealerOffer.ts, parity in tests/unit/carDealerOfferParity.test.ts).
//
// The inputs are the snapshots the site already serves; a snapshot that does not load only makes
// the estimate rougher (no km adjustment, no measured cut), never wrong in a different way, so a
// failed read degrades to null inputs instead of failing the request.
import { estimateCarDealerOffer, type CarDealerOfferSubject } from '../../utils/carDealerOffer'
import type { PublicCarDealerOffer, PublicCarMarketSnapshot } from '../../utils/carsPublic'
import { loadCarAdvisor, loadCarReport, loadCarRisks } from './cars'

export async function carDealerOfferFor(
  market: PublicCarMarketSnapshot,
  subject: Omit<CarDealerOfferSubject, 'marketSlug' | 'damage'>
): Promise<PublicCarDealerOffer | null> {
  const [report, advisor, risks] = await Promise.all([
    loadCarReport().catch(() => null),
    loadCarAdvisor().catch(() => null),
    loadCarRisks().catch(() => null),
  ])
  const model = advisor?.data.models.find(entry => entry.marketSlug === market.slug)
  return estimateCarDealerOffer(
    // Nobody looked at the photos of a car typed into a form: the page says the offer assumes it
    // has no damage beyond normal wear.
    { ...subject, marketSlug: market.slug, damage: 'sin_revisar' },
    {
      market,
      report,
      partsIndex: model?.parts?.index ?? null,
      riskCategories: risks?.categories ?? [],
    }
  )
}
