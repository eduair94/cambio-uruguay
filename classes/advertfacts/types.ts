// What an advert's own words say, in one shape for every directory. Mirrored by
// app/utils/advertFacts.ts (tests/advertfacts/contract.test.ts compares the two lists).

/** Closed list: each one is the seller's claim, never our finding. Silence is not a claim. */
export const ADVERT_CLAIMS = [
  // Money
  "financia", "financia_banco", "financia_casa", "sin_entrega", "clearing", "solo_cedula", "pagos_en_obra",
  "no_financia", "no_banco",
  "permuta", "no_permuta", "negociable",
  // Vehicles
  "unico_dueno", "service_oficial", "service_al_dia", "garantia_fabrica", "garantia", "descuenta_iva", "listo_transferir",
  // Homes
  "con_renta", "vivienda_promovida", "a_estrenar", "a_reciclar", "al_frente", "planta_baja", "por_escalera", "vista_mar",
  // Rentals
  "estudiantes", "servicios_incluidos", "contrato_1_ano",
] as const;
export type AdvertClaim = (typeof ADVERT_CLAIMS)[number];

export type AdvertCurrency = "USD" | "UYU";
export interface AdvertAmount { amount: number; currency: AdvertCurrency }

/** One way of paying in instalments, as the advert describes it. */
export interface FinancingPlan {
  /** Largest share of the price it says it finances. */
  fundedPct: number | null;
  /** Smallest share it asks for up front. */
  downPct: number | null;
  down: AdvertAmount | null;
  /** Longest term, in months. */
  months: number | null;
  instalment: AdvertAmount | null;
  /** true = even with a record in Clearing; false = it asks for a clean one. */
  clearing: boolean | null;
  /** Only the identity card is asked for. */
  onlyId: true | null;
  /** Dollars needed up front, from the figures above and the price; null when the advert gives none. */
  entryUsd: number | null;
}

/** Payments of a home sold before it is built, in % of the price. They add up to 100. */
export interface WorksPlan { reservePct: number; commitmentPct: number; duringPct: number; deliveryPct: number }

export interface AdvertFinancing {
  bank: FinancingPlan | null;
  /** The seller's own credit: "de la casa", "a sola firma", "financiación propia". */
  house: FinancingPlan | null;
  /** The advert does not say whose credit it is. */
  other: FinancingPlan | null;
  works: WorksPlan | null;
  /** The smallest `entryUsd` of them all. */
  entryUsd: number | null;
}

export interface AdvertFacts {
  says: AdvertClaim[];
  financing: AdvertFinancing | null;
}

export interface AdvertPrice {
  /** What it costs, in dollars. */
  priceUsd: number | null;
  currency: AdvertCurrency;
  usdUyu: number;
  /** The portal lists the down payment as the price, so the price proves nothing about it. */
  priceIsDown?: boolean;
}
