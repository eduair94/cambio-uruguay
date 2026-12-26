// Shapes of the container directory (APP DB), written by sync_contenedores.ts and read by
// app/server/api/contenedores/. The app mirrors them in app/utils/contenedores.ts.
import type { EquiparListingRow } from "../equipar/listings";
import type { EquiparSourceRun } from "../equipar/types";

/**
 * What is for sale: a home, a bare shipping box, a refrigerated box, or a box already turned into an
 * office, a shop, a bathroom… The first decides the page: `casa` has its own, the rest share one.
 */
export type ContenedorKind = "casa" | "maritimo" | "refrigerado" | "modulo";
export type ContenedorOp = "venta" | "alquiler";
export type ContenedorUse = "oficina" | "local" | "bano" | "vestuario" | "barbacoa" | "deposito" | "obrador";
export type ContenedorFeet = 10 | 20 | 40 | 45;

/** What the advert says about the container. Unsaid is null or false, never deduced. */
export interface ContenedorFicha {
  feet: ContenedorFeet | null;
  /** How many containers the advert joins ("2 contenedores de 40 pies"), when it says so. */
  modules: number | null;
  highCube: boolean;
  /** `nuevo` covers "one trip" (a single voyage), the way the trade sells it. */
  state: "nuevo" | "usado" | null;
  oneTrip: boolean;
  m2: number | null;
  /** 0 = monoambiente. */
  bedrooms: number | null;
  bathrooms: number | null;
  uses: ContenedorUse[];
  insulated: boolean;
  equipped: boolean;
  financing: boolean;
  delivery: boolean;
  unfinished: boolean;
  /** The price includes the plot (true), says it does not (false), or does not say (null). */
  land: boolean | null;
}

export interface ContenedorListingRow extends EquiparListingRow, ContenedorFicha {
  kind: ContenedorKind;
  op: ContenedorOp;
  /** `priceUyu / usdUyu` at the run's rate: the scale the price filter uses. */
  priceUsd: number;
  department: string | null;
  neighborhood: string | null;
  /** A company's price list ("desde US$ 9.500"): the starting price of a model, not one unit. */
  fromPrice: boolean;
  /** The seller prints the price "+ IVA": the amount shown does not include it. */
  plusVat: boolean;
  /** A home for sale the advert places in a town or beach, without saying if the price includes the plot. */
  sited: boolean;
}

/** Typical asking price of one slice, in dollars, with how many adverts it rests on. */
export interface ContenedorSummaryRow {
  kind: ContenedorKind;
  op: ContenedorOp;
  dim: "total" | "tamano" | "dormitorios" | "estado";
  key: string;
  label: string;
  medianUsd: number;
  p25Usd: number;
  p75Usd: number;
  minUsd: number;
  n: number;
}

export interface ContenedorMeta {
  generatedAt: string;
  usdUyu: number;
  listings: number;
  counts: { store: number; mercadolibre: number; facebook: number; casa: number; contenedor: number };
  runs: EquiparSourceRun[];
  summary: ContenedorSummaryRow[];
  freshDays: number;
}
