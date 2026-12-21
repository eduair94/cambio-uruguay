// De lo que leyó una fuente (`RawPart`) a la fila que se publica: qué pieza es, para qué autos del
// directorio sirve, de qué años y a cuánto. El auto se identifica con el MISMO diccionario que
// /autos-usados-uruguay (classes/autos/catalog/), así una óptica de Gil y un Corsa en venta comparten
// `marketSlug` y se enlazan solos.
import { createHash } from "node:crypto";
import { matchPartModels } from "../autos/catalog/match";
import type { CarDictionary } from "../autos/catalog/dictionary";
import { cleanPublicText, fold, slugify } from "../autos/normalize";
import { partYearRange } from "../autos/repuestosYears";
import { classifyPart } from "./pieces";
import type { CarPartListing, PartSource, RawPart } from "./types";

export interface PartContext {
  dictionary: CarDictionary;
  usdUyu: number;
  maxYear: number;
}

const HOSTS: Readonly<Record<PartSource, RegExp>> = {
  gil: /^(?:www\.)?autopartesgil\.com$/,
  aler: /^(?:www\.)?grupoaler\.com$/,
  diego: /^(?:www\.)?diegoradiadores\.com\.uy$/,
  mercadolibre: /^(?:[a-z-]+\.)?mercadolibre\.com\.uy$/,
  facebook: /^www\.facebook\.com$/,
};

/** Las tiendas ponen precio a todo lo que publican; un particular escribe «$ 1» para que le pregunten. */
const SHOPS: ReadonlySet<PartSource> = new Set<PartSource>(["gil", "aler", "diego"]);

export function publishedPartUrl(source: PartSource, value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !HOSTS[source].test(url.hostname)) return null;
    // Lo que sigue al «?» en una ficha de Mercado Libre es seguimiento de la búsqueda.
    if (source === "mercadolibre") url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

/** El dibujo gris que WooCommerce pone cuando el producto no tiene foto no es una foto. */
const SHOP_PLACEHOLDER = /\/woocommerce-placeholder/i;

function httpsImage(value: string | null): string | null {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !SHOP_PLACEHOLDER.test(url.pathname) ? url.href : null;
  } catch {
    return null;
  }
}

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", quot: "\"", apos: "'", nbsp: " ", ndash: "–", mdash: "—", lt: "<", gt: ">" };

export function cleanPartTitle(title: string): string {
  const plain = String(title || "")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole)
    // «0️⃣9️⃣5️⃣…» es un teléfono escrito para esquivar filtros: se vuelve dígitos y cae con los demás.
    .replace(/[\uFE0F\u20E3\u200B-\u200F]/g, "")
    .replace(/\[hidden information\]/gi, " ")
    .replace(/[\p{Extended_Pictographic}\u203C]/gu, " ");
  // Un número OEM de diez cifras no es un teléfono, pero empieza igual que uno: se protege.
  const kept: string[] = [];
  const guarded = plain.replace(/(?<![\d+])(?!09\d)\d{9,}(?!\d)/g, match => `\u0001${kept.push(match) - 1}\u0002`);
  return cleanPublicText(guarded)
    .replace(/\u0001(\d+)\u0002/g, (_, index: string) => kept[Number(index)]!)
    .replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").trim().slice(0, 160).trim();
}

/** El precio pedido, o null si es de relleno: 1, 111, 1.111, 12.345, o un monto que ninguna pieza vale. */
export function honestPrice(uyu: number | null, shop: boolean): number | null {
  if (uyu === null || !Number.isFinite(uyu)) return null;
  const value = Math.round(uyu);
  const digits = String(value);
  if (value < (shop ? 5 : 120) || value > 1_500_000) return null;
  if (digits.length >= 3 && /^([1-8])\1+$/.test(digits)) return null;
  if (digits.length >= 3 && "123456789".startsWith(digits)) return null;
  return value;
}

const WHOLE = /(?<![a-z0-9])(?:(?:por|x|en) partes?|para (?:re[sp]*uestos?|partes?|desarmar|desarme|desguace)|en (?:desarme|desguace)|desarmo)(?![a-z0-9])/;
const WANTED = /(?<![a-z0-9])(?:compr(?:o|amos)|busco|necesito)(?![a-z0-9])/;

/** Un auto entero que se vende de a piezas o para sacarle piezas; nunca un «compro autos para desarme». */
export function isWholeVehicle(title: string): boolean {
  const text = fold(title).replace(/\s+/g, " ");
  return WHOLE.test(text) && !WANTED.test(text);
}

const tokens = (text: string): string[] => fold(text).split(/[^a-z0-9]+/).filter(word => word.length >= 2);
const MAX_WORDS = 48;

const oemOf = (value: string | null | undefined): string | null => {
  const code = String(value ?? "").toUpperCase().replace(/[^A-Z0-9/]+/g, "").replace(/^OEM/, "");
  return /\d{4}/.test(code) && code.length <= 60 ? code : null;
};

export function buildPartRow(raw: RawPart, context: PartContext): CarPartListing | null {
  const title = cleanPartTitle(raw.title);
  const url = publishedPartUrl(raw.source, raw.url);
  const sourceId = String(raw.sourceId || "").trim();
  if (!title || !url || !sourceId) return null;
  const carText = raw.carText ? cleanPartTitle(raw.carText) : title;
  const named = matchPartModels(carText, context.dictionary, raw.brand ?? null);
  // La marca puede no estar en el directorio de autos (una pieza de un Aero): vale la que declara la fuente.
  const brand = named.brand?.brand ?? (raw.brand ? cleanPartTitle(raw.brand) : null);
  if (!brand) return null;

  const kind = raw.kind ?? (isWholeVehicle(title) ? "vehiculo" : "pieza");
  const numbers = (names: readonly string[]) => names.flatMap(tokens).filter(word => /^\d+$/.test(word));
  const own = numbers(named.models.map(model => model.model));
  const siblings = named.brand
    ? numbers(context.dictionary.models.filter(model => model.brandId === named.brand!.brandId).map(model => model.model)).filter(word => !own.includes(word))
    : [];
  const years = raw.yearText
    ? partYearRange(raw.yearText, context.maxYear)
    // «206 2008»: el 2008 es el año del 206, así que con el modelo identificado sólo se ignoran sus números.
    : partYearRange(title, context.maxYear, own, named.models.length ? siblings.filter(word => !/^(?:19|20)\d\d$/.test(word)) : siblings);

  const part = kind === "pieza" ? classifyPart(title, raw.systemHint ?? null) : null;
  const uyu = raw.price === null ? null : raw.currency === "USD" ? raw.price * context.usdUyu : raw.price;
  // El precio de un «por partes» es el de una pieza cualquiera o un anzuelo: nunca el del auto.
  const priceUyu = kind === "vehiculo" ? null : honestPrice(uyu, SHOPS.has(raw.source));
  const oem = oemOf(raw.oem);
  const modelNames = named.models.map(model => model.model);
  const content = {
    listingId: `${raw.source === "mercadolibre" ? "ml" : raw.source === "facebook" ? "fb" : raw.source}-${sourceId}`,
    kind,
    source: raw.source,
    sellerName: raw.sellerName ?? null,
    title,
    url,
    image: httpsImage(raw.image),
    system: part?.system ?? ("otros" as const),
    piece: part?.piece ?? null,
    side: part?.side ?? null,
    position: part?.position ?? null,
    condition: raw.condition,
    price: priceUyu === null ? null : raw.price,
    currency: raw.currency,
    priceUyu,
    brandSlug: slugify(brand),
    brand,
    modelSlugs: named.models.map(model => `${slugify(model.brand)}-${model.slug}`),
    modelNames,
    modelLabel: modelNames.length ? null : raw.carText ? carText : null,
    yearFrom: years?.from ?? null,
    yearTo: years?.to ?? null,
    oem,
    department: raw.department ?? null,
    words: [...new Set([
      ...tokens(title), ...tokens(brand), ...modelNames.flatMap(tokens), ...(raw.carText ? tokens(carText) : []),
      ...(oem ? oem.toLowerCase().split("/").filter(Boolean) : []),
    ])].slice(0, MAX_WORDS),
  };
  return { ...content, contentHash: createHash("sha1").update(JSON.stringify(content)).digest("hex") };
}
