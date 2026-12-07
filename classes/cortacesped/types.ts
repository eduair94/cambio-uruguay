// Shapes of the tractores y cortadoras de césped catalogue (APP DB), written by sync_cortacesped.ts
// and read by app/server/api/cortacesped/. The app mirrors them in app/utils/cortacesped.ts.
import type { EquiparListingRow } from "../equipar/listings";
import type { EquiparSourceRun } from "../equipar/types";
import type { CortacespedMotor } from "./specs";

/** The three things a buyer is choosing between, as the directory's first filter calls them. */
export type CortacespedKind = "tractor" | "cortadora" | "robot";

/**
 * One advert the band accepted: the shared equipar row (same classification, same screen) plus what
 * the advert's own text says about the machine, flattened so the API can filter and facet on each.
 */
export interface CortacespedListingRow extends EquiparListingRow {
  kind: CortacespedKind;
  motor: CortacespedMotor | null;
  hp: number | null;
  cc: number | null;
  watts: number | null;
  volts: number | null;
  cutCm: number | null;
  collector: boolean;
  selfPropelled: boolean;
  mulching: boolean;
  electricStart: boolean;
  zeroTurn: boolean;
  engineBrand: string | null;
  /** Uruguayan department, only when the source names one (Marketplace city, ML seller city). */
  department: string | null;
  /** `priceUyu / usdUyu` at the run's rate: the scale the price filter uses. */
  priceUsd: number;
  /** Percent under the seller's own crossed-out price, when it shows one. */
  discountPct: number | null;
}

/** The typical price of one kind+variant, new and used never pooled. */
export interface CortacespedSummaryRow {
  kind: CortacespedKind;
  variant: string;
  label: string;
  newMedianUyu: number | null;
  newP25Uyu: number | null;
  newP75Uyu: number | null;
  newN: number;
  usedMedianUyu: number | null;
  usedP25Uyu: number | null;
  usedP75Uyu: number | null;
  usedN: number;
}

export interface CortacespedMeta {
  generatedAt: string;
  usdUyu: number;
  /** Adverts published this run (after the band). */
  listings: number;
  counts: { store: number; mercadolibre: number; facebook: number; new: number; used: number };
  runs: EquiparSourceRun[];
  summary: CortacespedSummaryRow[];
  /** Categories that produced nothing this run, so the page can say so instead of hiding them. */
  uncovered: string[];
  /** Days a row stays in the directory after it was last seen. */
  freshDays: number;
}
