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

/** Long-term rent estimated from asking rents of comparable homes. Monthly, without common expenses. */
export interface AnnualRentEstimate {
  rentUsd: number;
  q25Usd: number;
  q75Usd: number;
  /** Distinct rental adverts (one per rental property) in the cohort. */
  n: number;
  scope: YieldScope;
  /** True when the cohort's rent per m² placed the estimate inside its own quartiles. */
  sizeAdjusted: boolean;
  /** The zone has a summer market: year-round adverts there are often March-to-December contracts. */
  summerMarket: boolean;
  /** 12 × rentUsd / priceUsd, in percent. Gross: no costs, no vacancy, no taxes. */
  grossPct: number;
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
  version: 1;
  priceUsd: number;
  usdUyu: number;
  annual: AnnualRentEstimate | null;
  season: SeasonRentEstimate | null;
  /** Asking price against same-cohort sale adverts: above p90 / below p10. Rents of typical homes misjudge both. */
  pricePosition: "premium" | "below" | null;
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
  coverage: { withAnnual: number; withSeason: number };
}
