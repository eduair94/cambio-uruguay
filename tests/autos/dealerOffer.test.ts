import { describe, expect, it } from "vitest";
import { createDealerOffer, dealerFitOf, saysNegotiable, DEALER_OFFER_POLICY, type DealerOfferContext } from "../../classes/autos/dealerOffer";
import type { CarPhotoVerdict } from "../../classes/autos/llm/vision";
import type { CarListing } from "../../classes/autos/types";
import { dealerCar, dealerContext, NOW } from "./dealerOfferFixtures";

const photos = (damages: CarPhotoVerdict["damages"], extra: Partial<CarPhotoVerdict> = {}): CarPhotoVerdict => ({
  schema: 3, readAt: NOW, model: "haiku", matchesAdvert: true, damage: damages?.length ? "leve" : "ninguno",
  catalogPhotos: false, note: "", photos: 6, damages, ...extra,
});

describe("saysNegotiable", () => {
  it("reads what the seller writes, and not what he denies", () => {
    expect(saysNegotiable("Precio negociable, escucho ofertas")).toBe(true);
    expect(saysNegotiable("Acepto ofertas razonables")).toBe(true);
    expect(saysNegotiable("Precio firme, no negociable")).toBe(false);
    expect(saysNegotiable("NO ACEPTO OFERTAS")).toBe(false);
    expect(saysNegotiable("Impecable, único dueño")).toBe(false);
  });
});

describe("dealerFitOf", () => {
  it("cuts at the declared thresholds", () => {
    expect(dealerFitOf(-0.02)).toBe("debajo");
    expect(dealerFitOf(0)).toBe("debajo");
    expect(dealerFitOf(DEALER_OFFER_POLICY.fit.cerca)).toBe("cerca");
    expect(dealerFitOf(0.2)).toBe("negociable");
    expect(dealerFitOf(0.3)).toBe("lejos");
  });
});

describe("createDealerOffer", () => {
  const offerOf = createDealerOffer(dealerContext);

  it("does the declared arithmetic, line by line", () => {
    const offer = offerOf(dealerCar())!;
    // Version cohort (8 adverts), 90.000 km against its 80.000 median: 0.98^1.
    expect(offer.value).toEqual({ usd: 12_250, basis: "version", n: 8, kmFactor: 0.98 });
    expect(offer.dealerPremium).toEqual({ share: 0.12, basis: "model", cohorts: 6 });
    expect(offer.listUsd).toBe(13_720);
    expect(offer.negotiationCut).toBe(0.05);
    expect(offer.resaleUsd).toBe(13_034);
    expect(offer.holding).toEqual({ days: 30, measured: true, monthlyRate: 0.01, usd: 130 });
    expect(offer.preparation).toEqual({ usd: 300, baseUsd: 250, partsIndex: 1.2 });
    expect(offer.damage.level).toBe("sin_revisar");
    // resale × (1 − margin) − 130 − 300
    expect(offer.low).toBe(10_600);
    expect(offer.high).toBe(11_600);
    expect(offer.mid).toBe(11_100);
    expect(offer.gap).toBeCloseTo(12_000 / 11_100 - 1, 3);
    expect(offer.fit).toBe("cerca");
    expect(offer.low).toBeLessThan(offer.mid);
    expect(offer.mid).toBeLessThan(offer.high);
  });

  it("falls back to the year and to the site's premium when the model has neither", () => {
    const context: DealerOfferContext = { ...dealerContext, sellerGaps: { median: 0.1, models: [] } };
    const offer = createDealerOffer(context)(dealerCar({ trim: "ltz" }))!;
    expect(offer.value.basis).toBe("year");
    expect(offer.dealerPremium).toEqual({ share: 0.1, basis: "market", cohorts: null });
  });

  it("assumes the holding days only while rotation is not measurable", () => {
    const offer = createDealerOffer({ ...dealerContext, rotation: { measurable: false, medianDays: null } })(dealerCar())!;
    expect(offer.holding.measured).toBe(false);
    expect(offer.holding.days).toBe(DEALER_OFFER_POLICY.fallbackHoldingDays);
  });

  it("prices photo damage with the measured discount of the adverts that declare it", () => {
    const clean = offerOf(dealerCar({ photoCheck: photos([]) }))!;
    expect(clean.damage).toEqual({ level: "ninguno", share: 0, adverts: 0, usd: 0 });
    const minor = offerOf(dealerCar({ photoCheck: photos([{ picture: "https://x/1.jpg", zone: "puerta", kind: "rayon", severity: "leve" }]) }))!;
    expect(minor.damage.level).toBe("leve");
    expect(minor.damage.share).toBe(0.08);
    expect(minor.mid).toBeLessThan(clean.mid);
    const severe = offerOf(dealerCar({ photoCheck: photos([{ picture: "https://x/1.jpg", zone: "lateral", kind: "golpe_estructural", severity: "grave" }]) }))!;
    expect(severe.damage.level).toBe("grave");
    expect(severe.damage.share).toBe(0.35);
    expect(severe.mid).toBeLessThan(minor.mid);
  });

  it("refuses a severe damage it cannot value, and photos that are not the car", () => {
    const context: DealerOfferContext = { ...dealerContext, riskCategories: [] };
    const severe = photos([{ picture: "https://x/1.jpg", zone: "lateral", kind: "golpe_estructural", severity: "grave" }]);
    expect(createDealerOffer(context)(dealerCar({ photoCheck: severe }))).toBeNull();
    const catalog = offerOf(dealerCar({ photoCheck: { ...severe, catalogPhotos: true } }))!;
    expect(catalog.damage.level).toBe("sin_revisar");
  });

  it("prices an advert whose currency was deduced: the ficha says so", () => {
    expect(offerOf(dealerCar({ currencyInferred: true }))).toEqual(offerOf(dealerCar()));
  });

  it("puts no number on what it cannot price", () => {
    expect(offerOf(dealerCar({ year: 2001 }))).toBeNull();
    expect(offerOf(dealerCar({ marketSlug: "otro-modelo" }))).toBeNull();
    expect(offerOf(dealerCar({ detail: { description: "Tiene deuda de SUCIVE" } as CarListing["detail"] }))).toBeNull();
  });

  it("reads whether the price is negotiable from the title and the description", () => {
    expect(offerOf(dealerCar())!.saysNegotiable).toBe(false);
    expect(offerOf(dealerCar({ title: "Onix 1.4 Lt negociable" }))!.saysNegotiable).toBe(true);
  });
});
