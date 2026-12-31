// Rentabilidad estimada de comprar para alquilar (/venta-viviendas-uruguay).
//
// Two very different businesses share the word "alquilar":
//   * annual: a tenant pays rent every month and the common expenses (gastos comunes);
//   * seasonal: the owner rents a few weeks of summer and pays the common expenses all year.
// Their figures are never summed or averaged together. See docs/app/PROPERTY_YIELD.md.

export type HousingType = "apartamento" | "casa";

/** Season slugs of InfoCasas' temporary-rental form, exactly as the portal names them. */
export const SEASON_KEYS = [
  "pqdiciembre", "sqdiciembre", "diciembre", "reveillon",
  "pqenero", "sqenero", "enero",
  "pqfebrero", "sqfebrero", "febrero",
  "carnaval", "semanasanta",
] as const;
export type SeasonKey = (typeof SEASON_KEYS)[number];

/** One own-advert period price. Total for the period, in dollars; peso-priced seasons are not read. */
export interface SeasonalPrice {
  key: SeasonKey;
  days: number;
  usd: number;
  /** First day of the period as the advert dates it (YYYY-MM-DD). */
  begins: string;
}

/** PRIVATE: one InfoCasas temporary-rental advert. Never served by any API. */
export interface SeasonalRentalListing {
  id: string;
  source: "infocasas";
  listingId: string;
  url: string;
  sellerName: string;
  department: string;
  locality: string;
  neighborhood: string;
  propertyType: HousingType;
  bedrooms: number | null;
  bathrooms: number | null;
  /** Own built/total area when the advert gives one; seasonal apartments usually do not. */
  area: number | null;
  guests: number | null;
  seasons: SeasonalPrice[];
  lastSeen: string;
}

export type YieldScope = "barrio" | "localidad" | "departamento";

/** Long-term rent of one home, from the adverts most like it (askingModel.ts). Monthly, without common expenses. */
export interface AnnualRentEstimate {
  rentUsd: number;
  /** The range that holds the asking rent of eight known adverts out of ten. */
  lowUsd: number;
  highUsd: number;
  /** Distinct rental adverts (one per rental property) behind the estimate. */
  n: number;
  scope: YieldScope;
  /** Median error, in percent, of the known adverts whose comparables disagreed as much as these. */
  errorPct: number | null;
  /** The zone has a summer market: year-round adverts there are often March-to-December contracts. */
  summerMarket: boolean;
  /** 12 × rentUsd / priceUsd, in percent. Gross: no costs, no vacancy, no taxes. */
  grossPct: number;
  /** What is left a year over what buying costs, in percent, with the assumptions of net.ts. */
  netPct: number;
  /** What the advert itself says a tenant pays today; it never enters the estimate. */
  declaredRentUsd: number | null;
  /** The most alike, best first: rental property key and what it would ask with this home's features. */
  comparables: { key: string; usd: number }[];
}

/** What a buyer has to look at before believing the yield. */
export type RentalDealWarning =
  | "price_far_below" | "tenant_inside" | "wants_updating" | "expenses_unknown" | "expenses_high" | "summer_market" | "extra_purchase_costs"
  | "special_layout" | "optional_parking" | "seen_days_ago";

/** An advert that leaves more than its zone usually does even with a cautious rent (deals.ts). */
export interface RentalDeal {
  /** Net yield with `rentUsd`, in percent: what orders the list. */
  score: number;
  /** The rent it is judged by: the one the tenant pays, when the advert says it, else the bottom of the range. */
  rentUsd: number;
  basis: "declared" | "lowest";
  /** Median net yield of the adverts of the zone and type, and how many. */
  zonePct: number;
  zoneN: number;
  zoneScope: "barrio" | "departamento";
  /** How much less than similar homes on sale it asks, in percent. Negative: it asks more. */
  priceGapPct: number;
  warnings: RentalDealWarning[];
}

/** Summer rent estimated from the asking prices of comparable temporary-rental adverts. */
export interface SeasonRentEstimate {
  januaryUsd: number;
  q25Usd: number;
  q75Usd: number;
  n: number;
  scope: YieldScope;
  /** januaryUsd / priceUsd, in percent: the figure of the InfoCasas report ("enero ≈ 4 %"). */
  januaryPct: number;
  /** priceUsd / januaryUsd: "cuántos eneros" recover the asking price, before any cost. */
  januaries: number;
  februaryUsd: number | null;
  /** Dec 25 – Jan 6 as the portal dates it. Overlaps January: shown, never added to it. */
  reveillonUsd: number | null;
}

/** PUBLIC: attached to each row of `propertysalecatalog` by the opportunities job. */
export interface SaleRentability {
  version: 2;
  priceUsd: number;
  usdUyu: number;
  annual: AnnualRentEstimate | null;
  season: SeasonRentEstimate | null;
  /** Asking price against same-cohort sale adverts: above p90 / below p10. Rents of typical homes misjudge both. */
  pricePosition: "premium" | "below" | null;
  deal: RentalDeal | null;
}

/** PUBLIC: attached to a home sold before it is built (presale.ts). */
export interface Presale {
  version: 1;
  /** The month its advert gives, "2028-03". */
  deliveryOn: string | null;
  /** Paid on handover over the price, in percent; null when the advert does not say. */
  costPct: number | null;
  /** So far from what finished ones ask that its price is likely misread: no figures. */
  outOfScale: boolean;
  /** The advert says it is under the promoted-housing law. */
  promoted: boolean;
  /** The price with that cost, or with the usual one. */
  totalUsd: number;
  /** What a finished home like it asks today. `gapPct`: how much more (or less) `totalUsd` is. */
  finished: { usd: number; lowUsd: number; highUsd: number; n: number; scope: YieldScope; gapPct: number } | null;
  /** What it would rent for if it were finished today. `decadePct`: a year, over the next ten, wait included. */
  rent: { usd: number; lowUsd: number; highUsd: number; n: number; scope: YieldScope; summerMarket: boolean; grossPct: number; netPct: number; decadePct: number } | null;
}

interface PresaleFigures {
  /** Adverts compared with a finished home. */
  homes: number;
  /** Median, in percent: under zero they ask less than a finished one. */
  gapPct: number;
  netPct: number | null;
  /** Dollars per square metre, closing cost included. */
  m2Usd: number | null;
}
/** PUBLIC: what the homes not built yet ask against the finished ones. */
export interface PresaleSummary extends PresaleFigures {
  /** Every advert of a home not built yet, compared or not. */
  adverts: number;
  /** Median error of the price estimate, on finished homes whose price is known. */
  priceErrorPct: number | null;
  /** Flats, by neighbourhood. */
  zones: (PresaleFigures & { department: string; neighborhood: string })[];
}

export interface YieldZoneRow {
  department: string;
  locality: string;
  neighborhood: string;
  propertyType: HousingType;
  bedrooms: number;
  saleN: number;
  saleMedianUsd: number;
}

export interface AnnualZoneRow extends YieldZoneRow {
  rentN: number;
  rentMedianUsd: number;
  grossPct: number;
}

export interface SeasonZoneRow extends YieldZoneRow {
  seasonN: number;
  januaryMedianUsd: number;
  januaryPct: number;
  januaries: number;
  februaryMedianUsd: number | null;
  reveillonMedianUsd: number | null;
}

/** One line of the replication of InfoCasas' report, next to the figure that report published. */
export interface YieldValidationRow {
  id: string;
  label: string;
  /** What the report published, verbatim figure. null when it published no number for that line. */
  reportedPct: number | null;
  ourPct: number | null;
  saleN: number;
  rentN: number;
}

/** How close the estimates fall to adverts whose rent is known, hiding the advert and its copies. */
export interface YieldAccuracyRow {
  /** "uy" for the country; otherwise a department, or "resto" for the ones with few adverts. */
  place: string;
  propertyType: HousingType | null;
  n: number;
  medianErrorPct: number;
  within20Pct: number;
}
export interface YieldAccuracy {
  n: number;
  coveragePct: number;
  medianErrorPct: number;
  within20Pct: number;
  rangeHoldsPct: number | null;
  rows: YieldAccuracyRow[];
  /** The estimate against the rent that homes on sale say their tenant pays today. */
  rented: { n: number; medianErrorPct: number; /** Positive: the estimate is above. */ biasPct: number } | null;
}

export interface PropertyYieldSnapshot {
  key: "uy";
  version: 1;
  generatedAt: string;
  usdUyu: number;
  seasonalReadAt: string | null;
  inputs: { sales: number; annualRentals: number; seasonalRentals: number };
  annualZones: AnnualZoneRow[];
  seasonZones: SeasonZoneRow[];
  validation: YieldValidationRow[];
  /** Sale adverts with each estimate: coverage, not a market total. */
  coverage: { withAnnual: number; withSeason: number; deals: number };
  accuracy: YieldAccuracy | null;
  presale: PresaleSummary | null;
}
