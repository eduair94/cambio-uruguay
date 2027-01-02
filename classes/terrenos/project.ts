import { landAdvertFacts } from "../advertfacts";
import { publicAdvertiserFields } from "../rentals/advertiser";
import { rentalDescription } from "../rentals/details";
import { flatten } from "../rentals/normalize";
import { HECTARE } from "./area";
import { landConditions, landFacts, landUnavailable } from "./facts";
import { readLand } from "./price";
import { plain } from "./text";
import type { LandKind, LandPricePoint, LandPriceRefusal, LandReading, LandRow } from "./types";

/** Days an advert stays published after the last time its portal showed it. */
export const LAND_FRESH_DAYS = 10;
const DAY = 86_400_000;

export interface LandStored {
  listing: LandReading;
  firstSeen: string;
  /** Every price read, oldest first, in the advert's own currency. */
  prices: Array<{ day: string; amount: number; currency: "USD" | "UYU" }>;
}

export type LandRefusal = LandPriceRefusal | "stale" | "unread" | "unavailable" | "not_land";
export const landKey = (id: string): string => id.toLowerCase().replace(":", "-");

const BUILT = "(?:casa|casita|cabana|chalet|vivienda|galpon|monoambiente|rancho|construccion|edificacion)";
const BUILDING = new RegExp([
  `\\b${BUILT}(?:es|s)?\\s+(?:principal|existentes?|antiguas?|precarias?|a (?:reciclar|refaccionar|terminar|demoler)|para (?:reciclar|refaccionar|terminar|demoler)|de (?:aprox\\w*\\s+|unos\\s+)?\\d+(?:[.,]\\d+)?\\s*(?:m2|m²|mts|mt2|metros|dormitorios?|dorm))`,
  `\\b(?:con|posee|tiene|incluye|hay)\\s+(?:(?:(?:una?|gran|pequen[ao])\\s+)?(?:casa|casita|cabana|chalet|galpon|monoambiente|rancho|construccion|edificacion)|(?:dos|tres|\\d)\\s+(?:casa|cabana|chalet|galpon|monoambiente|rancho|construccion|edificacion)(?:es|s))\\b(?!\\s+(?:inmediata|permitida|sustentable|en altura|en seco|tradicional|de calidad|de campo|cercana|vecina|lindera))`,
  "\\b(?:con|posee|tiene|incluye|hay)\\s+una\\s+(?:pequena\\s+)?vivienda\\b", "\\bterreno con mejoras\\b", "\\bcasa (?:y|\\+) (?:terreno|campo)\\b",
].join("|"), "g");
const BUILDING_DENIED = /\b(?:sin|ideal|apt[oa]s?|para|proyectos?|permisos?|permiten?|permitid[oa]|posibilidad|capacidad|potencial|habilitad[oa]|autorizad[oa]|minim[oa]|maxim[oa]|construir|futur[oa]|rodead[oa])\b[^.\n]{0,40}$/;

/**
 * The built surface of the portal's form, when it is one: InfoCasas fills that field with the lot's
 * own surface in most of the land adverts (1,700 of 1,873 measured on 2026-12-26).
 */
export function builtSurface(built: number | null, ...lands: Array<number | null | undefined>): number | null {
  if (built === null || built < 10) return null;
  return lands.some(land => land && built > land * 0.85 && built < land * 1.15) ? null : built;
}

/** Something stands on the land, by the portal's field or by the seller's own words. */
export function hasBuilding(listing: Pick<LandReading, "title" | "description">, builtM2: number | null): boolean {
  if (builtM2) return true;
  const text = plain(`${listing.title}\n${listing.description}`);
  for (const match of text.matchAll(BUILDING)) {
    if (!BUILDING_DENIED.test(text.slice(Math.max(0, (match.index ?? 0) - 45), match.index ?? 0))) return true;
  }
  return false;
}

/** The portals mix them: a five-hectare "chacra" sits among the lots and an 8.000 m² lot among the farms. */
export function landKind(rural: boolean, title: string, m2: number | null): LandKind {
  const text = plain(title);
  if (/\b(?:campos?|estancia|establecimiento (?:agricola|ganadero|rural|agropecuario|forestal))\b/.test(text) && !/\b(?:chacras?|barrio|club) (?:de )?campo\b|\bclub de campo\b/.test(text)) {
    if (m2 === null ? rural : m2 >= 10 * HECTARE) return "campo";
  }
  if (rural) return m2 !== null && m2 >= 100 * HECTARE ? "campo" : "chacra";
  return /\bchacras?\b/.test(text) && m2 !== null && m2 >= HECTARE ? "chacra" : "terreno";
}

/** Words an address can have without saying where the land is. */
const NO_ADDRESS = new Set("sin direccion calle desconocida s n sn nro numero camino vecinal ruta km departamento de del la el y uruguay".split(" "));
/**
 * The address without what an agency types to get past the form ("Sin dirección", "Ref: 41826 - Golf"),
 * and "" when what is left only repeats the place the advert already names.
 */
export function landAddress(address: string, ...places: string[]): string {
  const text = address.replace(/^ref(?:erencia)?\.?\s*:?\s*\d+\s*-?\s*/i, "").replace(/^[\s,.-]+|[\s,.-]+$/g, "");
  const words = (value: string) => plain(value).match(/[a-z0-9]+/g) ?? [];
  if (/\b(?:ruta|calle|camino|km)\s+\d/.test(plain(text))) return text;
  const known = new Set(places.flatMap(words));
  return words(text).some(word => /[a-z]/.test(word) && !NO_ADDRESS.has(word) && !known.has(word)) ? text : "";
}

const NOT_LAND = /^(?:(?:venta|vendo|se vende|en venta|oportunidad|excelente|hermos[oa]|importante)\s+(?:de\s+)?)?(?:apartamento|apto|monoambiente|local comercial|oficina|edificio|cochera|garaje|hotel|llave)\b/;

/** Prices of the same advert in dollars, one point per change. */
function history(prices: LandStored["prices"], current: number, basis: "total" | "per_hectare", amount: number, usdUyu: number): LandPricePoint[] {
  // A price per hectare becomes the whole land's with the same factor for every point.
  const factor = basis === "per_hectare" && amount > 0 ? current / amount : 1;
  const points: LandPricePoint[] = [];
  for (const point of prices) {
    const usd = Math.round((point.currency === "USD" ? point.amount : point.amount / usdUyu) * factor);
    if (points.at(-1)?.usd !== usd) points.push({ day: point.day, usd });
  }
  return points.slice(-20);
}

/**
 * The public row of an advert, before comparing it with the rest. Every field is written here by
 * name, from the advert alone; a refusal says why the advert is not published.
 */
export function landRow(stored: LandStored, now: string, usdUyu: number): LandRow | LandRefusal {
  const { listing } = stored;
  const age = Date.parse(now) - Date.parse(listing.lastSeen);
  if (!(age <= LAND_FRESH_DAYS * DAY)) return "stale";
  if (listing.source === "casasweb" && !listing.detailReadAt) return "unread";
  if (landUnavailable(listing.title, listing.description)) return "unavailable";
  if (NOT_LAND.test(plain(listing.title))) return "not_land";
  const { title, description, amount, currency, declared } = listing;
  const { area, price } = readLand({ kind: listing.rural ? "chacra" : "terreno", amount, currency, usdUyu, declared, title, description });
  if (typeof price === "string") return price;
  const facts = landFacts(title, description), { portal } = listing;
  const builtM2 = builtSurface(listing.builtM2, declared, area?.m2), building = hasBuilding(listing, builtM2);
  const points = history(stored.prices, price.usd, price.basis, amount, usdUyu);
  // An exchange rate moves a price in pesos every day; only the seller's own changes count as a cut.
  const before = currency === "USD" && stored.prices.every(point => point.currency === "USD") ? points.at(-2) : undefined;
  const last = points.at(-1);
  const firstDay = stored.firstSeen.slice(0, 10);
  // The permission to publish an agency's phone (docs/app/PROPERTY_ADVERTISERS.md) is for homes: a land's row has none.
  const { publicContact: _contact, ...advertiser } = publicAdvertiserFields(listing.advertiser, { source: listing.source, url: listing.url, sellerType: listing.advertiser.sellerType, now });
  const publishedAt = listing.publishedAt && listing.publishedAt <= listing.lastSeen.slice(0, 10) ? listing.publishedAt : null;
  return {
    key: landKey(listing.id), source: listing.source, url: listing.url, title, description,
    image: listing.images[0] ?? null, images: listing.images, videoId: listing.videoId ?? null,
    kind: landKind(listing.rural, title, area?.m2 ?? null), price, area,
    usdM2: area ? Number((price.usd / area.m2).toPrecision(4)) : null,
    building: building || null, builtM2,
    department: listing.department, place: listing.place, within: listing.area, zone: null, zones: [], titlePlace: null,
    address: landAddress(listing.address, listing.place, listing.area, listing.department),
    geo: listing.geo ? { ...listing.geo, precision: "approximate" } : null,
    sellerName: rentalDescription(listing.sellerName, 160).replace(/\s+/g, " "), sellerType: listing.advertiser.sellerType,
    ...advertiser,
    facts: {
      ...facts,
      financing: facts.financing ?? portal.financing, swap: facts.swap ?? portal.swap, seaView: facts.seaView ?? portal.seaView,
      sea: facts.sea ?? portal.sea, frontM: facts.frontM ?? portal.frontM, heightM: facts.heightM ?? portal.heightM,
    },
    advert: landAdvertFacts(title, description, { priceUsd: price.usd, currency, usdUyu }),
    conditions: landConditions(title, description),
    publishedAt, firstSeen: stored.firstSeen, freshAt: publishedAt ?? firstDay, lastSeen: listing.lastSeen,
    history: points,
    cut: before && last && last.usd < before.usd * 0.995 && last.usd > before.usd * 0.4
      ? { fromUsd: before.usd, day: last.day, pct: Math.round(100 * (1 - last.usd / before.usd)) } : null,
    twins: [], repeated: null, soil: null, compare: null, rent: null, growth: null, opportunity: null, rank: 0,
  };
}

/** Independence between comparables: two adverts of one agency are one opinion about the price. */
export const sellerOf = (listing: Pick<LandReading, "sellerKey" | "sellerName" | "id">): string =>
  flatten(listing.sellerName).replace(/\b(?:inmobiliaria|propiedades|negocios inmobiliarios|real estate|bienes raices)\b/g, "").trim() || listing.sellerKey || listing.id;
