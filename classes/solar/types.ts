// Shapes of the solar equipment catalogue (APP DB), written by sync_solar.ts and read by
// app/server/api/solar/. The app mirrors them in app/utils/solarEquipment.ts.
import type { EquiparListingRow } from "../equipar/listings";
import type { EquiparSourceRun } from "../equipar/types";
import type { SolarFicha } from "./specs";

/**
 * What is being sold. `instalado` is a system with the installation included and `kit` one without:
 * they are never in the same band nor under the same label, because the difference is most of the price.
 */
export type SolarKind = "panel" | "inversor" | "bateria" | "kit" | "instalado";

/** One advert the band accepted: the shared equipar row plus what the advert says, flattened. */
export interface SolarListingRow extends EquiparListingRow, SolarFicha {
  kind: SolarKind;
  /** Uruguayan department, only when the source names one. */
  department: string | null;
  /** `priceUyu / usdUyu` at the run's rate: the scale the price filter uses. */
  priceUsd: number;
  /** Percent under the seller's own crossed-out price, when it shows one. */
  discountPct: number | null;
  /** USD per W (panels) or per kWh (batteries): the only number that compares two sizes. */
  unitUsd: number | null;
}

/** The typical asking price of one kind+variant, in dollars, new equipment only. */
export interface SolarSummaryRow {
  kind: SolarKind;
  variant: string;
  label: string;
  medianUsd: number;
  p25Usd: number;
  p75Usd: number;
  n: number;
  /** Median USD per W or per kWh, when the kind has one. */
  unitUsd: number | null;
}

export interface SolarMeta {
  generatedAt: string;
  usdUyu: number;
  /** Adverts published this run (after the band and the floors). */
  listings: number;
  runs: EquiparSourceRun[];
  summary: SolarSummaryRow[];
  /** Days a row stays in the directory after it was last seen. */
  freshDays: number;
}
