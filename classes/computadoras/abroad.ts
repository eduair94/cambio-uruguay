// Cuánto sale en EE.UU. cada procesador, placa, memoria y disco: lo que usa `/armar-pc-uruguay` para
// decir qué conviene traer en un envío de hasta US$ 200.
//
// DE DÓNDE. Amazon y eBay prohíben los robots, así que no se los lee: DataForSEO entrega los
// resultados de Amazon y los de Google Shopping, donde están los vendedores de eBay. Los dos traen
// ruido (Google Shopping, a veces casi sólo ruido), y lo descarta el mismo lector que identifica las
// piezas de acá: lo que no se sabe qué modelo es no entra.
//
// EN DOS TIEMPOS. La cola estándar cuesta la mitad y tarda hasta 45 minutos: una corrida pide y la
// siguiente recoge. Los pedidos quedan guardados apenas se pagan, así que un corte no pierde nada.
//
// Puro: sin red y sin base. Lo corre `sync_computadoras_eeuu.ts`.
import { readOffers, type OfferInput } from "./offers";
import { median, norm, round } from "./text";
import type { AbroadPrice, AbroadTask, AbroadTasks, BuildGrid, PartOffer, PartRole } from "./types";

/** Lo que entra en una caja chica y sale más barato afuera. Lo demás paga en flete lo que ahorra. */
export const ABROAD_ROLES: readonly PartRole[] = ["cpu", "gpu", "ram", "storage"];
/** Los modelos que arma la grilla se releen seguido; el resto, cada tanto. */
export const ABROAD_REFRESH_DAYS = { grid: 4, rest: 8 } as const;
/** Un precio que nadie volvió a leer en estos días se borra. */
export const ABROAD_KEEP_DAYS = 12;
/** Pedidos por corrida: con seis corridas por día alcanza para dar la vuelta sin ráfagas. */
export const ABROAD_MODELS_PER_RUN = 30;
export const ABROAD_MONTHLY_USD = 3;
/** Precio de lista de la cola estándar, para frenar antes de pasarse (el cobrado viene en la respuesta). */
export const ABROAD_TASK_USD = { google: 0.001, amazon: 0.0015 } as const;
/** Un pedido que no contestó en este tiempo se da por perdido. */
const PENDING_HOURS = 48;
/** Muy por debajo del resto de su grupo no es una oferta: es otra cosa con el mismo nombre. */
const CREDIBLE_SHARE = 0.55;
const MIN_OFFERS = 2;
/** Menos que esta parte de lo más barato de acá no es el modelo: es su ventilador o su caja, y todo el grupo miente a la vez. */
const LOCAL_FLOOR_SHARE = 0.3;

/** Lo que un título en inglés dice cuando no es la pieza sola, entera y de escritorio. */
const NOT_THE_PART = /\b(?:lots?(?: of)?|for parts|parts only|not working|as is|no core|broken|barebones?|combo|bundle|laptop|notebook|sodimm|so dimm|macbook|imac|mac mini|server|ecc|rdimm|lrdimm|gaming (?:pc|system|desktop)|prebuilt|fan|cooler only|heatsink|bracket|backplate|enclosure|adapter|docking|waterblock|water block|empty box|box only|cable)\b|^(?:with|for|fits?|compatible)\b/;
/** «with Wraith Stealth Cooler», «dual fan»: nombran lo que trae, no son otra cosa. */
const COMES_WITH = /\b(?:with|w|incl\w*|dual|triple|twin|single|\d)[\s-]+(?:[\w-]+\s+){0,3}(?:fans?|cooler|heatsink)\b/g;
const SECOND_HAND = /\b(?:used|renewed|refurbished|refurb|pre-?owned|open box|pulled?|tested)\b/;

/** «Desktop Processor» es un procesador, no una PC de escritorio («Desktop Computer with…» sí lo es); el estado ya se leyó aparte. */
const NOT_IN_TITLE = /\((?:renewed|refurbished)[^)]*\)|\bdesktop(?=\s+(?:cpu|processor|memory|ram)\b)/gi;

const daysBetween = (from: string, now: Date): number => (now.getTime() - Date.parse(from)) / 86_400_000;
const roleOf = (slug: string): PartRole => slug.split(":")[0] as PartRole;

/** Cómo se busca en inglés. eBay se nombra: es lo que hace que Google Shopping traiga sus avisos. */
export function abroadQuery(slug: string, label: string, source: AbroadTask["source"]): string {
  const role = roleOf(slug);
  const [, kind = "", size = ""] = slug.split(":");
  const capacity = (gb: number): string => (gb >= 1000 ? `${gb / 1000}TB` : gb === 512 ? "500GB" : `${gb}GB`);
  const what =
    role === "ram" ? `${kind.toUpperCase()} ${size}GB desktop memory UDIMM`
    : role === "storage" ? `${capacity(Number(size))} ${kind === "nvme" ? "NVMe M.2 SSD" : "2.5 SATA SSD"}`
    : `${label} ${role === "cpu" ? "processor" : "graphics card"}`;
  return source === "google" ? `ebay ${what}` : what;
}

export interface AbroadTarget {
  slug: string;
  label: string;
  inGrid: boolean;
}

/** Los modelos a preguntar, los que más se usan primero: los de la grilla y después los más ofrecidos. */
export function abroadTargets(offers: ReadonlyArray<Pick<PartOffer, "id" | "role" | "slug" | "label" | "facts">>, grid: BuildGrid | null): AbroadTarget[] {
  const byId = new Map(offers.map((offer) => [offer.id, offer]));
  const inGrid = new Set<string>();
  for (const build of grid?.builds ?? []) for (const part of build.parts) inGrid.add(byId.get(part.offer)?.slug ?? "");
  const counts = new Map<string, { label: string; n: number }>();
  for (const offer of offers) {
    if (!ABROAD_ROLES.includes(offer.role) || offer.facts?.sodimm || offer.facts?.driveType === "hdd") continue;
    const entry = counts.get(offer.slug) ?? { label: offer.label, n: 0 };
    entry.n++;
    counts.set(offer.slug, entry);
  }
  return [...counts.entries()]
    .map(([slug, { label, n }]) => ({ slug, label, n, inGrid: inGrid.has(slug) }))
    .sort((a, b) => Number(b.inGrid) - Number(a.inGrid) || b.n - a.n || a.slug.localeCompare(b.slug))
    .map(({ n: _n, ...target }) => target);
}

/** Lo que toca preguntar ahora: sin pedido en vuelo y con la última lectura vencida, lo más viejo primero. */
export function abroadDue(targets: readonly AbroadTarget[], tasks: Pick<AbroadTasks, "pending" | "asked">, now: Date, limit = ABROAD_MODELS_PER_RUN): AbroadTarget[] {
  const flying = new Set(tasks.pending.map((task) => task.slug));
  const age = (slug: string): number => (tasks.asked[slug] ? daysBetween(tasks.asked[slug], now) : Infinity);
  return targets
    .filter((target) => !flying.has(target.slug) && age(target.slug) >= ABROAD_REFRESH_DAYS[target.inGrid ? "grid" : "rest"])
    .map((target, index) => ({ target, index }))
    .sort((a, b) => Number(b.target.inGrid) - Number(a.target.inGrid) || age(b.target.slug) - age(a.target.slug) || a.index - b.index)
    .slice(0, limit)
    .map(({ target }) => target);
}

/** Los pedidos que todavía pueden contestar. */
export const abroadAlive = (pending: readonly AbroadTask[], now: Date): AbroadTask[] =>
  pending.filter((task) => daysBetween(task.at, now) * 24 < PENDING_HOURS);

interface RawResult {
  title?: string | null;
  price?: number | null;
  price_from?: number | null;
  currency?: string | null;
  seller?: string | null;
  data_asin?: string | null;
  image_url?: string | null;
}

const ebaySearch = (label: string): string => `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(label)}&LH_BIN=1&_sop=15`;

/**
 * Los precios que salen de una respuesta: uno por modelo, tienda y estado. Una respuesta trae también
 * modelos vecinos (pedir un 5600X trae el 5700X), y también valen.
 *
 * Amazon enlaza el producto exacto, así que vale el más barato creíble. eBay enlaza la búsqueda (Google
 * no da la dirección del aviso), así que vale el primer cuarto de sus precios: uno que se consigue.
 */
export function readAbroadResults(items: readonly RawResult[], source: AbroadTask["source"], day: string, wanted: ReadonlyMap<string, string>): AbroadPrice[] {
  const inputs: OfferInput[] = [];
  items.forEach((item, index) => {
    const price = item.price ?? item.price_from ?? 0;
    const title = String(item.title ?? "");
    const plain = norm(title);
    const ebay = /^ebay\b/i.test(item.seller ?? "");
    if (!(price > 0) || (item.currency && item.currency !== "USD") || !title) return;
    if (source === "google" ? !ebay : !item.data_asin) return;
    if (NOT_THE_PART.test(plain.replace(COMES_WITH, " "))) return;
    inputs.push({
      id: `us:${index}`,
      source: "store",
      sellerId: source,
      sellerName: null,
      title: title.replace(NOT_IN_TITLE, " ").replace(/\s+/g, " "),
      url: source === "amazon" ? `https://www.amazon.com/dp/${item.data_asin}` : "https://www.ebay.com/",
      image: source === "amazon" ? (item.image_url ?? null) : null,
      price,
      currency: "USD",
      condition: SECOND_HAND.test(plain) ? "used" : "new",
      category: null,
      day,
    });
  });
  const groups = new Map<string, PartOffer[]>();
  for (const offer of readOffers(inputs, 1).offers) {
    // La placa con su memoria y la placa a secas son dos modelos para quien arma: cuenta en las dos.
    for (const slug of offer.slugs) {
      if (!wanted.has(slug)) continue;
      // En eBay «nuevo» no se puede afirmar: el título casi nunca dice que es usado.
      const key = `${slug}|${source === "google" ? "used" : offer.condition}`;
      groups.set(key, [...(groups.get(key) ?? []), offer]);
    }
  }
  const out: AbroadPrice[] = [];
  for (const [key, group] of groups) {
    const [slug, condition] = key.split("|") as [string, "new" | "used"];
    const typical = median(group.map((offer) => offer.priceUsd));
    const credible = group.filter((offer) => offer.priceUsd >= typical * CREDIBLE_SHARE).sort((a, b) => a.priceUsd - b.priceUsd);
    if (credible.length < MIN_OFFERS) continue;
    const pick = credible[source === "google" ? Math.floor((credible.length - 1) / 4) : 0]!;
    const label = wanted.get(slug)!;
    out.push({
      slug,
      role: roleOf(slug),
      label,
      store: source === "google" ? "ebay" : "amazon",
      condition,
      usd: round(pick.priceUsd),
      medianUsd: round(typical),
      n: credible.length,
      title: pick.title,
      url: source === "google" ? ebaySearch(label) : pick.url,
      image: pick.image,
      day,
    });
  }
  return out;
}

/** Saca lo que cuesta allá una fracción de lo más barato que se consigue acá del mismo modelo, en cualquier estado. */
export function credibleAbroad(prices: readonly AbroadPrice[], offers: ReadonlyArray<Pick<PartOffer, "slugs" | "priceUsd" | "credible" | "currencyInferred">>): AbroadPrice[] {
  const cheapest = new Map<string, number>();
  for (const offer of offers) {
    if (!offer.credible || offer.currencyInferred) continue;
    for (const slug of offer.slugs) cheapest.set(slug, Math.min(cheapest.get(slug) ?? Infinity, offer.priceUsd));
  }
  return prices.filter((price) => price.usd >= (cheapest.get(price.slug) ?? 0) * LOCAL_FLOOR_SHARE);
}

/** Lo nuevo pisa lo guardado de la misma clave si es de un día posterior o tiene más muestra; lo vencido sale. */
export function mergeAbroad(stored: readonly AbroadPrice[], read: readonly AbroadPrice[], now: Date): AbroadPrice[] {
  const cut = new Date(now.getTime() - ABROAD_KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const out = new Map<string, AbroadPrice>();
  for (const row of [...stored, ...read]) {
    if (row.day < cut) continue;
    const key = `${row.slug}|${row.store}|${row.condition}`;
    const before = out.get(key);
    if (!before || row.day > before.day || row.n >= before.n) out.set(key, row);
  }
  return [...out.values()].sort((a, b) => a.slug.localeCompare(b.slug) || a.usd - b.usd);
}
