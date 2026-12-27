// Categories of the container directory (/casas-contenedor-uruguay and /contenedores-uruguay).
//
// The sixth consumer of the equipar machinery through an injected registry, and the first whose
// category is decided BEFORE it: what a container is (a home, a shipping box, an office) and whether it
// is sold or rented come from Mercado Libre's own category, the price and the title together
// (classifyContainer, build.ts), so the listing arrives already tagged. The registry only has to give
// each kind × operation its own price band — a rent of US$ 250 next to a sale of US$ 9.000 would flag
// every rent — and the size variants the bands are split by.
import { UY_INTERIOR_ANCHORS } from "../facebook/anchors";
import type { CategorySpec } from "../retail/types";
import type { EquiparCategory } from "../equipar/types";
import { CONTENEDOR, isContainerAdvert } from "./specs";
import type { ContenedorKind, ContenedorOp } from "./types";

export const KIND_LABELS: Readonly<Record<ContenedorKind, string>> = {
  casa: "Casa contenedor",
  maritimo: "Contenedor marítimo",
  refrigerado: "Contenedor refrigerado",
  modulo: "Oficina o módulo",
};

/** A home sold with its plot is priced by the plot: its own category, so it never reaches the home's band. */
export type ContenedorCategoryKey = `${ContenedorKind}-${ContenedorOp}` | "casa-con-terreno";

const SIZES: EquiparCategory["variants"] = [
  { key: "20", label: "20 pies", match: /\b20 ?(?:pies?\b|ft\b|'|hc\b)|\b6(?:[.,]\d+)? ?(?:m|mts|metros)\b/, rank: 1 },
  { key: "40", label: "40 pies", match: /\b40 ?(?:pies?\b|ft\b|'|hc\b)|\b12(?:[.,]\d+)? ?(?:m|mts|metros)\b/, rank: 2 },
  { key: "todos", label: "Tamaño sin declarar", fallback: true, rank: 3 },
];
const ONE_BAND: EquiparCategory["variants"] = [{ key: "todos", label: "Todos", fallback: true, rank: 1 }];

const category = (key: ContenedorCategoryKey, label: string, variants: EquiparCategory["variants"]): EquiparCategory => ({
  key,
  label,
  room: "contenedores",
  tier: "C",
  regime: "commodity",
  reason: "Se clasifica por lo que el aviso dice que es y por si se vende o se alquila.",
  usedOk: true,
  variants,
  include: CONTENEDOR,
  skipSharedVeto: true,
  storeQueries: [],
  mlQueries: [],
  fbQueries: [],
});

export const CONTENEDOR_CATEGORIES: EquiparCategory[] = [
  category("casa-venta", "Casa contenedor", ONE_BAND),
  category("casa-con-terreno", "Casa contenedor con terreno", ONE_BAND),
  category("casa-alquiler", "Casa contenedor en alquiler", ONE_BAND),
  category("maritimo-venta", "Contenedor marítimo", SIZES),
  category("maritimo-alquiler", "Contenedor marítimo en alquiler", ONE_BAND),
  category("refrigerado-venta", "Contenedor refrigerado", ONE_BAND),
  category("refrigerado-alquiler", "Contenedor refrigerado en alquiler", ONE_BAND),
  category("modulo-venta", "Oficina o módulo", ONE_BAND),
  category("modulo-alquiler", "Oficina o módulo en alquiler", ONE_BAND),
];

/**
 * The searches the shared harvester runs. One spec: which kind a card is gets decided after reading
 * it, never by the wording that found it ("contenedor marítimo" returns homes, and the other way round).
 */
export const CONTENEDOR_SPEC: CategorySpec = {
  key: "contenedor",
  accept: (title) => isContainerAdvert(title),
  mlQueries: [
    "casa contenedor",
    "contenedor maritimo",
    "contenedor 40 pies",
    "contenedor 20 pies",
    "contenedor oficina",
    "casa container",
    "contenedor vivienda",
    "alquiler contenedor",
    "contenedor refrigerado",
    "modulo habitacional contenedor",
  ],
  fbQueries: [
    "casa contenedor",
    "contenedor maritimo",
    "contenedor",
    "container",
    "contenedor oficina",
    "alquiler contenedor",
  ],
  // The measured lists ended before Facebook's cut, so no price bands; the interior does need its own.
  fbAnchors: UY_INTERIOR_ANCHORS,
};
