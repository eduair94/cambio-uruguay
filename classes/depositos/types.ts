// Shapes of the warehouse directory (APP DB), written by sync_depositos.ts and read by
// app/server/api/depositos.get.ts. The app mirrors the public ones in app/utils/depositos.ts.
import type { RentalSellerType } from "../rentals/types";

export type DepositoOp = "alquiler" | "venta";
/** How the advert names itself. `baulera` (a storage room or a box in a building) is another market. */
export type DepositoKind = "deposito" | "galpon" | "industrial" | "baulera";
export type DepositoSource = "infocasas" | "casasweb" | "mercadolibre";

/** What the advert says of the place. `true` = it states it; `false` = it says it has not; `null` = silence. */
export interface DepositoFacts {
  /** Lorries or containers can get in. */
  trucks: boolean | null;
  office: boolean | null;
  bathroom: boolean | null;
  changingRoom: boolean | null;
  /** A guard, a night watchman or "vigilancia 24 h". */
  guard: boolean | null;
  /** Cameras or an alarm. */
  alarm: boolean | null;
  threePhase: boolean | null;
  dock: boolean | null;
  yard: boolean | null;
  mezzanine: boolean | null;
  /** Goods lift, forklift or bridge crane. */
  hoist: boolean | null;
  coldRoom: boolean | null;
  /** The fire brigade's permit, or the installation it asks for. */
  fire: boolean | null;
  parking: boolean | null;
  /** Inside an industrial or logistics park, or a free zone. */
  park: boolean | null;
  brandNew: boolean | null;
  toRefurbish: boolean | null;
  /** On sale with a tenant inside. */
  tenant: boolean | null;
  /** Free height in metres, the largest one the text gives. Never the one the zoning allows to build. */
  heightM: number | null;
}

/** PRIVATE: one advert as its portal publishes it, before surface, price and facts are resolved. */
export interface DepositoReading {
  /** `infocasas:194549623:alquiler`: one advert can be let and sold at two prices. */
  id: string;
  source: DepositoSource;
  op: DepositoOp;
  url: string;
  title: string;
  description: string;
  /** `null`: the portal hides the price. */
  amount: number | null;
  currency: "USD" | "UYU";
  /** Monthly, only when the portal gives a positive figure. */
  commonExpenses: { amount: number; currency: "USD" | "UYU" } | null;
  builtM2: number | null;
  /** The portal's general surface: the building's, the plot's or a repeated number. */
  m2: number | null;
  landM2: number | null;
  bathrooms: number | null;
  department: string;
  /** The most precise place the portal names, and the one that contains it. "" when there is none. */
  place: string;
  within: string;
  /** The point its portal draws on the map, exact or of the surroundings. Only InfoCasas gives it. */
  geo?: { lat: number; lng: number };
  images: string[];
  sellerName: string;
  sellerKey: string;
  sellerType: RentalSellerType;
  ownerDirect: boolean;
  /** YYYY-MM-DD, only when the portal says it. */
  publishedAt: string | null;
  /** Only its card was read: the advert's own page did not answer. */
  partial?: boolean;
  observedAt: string;
}

/** PUBLIC: one property of the directory. */
export interface DepositoRow extends DepositoFacts {
  listingId: string;
  op: DepositoOp;
  kind: DepositoKind;
  source: DepositoSource;
  url: string;
  title: string;
  /** What it says of the place, without who to call nor what the agency charges: the cards and the search. */
  description: string;
  /** The whole text as it was written, without contact data: the quick view (docs/app/DESCRIPCIONES.md). */
  original: string;
  image: string | null;
  images: string[];
  /** `null` = "a consultar": hidden by the portal, or a filler ("1", "1111111"). */
  price: number | null;
  currency: "USD" | "UYU";
  priceUsd: number | null;
  /** The advert asks per m²; `price` is already the whole place's. */
  perM2: boolean;
  plusVat: boolean;
  expensesUsd: number | null;
  /** The building's surface. `null` when nobody says it or the figures contradict each other. */
  m2: number | null;
  landM2: number | null;
  /** Dollars per m² (a month, in a rent). `null` without price or surface; alone, the advert only gives it. */
  usdM2: number | null;
  department: string;
  place: string | null;
  within: string | null;
  /** Only an agency's: a private person is never named. */
  sellerName: string | null;
  ownerDirect: boolean;
  /** The same property in other adverts. */
  others: Array<{ source: DepositoSource; url: string }>;
  publishedAt: string | null;
  /** The day it came out: the portal's, or our first sight of it once we were already reading that portal. `null` = nobody knows. */
  since: string | null;
  /** YYYY-MM-DD: the first run that published it, and the last one that saw it. */
  firstSeen: string;
  lastSeen: string;
}

/** Typical asking price of one slice. A rent and a sale are never in the same one. */
export interface DepositoSummaryRow {
  op: DepositoOp;
  /** `chico`… = size band; `total` = every size. */
  size: string;
  label: string;
  /** Dollars per m² and for the whole place: quartiles and median. */
  usdM2: { p25: number; median: number; p75: number };
  usd: { p25: number; median: number; p75: number };
  n: number;
}

/** What is asked per m² in one neighbourhood or town, with `MIN_SUMMARY_SAMPLE` adverts or more. */
export interface DepositoZoneRow {
  op: DepositoOp;
  department: string;
  place: string;
  usdM2: number;
  /** The median surface: a zone of big sheds is cheaper per m² for that alone. */
  m2: number;
  n: number;
}

export interface DepositoRun {
  key: DepositoSource;
  ok: boolean;
  listings: number;
  note: string;
}

export interface DepositoMeta {
  generatedAt: string;
  usdUyu: number;
  listings: number;
  counts: Record<DepositoOp, number>;
  runs: DepositoRun[];
  summary: DepositoSummaryRow[];
  zones: DepositoZoneRow[];
  freshDays: number;
}
