// search_products + list_directories: one normalised search over the product
// directories of the site (phones, desk chairs, home equipment, e-scooters and
// e-bikes). Mobility searches the filtered advert directory; the other verticals
// are whole catalogues, cached and filtered here.

import { directorySummaries } from "../directories/search.js";
import { compact, fmt, fold, matchesWords, money, PUBLIC_SITE, safeImage, siteUrl } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
import { isMobilityVertical, searchMobility } from "./mobility.js";

export const PRODUCT_VERTICALS = ["celulares", "sillas", "hogar", "monopatines", "bicicletas-electricas"] as const;
export type ProductVertical = (typeof PRODUCT_VERTICALS)[number];

export interface Band {
  p25?: number;
  median?: number;
  p75?: number;
  min?: number;
  n?: number;
}

export interface ProductOffer {
  seller?: string;
  title?: string;
  url?: string;
  /** The advert's photo, when the site has one (never Facebook's: those URLs expire). */
  image?: string | null;
  price?: number;
  currency?: string;
  priceUyu?: number;
  condition?: string;
  available?: boolean;
}

export interface CategoryItem {
  key: string;
  category: string;
  categoryLabel?: string;
  variant?: string;
  variantLabel?: string;
  newBand?: Band | null;
  usedBand?: Band | null;
  usedSavingPct?: number | null;
  usedNote?: string;
  reason?: string;
  tier?: string;
  room?: string;
  offers?: ProductOffer[];
  products?: Array<{ slug?: string; name?: string; brand?: string; bestPriceUyu?: number; sellers?: number; offers?: ProductOffer[] }>;
}

export interface ProductRow {
  vertical: ProductVertical;
  name: string;
  brand?: string;
  category?: string;
  variant?: string;
  bestPriceUyu?: number;
  /** `bestPriceUyu` is what used ones usually ask, not a price to start from. */
  priceBasis?: "used-typical";
  newBand?: Band;
  usedBand?: Band;
  usedSavingPct?: number;
  sellers?: number;
  bestOffer?: { seller?: string; priceUyu?: number; price?: number; currency?: string; url?: string; condition?: string };
  bestUsedOffer?: { seller?: string; priceUyu?: number; url?: string; condition?: string };
  rating?: string;
  tier?: string;
  note?: string;
  /** A photo, for clients that draw cards; the text line never prints it. */
  image?: string;
  lastSeen?: string;
  siteUrl: string;
  /** Matched by text search but not returned: product names inside a category. */
  keywords?: string;
}

const cheapest = (offers: ProductOffer[] | undefined, condition?: string) =>
  (offers ?? [])
    .filter((o) => o.available !== false && typeof o.priceUyu === "number" && (!condition || o.condition === condition))
    .sort((a, b) => a.priceUyu! - b.priceUyu!)[0];

/**
 * The raw offer list of a category is not curated: it holds a 20-peso fridge ad and a paring knife
 * under "chef knife". The site bands are. An offer only counts when it is at least 60 % of the
 * p25 of the band for its own condition.
 */
export function plausibleOffers(offers: ProductOffer[] | undefined, bands: { newBand?: Band | null; usedBand?: Band | null }) {
  return (offers ?? []).filter((o) => {
    const band = o.condition === "used" ? bands.usedBand : bands.newBand;
    return !band?.p25 || (typeof o.priceUyu === "number" && o.priceUyu >= band.p25 * 0.6);
  });
}

const offerOf = (o: ProductOffer | undefined) =>
  o ? compact({ seller: o.seller, priceUyu: o.priceUyu, url: o.url, condition: o.condition === "used" ? "usado" : o.condition === "new" ? "nuevo" : o.condition }) : undefined;

interface PhonesResponse {
  brands?: Array<{
    brandLabel?: string;
    models?: Array<{ slug: string; name: string; brandLabel?: string; storageGb?: number; bestNewUyu?: number | null; newSellers?: number; used?: { typicalUyu: number; adverts: number } | null; image?: string | null }>;
  }>;
}

interface ChairsResponse {
  products?: Array<{
    slug: string;
    name: string;
    brand?: string;
    category?: string;
    image?: string | null;
    offers?: ProductOffer[];
    price?: { median?: number; min?: number; max?: number; bestNew?: number | null; bestUsed?: number | null };
    stars?: number | null;
    ratingCount?: number | null;
    tier?: string;
    sellers?: number;
  }>;
}

export function categoryRows(vertical: ProductVertical, items: CategoryItem[], pagePath: (item: CategoryItem) => string): ProductRow[] {
  return items.map((it) => {
    const offers = plausibleOffers([...(it.offers ?? []), ...(it.products?.flatMap((p) => p.offers ?? []) ?? [])], it);
    const best = cheapest(offers, "new") ?? cheapest(offers);
    const bestUsed = cheapest(offers, "used");
    return compact({
      vertical,
      name: [it.categoryLabel, it.variantLabel].filter(Boolean).join(" — "),
      category: it.category,
      variant: it.variant,
      bestPriceUyu: best?.priceUyu ?? it.newBand?.min,
      newBand: it.newBand ?? undefined,
      usedBand: it.usedBand ?? undefined,
      usedSavingPct: it.usedSavingPct ?? undefined,
      sellers: new Set((it.offers ?? []).map((o) => o.seller)).size || undefined,
      bestOffer: offerOf(best),
      bestUsedOffer: offerOf(bestUsed),
      tier: it.tier,
      note: it.usedNote,
      image: safeImage(best?.image) ?? safeImage(offers.find((o) => safeImage(o.image))?.image),
      keywords: (it.products ?? []).map((p) => [p.brand, p.name].filter(Boolean).join(" ")).join(" | "),
      siteUrl: `${PUBLIC_SITE}${pagePath(it)}`,
    }) as ProductRow;
  });
}

export async function loadVertical(site: SiteApi, vertical: ProductVertical): Promise<ProductRow[]> {
  if (vertical === "celulares") {
    const res = await site.get<PhonesResponse>("/api/phones", undefined, { ttlMs: TTL.catalog });
    return (res.brands ?? []).flatMap((b) =>
      (b.models ?? []).map(
        (m) =>
          compact({
            vertical,
            name: m.name,
            brand: m.brandLabel ?? b.brandLabel,
            bestPriceUyu: m.bestNewUyu ?? m.used?.typicalUyu,
            newBand: m.bestNewUyu ? { min: m.bestNewUyu } : undefined,
            usedBand: m.used ? { median: m.used.typicalUyu, n: m.used.adverts } : undefined,
            usedSavingPct: m.used && m.bestNewUyu && m.used.typicalUyu < m.bestNewUyu ? Math.round((1 - m.used.typicalUyu / m.bestNewUyu) * 100) : undefined,
            sellers: m.newSellers || undefined,
            priceBasis: !m.bestNewUyu && m.used ? "used-typical" : undefined,
            note: m.bestNewUyu ? "precio nuevo más bajo entre tiendas y Mercado Libre" : "sólo se consigue usado: lo que se suele pedir en Mercado Libre",
            image: safeImage(m.image),
            siteUrl: `${PUBLIC_SITE}/celulares-uruguay/${m.slug}`,
          }) as ProductRow
      )
    );
  }
  if (vertical === "sillas") {
    const res = await site.get<ChairsResponse>("/api/chairs", undefined, { ttlMs: TTL.catalog });
    return (res.products ?? []).map((p) => {
      const best = cheapest(p.offers);
      return compact({
        vertical,
        name: p.name,
        brand: p.brand,
        category: p.category,
        bestPriceUyu: best?.priceUyu ?? p.price?.min,
        newBand: p.price?.median ? { median: p.price.median, min: p.price.min } : undefined,
        sellers: p.sellers,
        bestOffer: offerOf(best),
        rating: p.stars ? `${fmt(p.stars, 1)}★ (${fmt(p.ratingCount ?? 0)} opiniones)` : undefined,
        tier: p.tier,
        image: safeImage(p.image) ?? safeImage(best?.image),
        siteUrl: `${PUBLIC_SITE}/sillas-escritorio-uruguay/${p.slug}`,
      }) as ProductRow;
    });
  }
  if (vertical === "hogar") {
    const res = await site.get<{ items?: CategoryItem[] }>("/api/equipar", undefined, { ttlMs: TTL.catalog });
    return categoryRows(vertical, res.items ?? [], (it) => `/equipar-casa-uruguay/${it.category}`);
  }
  return (await searchMobility(site, vertical, {})).rows;
}

export interface ProductSearchInput {
  vertical?: ProductVertical | "todas";
  text?: string;
  brand?: string;
  minPriceUyu?: number;
  maxPriceUyu?: number;
  variant?: string;
  seller?: string;
  source?: "mercadolibre" | "facebook" | "tienda";
  condition?: "new" | "used" | "any";
  limit?: number;
}

export interface SearchLink {
  label: string;
  url: string;
  /** False when that page cannot take every filter of this search from its address. */
  filtersInLink: boolean;
}

const VERTICAL_LABEL: Record<ProductVertical, string> = {
  celulares: "Celulares",
  sillas: "Sillas de escritorio y gamer",
  hogar: "Productos para el hogar",
  monopatines: "Monopatines eléctricos",
  "bicicletas-electricas": "Bicicletas eléctricas",
};

/** The page that repeats a catalogue search; the names are the ones each page reads from its URL. */
function catalogLink(vertical: ProductVertical, input: ProductSearchInput): SearchLink {
  const q = input.text?.trim() || undefined;
  const precioMax = input.maxPriceUyu === undefined ? undefined : Math.floor(input.maxPriceUyu);
  const precioMin = input.minPriceUyu === undefined ? undefined : Math.ceil(input.minPriceUyu);
  const condicion = input.condition === "new" ? "nuevo" : input.condition === "used" ? "usado" : undefined;
  const label = VERTICAL_LABEL[vertical];
  const brandSlug = input.brand ? fold(input.brand).replace(/\s+/g, "-") : undefined;
  if (vertical === "hogar")
    return { label, url: siteUrl("/equipar-casa-uruguay/productos", { q, marca: input.brand ? fold(input.brand).trim() : undefined, condicion, precioMin, precioMax }), filtersInLink: true };
  if (vertical === "sillas")
    return {
      label,
      url: siteUrl("/sillas-escritorio-uruguay", { q: [q, input.brand].filter(Boolean).join(" ") || undefined, condicion: input.condition === "any" ? undefined : input.condition, precioMax }),
      filtersInLink: precioMin === undefined,
    };
  return { label, url: siteUrl("/celulares-uruguay", { q, estado: condicion, marca: brandSlug, precioMin, precioMax }), filtersInLink: true };
}

export async function searchProducts(site: SiteApi, input: ProductSearchInput): Promise<ToolOutput> {
  if ((input.variant || input.seller || input.source) && !isMobilityVertical(input.vertical ?? "")) {
    throw new UserInputError("Los filtros variant, seller y source requieren vertical monopatines o bicicletas-electricas.");
  }
  const verticals = !input.vertical || input.vertical === "todas" ? [...PRODUCT_VERTICALS] : [input.vertical];
  const settled = await Promise.allSettled(verticals.map(async (vertical) => {
    if (isMobilityVertical(vertical)) return searchMobility(site, vertical, input);
    const rows = filterCatalog(await loadVertical(site, vertical), input);
    return { rows, total: rows.length };
  }));
  const failed = verticals.filter((_, i) => settled[i]!.status === "rejected");
  const results = settled.flatMap((r) => r.status === "fulfilled" ? [r.value] : []);
  const rows = results.flatMap((r) => r.rows);
  if (!rows.length && failed.length) throw (settled.find((r) => r.status === "rejected") as PromiseRejectedResult).reason;
  const total = results.reduce((sum, result) => sum + result.total, 0);
  const matched = rows.sort((a, b) => (a.bestPriceUyu ?? Infinity) - (b.bestPriceUyu ?? Infinity));
  const limit = Math.max(1, Math.min(30, input.limit ?? 12));
  const items = matched.slice(0, limit).map(({ keywords: _k, ...row }) => row);
  const lines = [`${fmt(total)} productos o avisos coinciden en ${verticals.join(", ")} (del más barato al más caro; se muestran ${items.length}).`];
  items.forEach((r, n) => {
    const bands = [
      r.newBand?.median ? `nuevo típico ${money(r.newBand.median)}${r.newBand.p25 ? ` (${money(r.newBand.p25)}–${money(r.newBand.p75)})` : ""}` : "",
      r.usedBand?.median && !r.priceBasis ? `usado típico ${money(r.usedBand.median)}` : "",
      r.usedSavingPct ? `usado ahorra ~${r.usedSavingPct} %` : "",
      r.bestUsedOffer?.priceUyu && input.condition !== "used" ? `usado desde ${money(r.bestUsedOffer.priceUyu)}${r.bestUsedOffer.seller ? ` (${r.bestUsedOffer.seller})` : ""}` : "",
    ].filter(Boolean);
    lines.push(
      `${n + 1}. ${r.name}${r.brand && !r.name.includes(r.brand) ? ` (${r.brand})` : ""} — ${r.priceBasis ? `usado, se suele pedir ${money(r.bestPriceUyu)}${r.usedBand?.n ? ` (${fmt(r.usedBand.n)} avisos)` : ""}${r.newBand ? "" : ", no se consigue nuevo"}` : `desde ${money(r.bestPriceUyu)}`}` +
        (r.bestOffer?.seller ? ` en ${r.bestOffer.seller}${r.bestOffer.condition ? ` (${r.bestOffer.condition})` : ""}` : "") +
        (bands.length ? ` · ${bands.join(" · ")}` : "") +
        (r.rating ? ` · ${r.rating}` : "") +
        (r.sellers ? ` · ${r.sellers} vendedores` : "") +
        (r.lastSeen ? ` · visto al ${r.lastSeen}` : "") +
        `\n   ${r.bestOffer?.url ?? ""}\n   ${isMobilityVertical(r.vertical) ? "buscador" : "ficha"}: ${r.siteUrl}`
    );
  });
  if (!items.length) lines.push(verticals.every(isMobilityVertical)
    ? "Sin coincidencias: probá otro modelo o ampliá los filtros de marca, condición o presupuesto."
    : "Sin coincidencias: probá con una palabra más general (\"heladera\", \"iphone\", \"silla gamer\").");
  if (failed.length) lines.push(`No se pudo leer: ${failed.join(", ")} (reintentá más tarde).`);
  const searches = results.flatMap((r) => "searchUrl" in r ? [r.searchUrl] : []);
  const links: SearchLink[] = settled.flatMap((result, i) => {
    if (result.status === "rejected") return [];
    const vertical = verticals[i]!;
    // Asked for every directory at once, one that had nothing to show is not worth a link.
    if (verticals.length > 1 && !result.value.total) return [];
    return "searchUrl" in result.value ? [{ label: VERTICAL_LABEL[vertical], url: result.value.searchUrl, filtersInLink: true }] : [catalogLink(vertical, input)];
  });
  for (const link of links)
    lines.push(`${link.filtersInLink ? "Ver esta búsqueda en el sitio" : "El directorio en el sitio (sin todos los filtros en el enlace)"} — ${link.label}: ${link.url}`);
  lines.push("Precios en pesos uruguayos de tiendas, Mercado Libre y Facebook Marketplace; confirmá stock y precio final en el link.");
  if (searches.length) lines.push("En movilidad cada resultado corresponde a un aviso concreto; puede haber varios del mismo modelo.");
  return { text: lines.join("\n"), data: { total, items, verticals, unavailable: failed, searches, searchLinks: links } };
}

function filterCatalog(rows: ProductRow[], input: ProductSearchInput): ProductRow[] {
  const brand = input.brand ? fold(input.brand) : "";
  return rows
    .filter((r) => matchesWords([r.name, r.brand, r.category, r.variant, r.keywords].filter(Boolean).join(" "), input.text))
    .filter((r) => !brand || fold(`${r.brand ?? ""} ${r.name} ${r.keywords ?? ""}`).includes(brand))
    .filter((r) => input.condition !== "used" || !!r.usedBand)
    .filter((r) => input.condition !== "new" || !!r.newBand || !r.usedBand)
    .map((r) => {
      if (input.condition !== "used" || !r.usedBand?.median) return r;
      const from = r.bestUsedOffer?.priceUyu ?? r.usedBand.p25;
      if (from !== undefined) return { ...r, bestPriceUyu: from, bestOffer: r.bestUsedOffer ?? r.bestOffer };
      // Only the typical price is known: the sellers and the note of the row are those of the new one.
      const { sellers: _sellers, note: _note, ...used } = r;
      return { ...used, bestPriceUyu: r.usedBand.median, priceBasis: "used-typical" as const };
    })
    .filter((r) => !input.minPriceUyu || (r.bestPriceUyu ?? -Infinity) >= input.minPriceUyu)
    .filter((r) => !input.maxPriceUyu || (r.bestPriceUyu ?? Infinity) <= input.maxPriceUyu);
}

/** Directory key of /api/directorios → its page and what it lists. */
export const DIRECTORIES: Record<string, { path: string; label: string }> = {
  alquileres: { path: "/alquileres-uruguay", label: "Alquileres (viviendas en alquiler)" },
  ventas: { path: "/venta-viviendas-uruguay", label: "Viviendas en venta" },
  inmobiliarias: { path: "/inmobiliarias-uruguay", label: "Inmobiliarias" },
  autos: { path: "/autos-usados-uruguay", label: "Autos usados" },
  celulares: { path: "/celulares-uruguay", label: "Celulares (modelos con precio)" },
  sillas: { path: "/sillas-escritorio-uruguay", label: "Sillas de escritorio y gamer" },
  tiendas: { path: "/tiendas-online-uruguay", label: "Tiendas online (señales de confianza)" },
  precios: { path: "/precios-de-supermercado-uruguay", label: "Precios de supermercado (artículos SIPC)" },
  casas: { path: "/casas-de-cambio", label: "Casas de cambio" },
  couriers: { path: "/couriers-uruguay", label: "Couriers para compras del exterior" },
  tarjetas: { path: "/tarjetas-de-credito-uruguay", label: "Tarjetas de crédito" },
};

/** Whose figure on /directorios-uruguay counts each one, when the name differs. */
const FIGURE: Record<string, string> = { "depositos-alquiler": "depositos" };

export async function listDirectories(site: SiteApi): Promise<ToolOutput> {
  const res = await site.get<{ cifras?: Record<string, { count?: number; asOf?: string }> }>("/api/directorios", undefined, {
    ttlMs: TTL.catalog,
  });
  const figures = res.cifras ?? {};
  const sized = (key: string) => ({ count: figures[key]?.count ?? null, asOf: figures[key]?.asOf ?? null });
  const own = Object.entries(DIRECTORIES).map(([key, { label, path }]) => ({ key, label, siteUrl: `${PUBLIC_SITE}${path}` }));
  // The directories with a tool of their own, then those search_directory reads, with their filters.
  // A figure for a key nobody here knows is left out: without its page there is nothing to open.
  const searchable = directorySummaries().map(({ key, label, page, filters }) => ({ key, label, siteUrl: `${PUBLIC_SITE}${page}`, filters }));
  const reached = new Set(searchable.map((row) => row.siteUrl));
  const rows: Array<{ key: string; label: string; siteUrl: string; filters?: string[]; count: number | null; asOf: string | null }> = [
    ...own.filter((row) => !reached.has(row.siteUrl)),
    { key: "computadoras", label: "Computadoras y piezas usadas", siteUrl: `${PUBLIC_SITE}/computadoras-usadas-uruguay` },
    { key: "equipar", label: "Equipar una casa (38 categorías, canastas)", siteUrl: `${PUBLIC_SITE}/equipar-casa-uruguay` },
    { key: "monopatines", label: "Monopatines eléctricos", siteUrl: `${PUBLIC_SITE}/monopatines-electricos-uruguay` },
    { key: "bicicletas-electricas", label: "Bicicletas eléctricas", siteUrl: `${PUBLIC_SITE}/bicicletas-electricas-uruguay` },
    { key: "autos-0km", label: "Autos 0 km (search_used_cars con condition=new)", siteUrl: `${PUBLIC_SITE}/autos-0km-uruguay` },
    { key: "oportunidades", label: "Oportunidades inmobiliarias y de autos", siteUrl: `${PUBLIC_SITE}/oportunidades-inmobiliarias-uruguay` },
    ...searchable,
  ].map((row) => ({ ...row, ...sized(FIGURE[row.key] ?? row.key) }));
  const lines = [
    ...rows.map(
      (r) =>
        `• ${r.label}${r.count === null ? "" : `: ${fmt(r.count)}${r.asOf ? ` (al ${r.asOf})` : ""}`}${r.filters ? ` [search_directory directory=${r.key}]` : ""} — ${r.siteUrl}`
    ),
    `Todos: ${PUBLIC_SITE}/directorios-uruguay`,
  ];
  return { text: lines.join("\n"), data: { directories: rows } };
}
