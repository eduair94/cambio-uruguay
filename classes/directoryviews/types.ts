// What people look at in each directory (`/lo-mas-visto-uruguay` and one page per directory). See
// docs/app/MAS_VISTOS.md. The app counts the visits; `sync_directory_views.ts` turns them into rankings.

import type { ClosedBlock } from "../closedlistings/stamp";
import { CLOSED_RUBROS, type ClosedRubro } from "../closedlistings/types";

export const VIEW_DIRECTORIES = [
  "autos",
  "motos",
  "alquileres",
  "viviendas",
  "terrenos",
  "computadoras",
  "equipar",
  "monopatines",
  "bicicletas",
  "cortadoras",
  "repuestos",
  "celulares",
  "sillas",
  "tiendas",
  "inmobiliarias",
  "emprendimientos",
  "apps",
  "residenciales",
] as const;
export type ViewDirectory = (typeof VIEW_DIRECTORIES)[number];

/** Whose copies a directory's closed adverts are; null for the ones that list no adverts. */
export const closedRubroOf = (directory: ViewDirectory): ClosedRubro | null =>
  directory === "monopatines" || directory === "bicicletas" ? "movilidad" : CLOSED_RUBROS.find(rubro => rubro === directory) ?? null;

/** Days each ranking looks back, today included. */
export const VIEW_PERIODS = [7, 30, 90] as const;
export type ViewPeriod = (typeof VIEW_PERIODS)[number];

/** A model shares its directory with adverts: its id says which it is. */
export const MODEL_PREFIX = "modelo:";

/** The `_id` of an item's day, so two visits at once cannot make two rows. The app writes the same one. */
export const visitDocId = (directory: string, day: string, item: string): string => `${directory}|${day}|${item}`;

/** One item, one day: a visit is one person that day (`app/server/utils/directoryVisits.ts`). */
export interface ViewDay {
  directory: ViewDirectory;
  item: string;
  /** YYYY-MM-DD in Montevideo. */
  day: string;
  visits: number;
  /** People who went on to the original advert. */
  exits?: number;
  /** Read once from Google Analytics, for the days before the site counted its own visits. */
  src?: "ga4";
}

/** What an item of a directory is today. */
export interface CatalogItem {
  id: string;
  title: string;
  image: string | null;
  price: number | null;
  currency: "UYU" | "USD" | null;
  /** The price is the cheapest of several offers. */
  priceFrom?: boolean;
  /** One line under the title, each fact on its own. */
  facts: string[];
  /** Where to see it when it has no page of its own. */
  url: string | null;
  /** What it is, to compare what people look at with what is on offer: `[value, label]`. */
  dims: Record<string, readonly [value: string, label?: string]>;
}

/** What became of an advert that left its directory, from the copy its own page draws (../closedlistings). */
export type ViewClosed = Pick<ClosedBlock, "state" | "since" | "days" | "listedExact">;
/** An advert no longer on offer that people looked at: it keeps its place, marked. */
export interface ClosedItem extends CatalogItem {
  closed: ViewClosed;
}

export type ViewRow = Omit<CatalogItem, "dims"> & { closed?: ViewClosed };

export interface ViewTop {
  id: string;
  visits: number;
  exits: number;
  /** Visits in the window just before this one; null until both windows were counted the same way. */
  before: number | null;
}

export interface ViewSegmentRow {
  value: string;
  label?: string;
  visits: number;
  /** Items of this value that somebody opened. */
  items: number;
  /** Items of this value on offer today. */
  listed: number;
  /** Percent of the directory's visits and of its adverts. */
  visitsPct: number;
  listedPct: number;
}

export interface ViewPeriodSummary {
  days: ViewPeriod;
  /** Every item, also the ones the rankings cannot name. */
  visits: number;
  items: number;
  exits: number;
  top: ViewTop[];
  segments: Array<{ dim: string; rows: ViewSegmentRow[] }>;
}

export interface ViewSnapshot {
  directory: ViewDirectory;
  generatedAt: string;
  day: string;
  /** First day with a figure, and first day the site counted by itself. */
  since: string | null;
  ownSince: string | null;
  /** Items on offer today. */
  listed: number;
  daily: Array<{ day: string; visits: number }>;
  periods: ViewPeriodSummary[];
  /** The items the rankings name, on offer or closed. */
  rows: ViewRow[];
  /** Visits in 30 days → how many items of the ranking have them, most visited first: the rank of any item. */
  scale: Array<[visits: number, items: number]>;
}
