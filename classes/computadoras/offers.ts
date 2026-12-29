// Las ofertas de piezas, una por una: de tiendas, de Mercado Libre y de Marketplace, nuevas y usadas,
// en una sola forma. Hasta el 23/12/2026 el job las leía todos los días para sacar una mediana y las
// tiraba; son lo que lista `/componentes-pc-uruguay` y con lo que se arma `/armar-pc-uruguay`.
import { publicTitle } from "../publicText";
import type { RetailListing } from "../retail/types";
import type { ReadListing } from "./catalog";
import { boardRamType, boardSupportOf } from "./compat";
import { coolerLevelFor, coolerOf, includesCooler } from "./coolers";
import { isBareCase, partIdentityOf, psuFor } from "./parts";
import { cpuIndexOf, gpuIndexOf, integratedIndexOf } from "./performance";
import { PART_CATEGORY } from "./sources/catalogs";
import { readComputerSpecs } from "./specs";
import { norm, round } from "./text";
import { isMachineKind, type ComputerCatalogRow, type ComputerSpecs, type PartObservation, type PartOffer, type PartOfferFacts, type PartRole, type RawComputerListing } from "./types";

/** Lo que un lector sabe de una oferta antes de identificar la pieza. */
export interface OfferInput {
  id: string;
  source: PartOffer["source"];
  sellerId: string;
  sellerName: string | null;
  title: string;
  url: string;
  image: string | null;
  price: number;
  currency: "UYU" | "USD";
  condition: "new" | "used";
  /** Categoría de Mercado Libre, o la que declaró la tienda. */
  category: string | null;
  day: string;
}

const CASE_CATEGORY = "MLU1696";
const COOLER_CATEGORY = "MLU2676";
/** Una clave de URL: `store:gamer:CAR8400F` → `gamer-car8400f`. */
export const offerId = (raw: string): string =>
  raw
    .replace(/^store:/, "")
    .normalize("NFD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 90);

type Identity = ReturnType<typeof partIdentityOf>[number];

const PROCESSOR = /\b(?:ryzen|threadripper|core\s*(?:ultra|i?\d)|i[3579][\s-]?\d{3,5}|celeron|pentium)\b/;
const GRAPHICS = /\b(?:rtx|gtx|rx\s?\d{3,4})\b/;
/** Lo que delata que el aviso no es esa pieza sola: una máquina entera, un kit o una pieza de servidor. */
const NOT_ALONE: Partial<Record<PartRole, RegExp>> = {
  cpu: new RegExp(`${GRAPHICS.source}|\\bddr\\d|\\b(?:mac|macbook|imac|apple|monitor|mother(?:board)?|placa madre|m5a\\d+)\\b|\\+(?!.*(?:cooler|disipador|wraith))`),
  gpu: new RegExp(`${PROCESSOR.source}|\\b(?:legion|notebook|laptop|aorus master 1\\d|externas?|e-?gpu|gaming box|thunderbolt|xg mobile|pack|\\d+\\s?tb|bloque|\\w*block)\\b|\\bventilador(?:es)? (?:de|para) (?!\\d)`),
  motherboard: new RegExp(`${PROCESSOR.source}|\\bkit\\b|\\s\\+\\s|\\b\\d{3,4}\\s?w\\b`),
  // «Mother B760M DDR4 4 DIMM Socket» se leía como una memoria de 4 GB, y un hub USB como una fuente.
  ram: /\b(?:mother(?:board)?|(?:placa|tarjeta) madre|r-?\s?dimm|registered|servidor(?:es)?|server|ecc)\b/,
  storage: /\b(?:lff|sff|sas|servidor(?:es)?)\b/,
  psu: /^(?!.*\b(?:fuente|psu|power supply)\b)|\b(?:concentrador|hub|bundle|controlador|switch|router|notebook|servidor(?:es)?|rack|redundante)\b/,
};
const TO_REPAIR = /\b(?:repuestos?|reparar|no (?:anda|funciona|enciende|da video)|fall(?:a|ado|ada)|leer (?:la )?desc\w*)\b/;

/** ¿El título es de esa pieza sola y entera? Lo que no, no sirve para armar. */
export function isSinglePart(title: string, role: PartRole): boolean {
  const full = norm(title);
  // «Mother B550 compatible con Ryzen 5000» nombra al procesador que acepta, no uno que venga.
  const t = role === "motherboard" ? full.replace(/\b(?:compatible|soporta|para)\b.*/, " ") : full;
  return !TO_REPAIR.test(full) && !NOT_ALONE[role]?.test(t);
}

/** Los datos que deciden si la pieza entra en una PC, y con qué. */
function factsOf(specs: ComputerSpecs, title: string, identity: Identity, used: boolean): PartOfferFacts {
  const facts: PartOfferFacts = {};
  if (specs.kind === "cpu" && specs.cpu) {
    const support = boardSupportOf(specs.cpu);
    facts.socket = specs.cpu.socket;
    facts.year = specs.cpu.year;
    facts.brand = specs.cpu.brand;
    facts.chipsets = support?.chipsets ?? [];
    facts.biosChipsets = support?.biosChipsets ?? [];
    facts.graphics = integratedIndexOf(specs.cpu);
    facts.coolerIncluded = includesCooler(specs.cpu, title, used);
    facts.coolerLevel = coolerLevelFor(specs.cpu);
  } else if (specs.kind === "gpu" && specs.gpu) {
    facts.vramGb = specs.gpu.vramGb;
    facts.year = specs.gpu.year;
    facts.brand = specs.gpu.brand;
    facts.needsWatts = psuFor(specs.gpu);
  } else if (specs.kind === "ram") {
    facts.ramType = specs.ramType;
    facts.gb = specs.ramGb;
    facts.sodimm = identity.slug.includes("-sodimm:");
  } else if (specs.kind === "storage") {
    facts.driveType = specs.storage[0]?.type ?? null;
    facts.gb = specs.storage[0]?.gb ?? null;
  } else if (specs.kind === "motherboard") {
    facts.socket = identity.facts.socket;
    facts.chipset = specs.chipset;
    facts.ramType = boardRamType(title, specs.chipset);
  } else if (specs.kind === "psu") {
    facts.watts = specs.psuWatts;
    facts.certified = /\b80\s*(?:\+|plus)|\b(?:bronze|bronce|gold|silver|platinum|platino|titanium)\b/.test(norm(title));
  }
  return facts;
}

const scoreOf = (specs: ComputerSpecs): number | null =>
  specs.kind === "cpu" && specs.cpu ? cpuIndexOf(specs.cpu) : specs.kind === "gpu" && specs.gpu ? gpuIndexOf(specs.gpu) : null;

function offerOf(input: OfferInput, main: Identity, identities: readonly Identity[], specs: ComputerSpecs | null, usdUyu: number): PartOffer {
  return {
    id: offerId(input.id),
    source: input.source,
    sellerId: input.sellerId,
    sellerName: input.sellerName,
    role: main.role,
    slug: main.slug,
    slugs: identities.map((identity) => identity.slug),
    label: main.role === "case" ? "Gabinete" : main.label,
    title: publicTitle(input.title).slice(0, 200),
    url: input.url,
    image: input.image,
    condition: input.condition,
    price: input.price,
    currency: input.currency,
    priceUsd: round(input.currency === "USD" ? input.price : input.price / usdUyu),
    priceUyu: Math.round(input.currency === "UYU" ? input.price : input.price * usdUyu),
    currencyInferred: false,
    facts: specs ? factsOf(specs, input.title, main, input.condition === "used") : main.role === "cooler" ? { coolerLevel: coolerOf(input.title, true)?.level ?? null } : {},
    score: specs ? scoreOf(specs) : null,
    credible: false,
    medianUsd: null,
    belowPct: null,
    department: null,
    listing: null,
    firstSeen: input.day,
    lastSeen: input.day,
  };
}

/**
 * Las ofertas con pieza identificada (lo que no se sabe qué es no entra) y las observaciones de
 * precio que salen de las nuevas: una por identidad, la placa con su memoria y la placa a secas.
 */
export function readOffers(inputs: readonly OfferInput[], usdUyu: number): { offers: PartOffer[]; observations: PartObservation[] } {
  const offers = new Map<string, PartOffer>();
  const observations: PartObservation[] = [];
  for (const input of inputs) {
    if (!(input.price > 0) || !/^https?:\/\//.test(input.url)) continue;
    const known = input.category === CASE_CATEGORY;
    const cooler = known ? null : input.category === COOLER_CATEGORY ? coolerOf(input.title, input.source === "store") : input.category ? null : coolerOf(input.title);
    let identities: ReturnType<typeof partIdentityOf>;
    let specs: ComputerSpecs | null = null;
    if (input.category === COOLER_CATEGORY && !cooler) continue;
    if (cooler) {
      identities = [{ slug: cooler.slug, role: "cooler", label: cooler.label, facts: {} }];
    } else if (known || (!input.category && isBareCase(input.title))) {
      if (!isBareCase(input.title, known)) continue;
      identities = [{ slug: "case:basico", role: "case", label: "Gabinete básico", facts: {} }];
    } else {
      specs = readComputerSpecs({ title: input.title, mlCategory: input.category });
      if (!specs.kind || isMachineKind(specs.kind) || specs.kind === "combo" || specs.faults.length) continue;
      identities = partIdentityOf(specs, input.title);
    }
    const main = identities[0];
    if (!main || !isSinglePart(input.title, main.role)) continue;
    const row = offerOf(input, main, identities, specs, usdUyu);
    offers.set(row.id, row);
    if (input.condition !== "new") continue;
    // La mediana usa el precio sin redondear, igual que antes de guardar las ofertas.
    const priceUsd = input.currency === "USD" ? input.price : input.price / usdUyu;
    for (const identity of identities) observations.push({ ...identity, condition: "new", priceUsd, sellerId: input.sellerId, title: input.title, url: input.url, image: input.image });
  }
  return { offers: [...offers.values()], observations };
}

export const offerInputFromMl = (row: RawComputerListing): OfferInput => ({
  id: row.slug,
  source: "mercadolibre",
  sellerId: row.sellerId ?? row.slug,
  sellerName: null,
  title: row.title,
  url: row.url,
  image: row.image,
  price: row.price,
  currency: row.currency,
  condition: "new",
  category: row.category,
  day: row.lastSeen,
});

export const offerInputFromStore = (listing: RetailListing, day: string): OfferInput => ({
  id: listing.listingId,
  source: "store",
  sellerId: `store:${listing.sellerKey}`,
  sellerName: listing.sellerName,
  title: listing.title,
  url: listing.url,
  image: listing.image,
  price: listing.price,
  currency: listing.currency,
  condition: listing.condition === "used" || listing.condition === "refurbished" || /\b(?:usad[oa]|reacondicionad[oa]|refurbished)\b/.test(norm(listing.title)) ? "used" : "new",
  category: listing.attributes[PART_CATEGORY] ?? null,
  day,
});

/**
 * Los avisos de piezas sueltas del directorio como ofertas usadas: su precio es el de la fila
 * publicada (con la moneda ya resuelta) y llevan a su ficha en el sitio. Uno con una falla declarada
 * no es una pieza para armar nada.
 */
export function usedOffersFrom(read: readonly ReadListing[], rows: readonly ComputerCatalogRow[]): PartOffer[] {
  const published = new Map(rows.filter((row) => row.kindGroup === "part" && row.kind !== "combo" && !row.faults.length).map((row) => [row.slug, row]));
  const out: PartOffer[] = [];
  for (const { raw, specs } of read) {
    const row = published.get(raw.slug);
    if (!row || specs.condition === "new") continue;
    const identities = partIdentityOf(specs, raw.title);
    const main = identities[0];
    if (!main || !isSinglePart(raw.title, main.role)) continue;
    out.push({
      id: offerId(raw.slug),
      source: raw.source,
      sellerId: raw.sellerId ?? raw.slug,
      sellerName: null,
      role: main.role,
      slug: main.slug,
      slugs: identities.map((identity) => identity.slug),
      label: main.label,
      title: row.title,
      url: row.url,
      image: row.image,
      condition: "used",
      price: row.price,
      currency: row.currency,
      priceUsd: row.priceUsd,
      priceUyu: row.priceUyu,
      currencyInferred: row.currencyInferred,
      facts: factsOf(specs, raw.title, main, true),
      score: scoreOf(specs),
      credible: false,
      medianUsd: null,
      belowPct: null,
      department: row.department,
      listing: row.slug,
      firstSeen: row.firstSeen,
      lastSeen: row.lastSeen,
    });
  }
  return out;
}

/** Cuántos días vale una oferta nueva que no se volvió a ver. */
export const OFFER_KEEP_DAYS = { store: 4, mercadolibre: 2 } as const;

/**
 * Lo de hoy más lo guardado que todavía vale: una tienda que contestó se renueva entera (lo que ya
 * no lista se vendió), la que no contestó conserva lo suyo unos días con su fecha, y Mercado Libre
 * dos días, porque su búsqueda no devuelve siempre los mismos avisos.
 */
export function mergeOffers(today: readonly PartOffer[], stored: readonly PartOffer[], input: { okSellers: ReadonlySet<string>; now: Date }): PartOffer[] {
  const cut = (days: number): string => new Date(input.now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const before = new Map(stored.map((offer) => [offer.id, offer]));
  const out = new Map<string, PartOffer>();
  for (const offer of stored) {
    // Lo guardado pasa por la regla de hoy: si no, un aviso mal leído sigue días en la lista.
    if (offer.source === "facebook" || offer.listing || !isSinglePart(offer.title, offer.role)) continue;
    const keep = offer.source === "store" ? !input.okSellers.has(offer.sellerId) && offer.lastSeen >= cut(OFFER_KEEP_DAYS.store) : offer.lastSeen >= cut(OFFER_KEEP_DAYS.mercadolibre);
    if (keep) out.set(offer.id, offer);
  }
  for (const offer of today) out.set(offer.id, { ...offer, firstSeen: before.get(offer.id)?.firstSeen ?? offer.firstSeen });
  return [...out.values()];
}

/** Si entre lo guardado queda alguna oferta nueva que todavía valga: sin una no se arma ninguna PC. */
export function hasFreshNewOffers(stored: readonly PartOffer[], now: Date): boolean {
  return mergeOffers([], stored, { okSellers: new Set(), now }).some((offer) => offer.condition === "new");
}
