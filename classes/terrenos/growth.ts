import { flatten } from "../rentals/normalize";
import localities from "./localities.json";
import type { LandGrowth, LandRow } from "./types";

interface Locality {
  department: string;
  name: string;
  dwellings2011: number | null;
  dwellings2023: number | null;
  parcels: number | null;
  emptyPct: number | null;
  emptyMedianM2: number | null;
  builtSince2015Pct: number | null;
}

export const CADASTRE_EDITION: string = localities.cadastreEdition;
const id = (department: string, name: string): string => `${flatten(department)}|${flatten(name)}`;
const BY_NAME = new Map((localities.rows as Locality[]).map(row => [id(row.department, row.name), row]));

/** The portals' name → the name in the census and the cadastre, where they differ. */
const ALIASES: Record<string, string> = {
  "maldonado|pueblo eden": "El Eden", "maldonado|pueblo garzon": "Garzón", "maldonado|solis": "Balneario Solís", "maldonado|sierra de los caracoles": "",
  "canelones|atlantida sur": "Atlántida", "canelones|atlantida norte": "Atlántida", "canelones|parque del plata sur": "Parque del Plata",
  "canelones|parque del plata norte": "Parque del Plata", "canelones|guazuvira": "Guazú - Virá", "canelones|guazuvira nuevo": "Guazú - Virá",
  "canelones|aeroparque": "Villa Aeroparque", "rocha|cabo polonio": "B.Del Polonio", "rocha|barra de valizas": "Barra Valizas",
};

/** Fewer dwellings than this and one new street doubles the figure. */
const MIN_DWELLINGS = 60;
/** Montevideo is one locality for the census: its figure says nothing about a neighbourhood. */
const TOO_WIDE = new Set(["montevideo"]);

function named(department: string, place: string): Locality | null {
  if (!place) return null;
  const key = id(department, place), alias = ALIASES[key];
  if (alias === "") return null;
  return BY_NAME.get(alias ? id(department, alias) : key) ?? null;
}

/** The locality of the census an advert's place belongs to; `own: false` when only the containing one has data. */
export function localityOf(department: string, place: string, within: string): { row: Locality; own: boolean } | null {
  if (TOO_WIDE.has(flatten(department))) return null;
  const own = named(department, place);
  if (own) return { row: own, own: true };
  const parent = named(department, within);
  return parent ? { row: parent, own: false } : null;
}

export function growthOf(row: Pick<LandRow, "department" | "place" | "within">): LandGrowth | null {
  const found = localityOf(row.department, row.place, row.within);
  if (!found) return null;
  const { row: place, own } = found;
  // A fall is usually a boundary redrawn between two censuses, and an unknown is not a zero.
  const counted = place.dwellings2011 !== null && place.dwellings2023 !== null && place.dwellings2011 >= MIN_DWELLINGS && place.dwellings2023 >= place.dwellings2011;
  if (!counted && place.builtSince2015Pct === null && place.emptyPct === null) return null;
  return {
    place: place.name, own,
    dwellings2011: counted ? place.dwellings2011 : null, dwellings2023: counted ? place.dwellings2023 : null,
    dwellingsPct: counted ? Math.round(100 * (place.dwellings2023! / place.dwellings2011! - 1)) : null,
    builtSince2015Pct: place.builtSince2015Pct, emptyPct: place.emptyPct, emptyMedianM2: place.emptyMedianM2,
  };
}
