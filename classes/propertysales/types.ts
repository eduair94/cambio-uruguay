import type { AdvertFacts } from "../advertfacts/types";
import type { RentalAdvertiserFields, RentalSellerType } from "../rentals/types";
import type { Presale, SaleRentability } from "../propertyyield/types";
/** Public advert catalogue. One key means one source advert, never an inferred physical home. */
export interface PublicSaleListing extends RentalAdvertiserFields {
  sellerType: RentalSellerType;
  key: string;
  id: string;
  operation: "sale";
  source: "infocasas" | "casasweb";
  listingId: string;
  url: string;
  title: string;
  description: string;
  image: string | null;
  images: string[];
  sellerName: string;
  department: string;
  locality: string;
  neighborhood: string;
  propertyType: "apartamento" | "casa";
  bedrooms: number | null;
  bathrooms: number | null;
  parkingSpaces: number | null;
  price: { amount: number; currency: "USD" | "UYU" };
  /** Published in pesos, read as dollars (currency.ts). Its price is no evidence about other homes. */
  currencyInferred?: true;
  expenses: { amount: number; currency: "USD" | "UYU" } | null;
  areas: { built: number | null; total: number | null; land: number | null; terrace: number | null; reported: number | null };
  amenities: string[];
  furnished: true | null;
  geo: { lat: number; lng: number; precision: "approximate" } | null;
  conditions: ("occupied" | "needs_renovation" | "project" | "extra_purchase_costs" | "special_layout" | "optional_parking")[];
  lastSeen: string;
  publishedAt: string | null;
  firstSeen: string | null;
  /** Estimated rent and gross yield from comparable asking rents (propertyyield/estimate.ts). Absent before the first estimate. */
  rentability?: SaleRentability | null;
  /** Only a home sold before it is built (propertyyield/presale.ts). */
  presale?: Presale | null;
  /** What the advert's own text says: how it is paid and what it promises (classes/advertfacts). */
  advert?: AdvertFacts | null;
}

export interface PublicSaleCatalogMeta {
  key: "uy-sales";
  version: 1;
  generatedAt: string;
  lastSourceReadAt: string | null;
  usdUyu: number;
  total: number;
  freshDays: 21;
  sourceCoverage: "partial";
  /** Peso prices read in dollars, and the ones not published because they mean nothing. */
  currencies: { inferred: number; withheld: number };
  sources: { key: "infocasas" | "casasweb"; listings: number; lastSeen: string; complete: false }[];
  inputCount: number;
  excludedCount: number;
}
