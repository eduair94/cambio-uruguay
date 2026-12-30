// Shapes of the technology directories (APP DB), written by sync_tecnologia.ts.
import type { EquiparListingRow } from "../equipar/listings";
import type { EquiparSourceRun } from "../equipar/types";

/** The shared row without the sheet of an electric scooter, which has the same name. */
type SharedRow = Omit<EquiparListingRow, "specs">;

/** What the title of an advert says about the machine. A key it does not say is absent. */
export interface TecnologiaSpecs {
  almacenamientoGb?: number;
  /** The screen, in inches. */
  pulgadas?: number;
  resolucion?: "fhd" | "qhd" | "4k";
  /** Largest advertised rate; not necessarily at the highest resolution. */
  hz?: number;
  /** Each named resolution, with its own rate (null if not established). */
  modosPantalla?: Partial<Record<"fhd" | "qhd" | "4k", number | null>>;
  panel?: "oled" | "ips" | "va";
  curvo?: true;
  /** Takes a SIM: «Cellular», «LTE», «5G». */
  celular?: true;
  /** Quads: engine size in cubic centimetres. */
  cc?: number;
}

export interface TecnologiaListingRow extends SharedRow {
  /** The model its title names (models.ts), key and name. "" = none it knows. */
  model: string;
  modelLabel: string;
  specs: TecnologiaSpecs | null;
  /** Uruguayan department, only when the source names one. */
  department: string | null;
  /** The crossed-out price, as a percentage of it, 3 to 80. */
  discountPct: number | null;
}

/** The asking price of one variant of one category: «PlayStation 5», new and used never pooled. */
export interface TecnologiaSummaryRow {
  category: string;
  variant: string;
  label: string;
  newMedianUyu: number | null;
  newN: number;
  usedMedianUyu: number | null;
  usedN: number;
}

export interface TecnologiaMeta {
  generatedAt: string;
  usdUyu: number;
  /** Adverts published this run, after the band and the floors. */
  listings: number;
  /** Published adverts of each category. A category with none keeps its key, at 0. */
  counts: Record<string, number>;
  runs: EquiparSourceRun[];
  summary: TecnologiaSummaryRow[];
  /** Days a row stays in the directory after it was last seen. */
  freshDays: number;
}
