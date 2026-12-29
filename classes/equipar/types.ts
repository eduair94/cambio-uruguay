// Vocabulary for "what does it cost to fill an empty home in Uruguay".
import type { CategorySpec } from "../retail/types";

export type EquiparTier = "S" | "A" | "B" | "C";

/**
 * How a category can honestly be published.
 *
 * `modelo` — the title carries a brand and a model, so listings from six sellers merge into one
 * product row with six offers and a link, exactly like the chair directory.
 *
 * `commodity` — there is no model to merge on. "Juego de ollas 5 piezas" identifies nothing, and a
 * description is not an identity: pooling those into a fake product would invent a thing that does
 * not exist. What such a category CAN publish honestly is the distribution — p25, median, p75 over
 * every listing that belongs to it.
 */
export type EquiparRegime = "modelo" | "commodity";

/**
 * `"movilidad"` is not a room in a house — it is the value another domain's registry (monopatines y
 * bicicletas eléctricas, `classes/movilidad/`) puts here to satisfy this type when it reuses the
 * catalog machinery via an injected registry (see `BuildCatalogInput.registry` in `catalog.ts`).
 * Equipar's own categories never use it, and `classes/equipar/basket.ts` only ever iterates
 * `EQUIPAR_CATEGORIES` — never the categories of an injected registry — so a foreign category can
 * never reach the basket or the budget regardless of what it puts in `room`.
 *
 * `"productos-vida"` is the same thing for a third consumer: the products r/uruguay named in the
 * thread behind /productos-que-te-cambian-la-vida-uruguay (`classes/productosvida/registry.ts`),
 * MercadoLibre only, under the same rule: never part of the basket.
 *
 * `"jardin"` is the fourth: tractores y cortadoras de césped (`classes/cortacesped/registry.ts`),
 * behind /cortadoras-de-cesped-uruguay. Same rule.
 *
 * `"solar"` is the fifth: paneles, inversores, baterías y kits (`classes/solar/registry.ts`), behind
 * /paneles-solares-uruguay/equipos. Same rule.
 *
 * `"contenedores"` is the sixth: casas contenedor, contenedores marítimos y módulos
 * (`classes/contenedores/registry.ts`), behind /casas-contenedor-uruguay and /contenedores-uruguay. Same rule.
 */
export type EquiparRoom =
  | "cocina"
  | "dormitorio"
  | "bano"
  | "living"
  | "limpieza"
  | "movilidad"
  | "productos-vida"
  | "jardin"
  | "solar"
  | "contenedores"
  | "tecnologia";

export interface EquiparVariant {
  key: string;
  label: string;
  /** Placed here when the title matches. */
  match?: RegExp;
  /** Placed here when a number in the title falls in range — litres, inches, centimetres. */
  numeric?: { unit: EquiparUnit; min: number; max: number };
  /** Where a listing lands when nothing matched. Exactly one variant per category has it. */
  fallback?: boolean;
  /** 1 = cheapest/smallest. The "mínima" basket takes rank 1; "completa" takes the middle. */
  rank: number;
}

export type EquiparUnit = "litros" | "pulgadas" | "cm" | "plazas" | "piezas" | "btu";

export interface EquiparCategory {
  key: string;
  label: string;
  room: EquiparRoom;
  tier: EquiparTier;
  regime: EquiparRegime;
  /** Why it sits in this tier. Published beside the row: a tier that cannot say why is an opinion. */
  reason: string;
  /** Is buying this second-hand sane? A used mattress is not a bargain. */
  usedOk: boolean;
  usedNote?: string;
  /** How many of these a first home needs (six plates, one fridge). Multiplies into the basket. */
  quantity?: number;
  variants: EquiparVariant[];
  /** The title has to match this… */
  include: RegExp;
  /** …and not this. */
  exclude?: RegExp;
  /**
   * …and the TITLE alone must not match this. `exclude` also reads what the store says around the
   * title (its category path, the description), which is right for an accessory and wrong for a word
   * a store prints on a whole aisle: "Colchones y Sommiers" is the category of every mattress at the
   * store that has it, so excluding "sommier" there would empty the mattress row. Whether a listing
   * is a mattress or a sommier set is something only its own title can say.
   */
  titleExclude?: RegExp;
  urlHint?: RegExp;
  storeQueries: readonly string[];
  mlQueries: readonly string[];
  mlCategories?: readonly string[];
  /** Mercado Libre listings read to the end after the searches: see `CategorySpec.mlScans`. */
  mlScans?: CategorySpec["mlScans"];
  fbQueries: readonly string[];
  /** See CategorySpec.fbPriceBands (classes/retail/types.ts). */
  fbPriceBands?: ReadonlyArray<readonly [number, number]>;
  /** See CategorySpec.fbAnchors (classes/retail/types.ts). */
  fbAnchors?: readonly string[];
  /**
   * Opt-in, default `false`: skip the shared `NOT_A_PRODUCT` veto and rely on this category's own
   * `exclude`. That list was written for a house ("cable", "rueda", "manual", "filtro" are always an
   * accessory next to a fridge) and is wrong for a machine whose real titles say "con cable de 10 m",
   * "4 ruedas" or "cortadora manual helicoidal". A category that sets this MUST carry its own veto for
   * repuestos, alquileres, permutas and "no funciona" (classes/cortacesped/registry.ts does).
   */
  skipSharedVeto?: boolean;
  /**
   * Opt-in: the laxer title test for a listing that came from one of `mlCategories` (MercadoLibre's
   * own category already says what it is — "Cortacésped Giro Zero Husqvarna Mz54" sits in "Tractores
   * Cortacésped" without the word "tractor"). `exclude` still applies. Absent = same as `include`.
   */
  fromCategoryInclude?: RegExp;
}

/** One price observation kept for display: the cheapest offers behind a row. */
export interface EquiparOffer {
  /** El id del aviso, el mismo con el que `pricewatchoffers` guarda su historial de precio: sin esto
   * la tarjeta de un producto no puede decir que ESE vendedor bajó su propio precio. Aditivo: las
   * filas escritas antes del 2026-09-22 no lo tienen. Nunca se publica para Facebook Marketplace,
   * que no entra a `pricewatchoffers`. */
  listingId?: string;
  seller: string;
  title: string;
  url: string;
  /**
   * La foto del aviso, para que una lista de ofertas se pueda leer con los ojos y no parseando
   * títulos. NUNCA la de Facebook Marketplace: esas URLs son del vendedor y vencen, así que una
   * tarjeta guardada hoy se rompe sola en unos días (misma regla que {@link EquiparItem.image}).
   * Aditivo: las filas escritas antes del 2026-09-22 no lo tienen.
   */
  image?: string | null;
  price: number;
  currency: "UYU" | "USD";
  /** Always in UYU, whatever the seller published, so rows are comparable. */
  priceUyu: number;
  condition: "new" | "used";
  source: "store" | "mercadolibre" | "facebook";
  observedAt: string;
}

export interface EquiparBand {
  p25: number;
  median: number;
  p75: number;
  min: number;
  n: number;
}

/** A branded product inside a `modelo` category: one row, many offers. */
export interface EquiparProduct {
  slug: string;
  name: string;
  brand: string;
  model: string;
  image: string | null;
  offers: EquiparOffer[];
  bestPriceUyu: number;
  sellers: number;
}

export interface EquiparItem {
  /** `<category>:<variant>`. */
  key: string;
  category: string;
  categoryLabel: string;
  variant: string;
  variantLabel: string;
  room: EquiparRoom;
  tier: EquiparTier;
  /**
   * Position of the category in the registry, which is the published necessity order.
   *
   * It is stored rather than re-derived because the planner and the tier table MUST agree: a plan
   * that buys in a different order from the one the page prints contradicts the page. Sorting by
   * price inside a tier looks reasonable and is not — it just picks a different essential to drop.
   */
  rank: number;
  /** Order of the variant inside its category: 1 is the smallest/cheapest. */
  variantRank: number;
  /**
   * A representative photo, so the page can be read by eye rather than parsed.
   *
   * Only ever from a storefront or MercadoLibre. Marketplace photos are the seller's own —
   * a phone picture of their kitchen — and their URLs expire, so a card would rot into a
   * broken image.
   */
  image: string | null;
  regime: EquiparRegime;
  reason: string;
  usedOk: boolean;
  usedNote?: string;
  quantity: number;
  /** New and used are NEVER pooled: two markets, two bands, always. */
  newBand: EquiparBand | null;
  usedBand: EquiparBand | null;
  /**
   * Percent off the new median. Published only when both bands cleared the sample floor — a saving
   * computed against three Marketplace posts is a number we made up.
   */
  usedSavingPct: number | null;
  /** `modelo` categories only. */
  products: EquiparProduct[];
  /** Cheapest honest offers: up to 8 new (cheapest first), then up to 6 used (cheapest first). */
  offers: EquiparOffer[];
  /** Rows below p10/2 of their own category: shown, explained, never at the top. */
  suspectDropped: number;
  observedAt: string | null;
}

export type EquiparBasketKey = "minima" | "decente" | "completa";

export interface EquiparBasketLine {
  itemKey: string;
  label: string;
  variantLabel: string;
  tier: EquiparTier;
  quantity: number;
  unitPriceUyu: number;
  totalUyu: number;
  condition: "new" | "used";
}

export interface EquiparBasket {
  key: EquiparBasketKey;
  label: string;
  tiers: EquiparTier[];
  lines: EquiparBasketLine[];
  /**
   * The sum of what we could price. It is NOT "what a home costs" unless `missing` is empty — a
   * total that quietly drops the fridge is lower than the truth, which is the exact failure the
   * supermarket basket taught us.
   */
  totalUyu: number;
  totalUsd: number | null;
  /** Categories in this basket that have no usable band. Published beside the total, never hidden. */
  missing: Array<{ itemKey: string; label: string; tier: EquiparTier }>;
  complete: boolean;
}

export interface EquiparSourceRun {
  key: string;
  label: string;
  adapter: string;
  listings: number;
  ok: boolean;
  note: string;
}

export interface EquiparMeta {
  generatedAt: string;
  usdUyu: number;
  listings: number;
  items: number;
  runs: EquiparSourceRun[];
  baskets: EquiparBasket[];
  /** Categories that produced nothing this run, so the page can say so instead of hiding them. */
  uncovered: string[];
}
