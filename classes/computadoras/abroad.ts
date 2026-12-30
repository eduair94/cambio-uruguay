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
import { partIdentityOf } from "./parts";
import { readComputerSpecs } from "./specs";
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
/** Con 327 modelos (24/12/2026) una vuelta completa a este ritmo cuesta ~US$ 3,9 por mes. */
export const ABROAD_MONTHLY_USD = 5;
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
const SECOND_HAND = /\b(?:used|renewed|refurbished|refurb|recertified|pre-?owned|open box|pulled?|tested)\b/;

/** «Desktop Processor» es un procesador, no una PC de escritorio («Desktop Computer with…» sí lo es); el estado ya se leyó aparte. */
const NOT_IN_TITLE = /^buy refurbished\b|\((?:renewed|refurbished)[^)]*\)|\bdesktop(?=\s+(?:cpu|processor|memory|ram)\b)/gi;

/**
 * Tiendas de EE.UU. que venden usado o reacondicionado, además de eBay. De cualquier otra vale lo que
 * lo dice en el título. Whatnot no está: es de subastas, y su precio es la puja del momento.
 */
const SECOND_HAND_SHOP = /^(?:itsworthmore|mercari|swappa|back ?market|jawa|pawn america|tekrefurbs|techbuyer)\b/i;
const AUCTIONS = /^whatnot\b/i;
/** «Newegg.com - soft_9» y «mercari.com»: la tienda, sin quién vende adentro. */
const shopName = (seller: string): string => {
  const name = seller.split(" - ")[0]!.replace(/\.com$/i, "").trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
};

const daysBetween = (from: string, now: Date): number => (now.getTime() - Date.parse(from)) / 86_400_000;
const roleOf = (slug: string): PartRole => slug.split(":")[0] as PartRole;

/** En qué se busca: `refurbished` también es Google Shopping, y trae las tiendas de usados que no son eBay. */
export type AbroadSearch = AbroadTask["source"] | "refurbished";

/** Cómo se busca en inglés. eBay se nombra: es lo que hace que Google Shopping traiga sus avisos. */
export function abroadQuery(slug: string, label: string, search: AbroadSearch): string {
  const role = roleOf(slug);
  const [, kind = "", size = ""] = slug.split(":");
  const capacity = (gb: number): string => (gb >= 1000 ? `${gb / 1000}TB` : gb === 512 ? "500GB" : `${gb}GB`);
  const what =
    role === "ram" ? `${kind.toUpperCase()} ${size}GB desktop memory UDIMM`
    : role === "storage" ? `${capacity(Number(size))} ${kind === "nvme" ? "NVMe M.2 SSD" : "2.5 SATA SSD"}`
    : `${label} ${role === "cpu" ? "processor" : "graphics card"}`;
  return search === "amazon" ? what : `${search === "google" ? "ebay" : "refurbished"} ${what}`;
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

/** Las preguntas de una corrida. Las otras tiendas de usados, sólo por lo que arma la grilla: tienen poco más. */
export const abroadSearches = (due: readonly AbroadTarget[]): { search: AbroadSearch; targets: AbroadTarget[] }[] => [
  { search: "amazon", targets: [...due] },
  { search: "google", targets: [...due] },
  { search: "refurbished", targets: due.filter((target) => target.inGrid && ["cpu", "gpu"].includes(roleOf(target.slug))) },
];

const shopSearch = (shop: string, label: string): string => `https://www.google.com/search?q=${encodeURIComponent(`${shop} ${label}`)}`;
const ebaySearch = (label: string): string => `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(label)}&LH_BIN=1&_sop=15`;

/**
 * De los precios creíbles de una tienda (de menor a mayor), los suyos y el que se publica. Un solo aviso
 * se vende y deja un precio que no existe, así que hacen falta dos; entre las otras tiendas, los dos en
 * la misma, y gana la más barata.
 */
function bestShop(offers: readonly PartOffer[], store: AbroadPrice["store"]): { own: PartOffer[]; pick: PartOffer | undefined } {
  const shops = store === "other" ? [...new Set(offers.map((offer) => offer.sellerName))].map((name) => offers.filter((offer) => offer.sellerName === name)) : [[...offers]];
  return shops
    .filter((own) => own.length >= MIN_OFFERS)
    .map((own) => ({ own, pick: own[store === "amazon" ? 0 : Math.floor((own.length - 1) / 4)] }))
    .sort((a, b) => a.pick!.priceUsd - b.pick!.priceUsd)[0] ?? { own: [], pick: undefined };
}

/**
 * Los precios que salen de una respuesta: uno por modelo, tienda y estado. Una respuesta trae también
 * modelos vecinos (pedir un 5600X trae el 5700X), y también valen.
 *
 * Amazon enlaza el producto exacto, así que vale el más barato creíble. Las demás enlazan la búsqueda
 * (Google no da la dirección del aviso), así que vale el primer cuarto de sus precios: uno que se
 * consigue. Qué precio es creíble lo dicen todos los usados del modelo juntos, los de eBay y los demás.
 */
export function readAbroadResults(items: readonly RawResult[], source: AbroadTask["source"], day: string, wanted: ReadonlyMap<string, string>): AbroadPrice[] {
  const inputs: OfferInput[] = [];
  items.forEach((item, index) => {
    const price = item.price ?? item.price_from ?? 0;
    const title = String(item.title ?? "");
    const plain = norm(title);
    const seller = item.seller ?? "";
    const ebay = /^ebay\b/i.test(seller);
    if (!(price > 0) || (item.currency && item.currency !== "USD") || !title) return;
    if (source === "amazon" ? !item.data_asin : !ebay && (!seller || AUCTIONS.test(seller) || !(SECOND_HAND.test(plain) || SECOND_HAND_SHOP.test(seller)))) return;
    if (NOT_THE_PART.test(plain.replace(COMES_WITH, " "))) return;
    inputs.push({
      id: `us:${index}`,
      source: "store",
      sellerId: source === "amazon" ? "amazon" : ebay ? "ebay" : "other",
      sellerName: seller ? shopName(seller) : null,
      title: title.replace(NOT_IN_TITLE, " ").replace(/\s+/g, " ").trim(),
      url: source === "amazon" ? `https://www.amazon.com/dp/${item.data_asin}` : "https://www.google.com/",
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
    const label = wanted.get(slug)!;
    for (const store of ["amazon", "ebay", "other"] as const) {
      const { own, pick } = bestShop(credible.filter((offer) => offer.sellerId === store), store);
      if (!pick) continue;
      const seller = store === "other" ? pick.sellerName! : null;
      out.push({
        slug,
        role: roleOf(slug),
        label,
        store,
        condition,
        usd: round(pick.priceUsd),
        medianUsd: round(median(own.map((offer) => offer.priceUsd))),
        n: own.length,
        title: pick.title,
        url: store === "amazon" ? pick.url : seller ? shopSearch(seller, label) : ebaySearch(label),
        image: pick.image,
        day,
        ...(seller ? { seller } : {}),
      });
    }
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

/** ¿El título guardado sigue siendo de ese modelo con las reglas de hoy? Si no, un aviso mal leído dura hasta la relectura. */
const stillThatPart = ({ slug, title }: AbroadPrice): boolean => partIdentityOf(readComputerSpecs({ title }), title).some((identity) => identity.slug === slug);

/** Lo nuevo pisa lo guardado de la misma clave si es de un día posterior o tiene más muestra; lo vencido y lo mal leído salen. */
export function mergeAbroad(stored: readonly AbroadPrice[], read: readonly AbroadPrice[], now: Date): AbroadPrice[] {
  const cut = new Date(now.getTime() - ABROAD_KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
  const out = new Map<string, AbroadPrice>();
  for (const row of [...stored.filter(stillThatPart), ...read]) {
    if (row.day < cut) continue;
    const key = `${row.slug}|${row.store}|${row.condition}`;
    const before = out.get(key);
    if (!before || row.day > before.day || row.n >= before.n) out.set(key, row);
  }
  return [...out.values()].sort((a, b) => a.slug.localeCompare(b.slug) || a.usd - b.usd);
}
