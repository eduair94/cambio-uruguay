// Una oferta de una web → un auto con los ids de Mercado Libre, para que caiga en la misma cohorte que
// los avisos de ese modelo. Precisión sobre cantidad: un camión, una moto o un nombre que no dice qué
// auto es no se publica.
import type { CarDictionary, CarDictionaryModel } from "../catalog/dictionary";
import { matchCar, versionTransmission } from "../catalog/match";
import { fold, fuelFromText, fuelOf, slugify, transmissionOf } from "../normalize";
import { NOT_A_CAR, plausibleModel, titleCase } from "../sources/common";
import type { CarFuel, RawCarListing } from "../types";
import type { NewCarSite } from "./sites";
import type { NewCarOffer } from "./types";

export interface NewCarContext {
  observedAt: string;
  now: Date;
  dictionary: CarDictionary;
  /** El combustible que tienen todos los avisos de un modelo, por `brandId|modelId`. */
  fuels: ReadonlyMap<string, CarFuel>;
}

const IVA = 1.22;
/**
 * Un número que no es el precio al público. Varias webs publican los utilitarios sin IVA (el valor de
 * leasing o de empresa) y no siempre lo aclaran: 22.943 no es un precio de lista, y con el 22 % da
 * 27.990 justo. Como «desde» le ganaría a todos los demás.
 */
export function notTheListPrice(priceUsd: number): boolean {
  if (priceUsd % 10 !== 0) return true;
  if (priceUsd % 50 === 0 || priceUsd % 100 === 90) return false;
  return [89, 90, 91, 99, 0, 1].includes(Math.round(priceUsd * IVA) % 100);
}

/** Camiones y chasis: comparten catálogo con los autos en varias concesionarias. */
const TRUCK = /\b(?:chasis|chassis|volcadora|reefer|wrecker|workshop|paquetero|nhr|hfc ?\d*|box|caja (?:std|full)|(?:cs|simple|doble) caja|doble rueda|rueda doble|entre ejes|bj\d{4}|n[78]\d{2}|l5\d\d|10\d\d ?[a-z]{0,2}\d?|(?<!staria (?:hev|diesel) )mini ?bus|mini truck|tector|stralis|eurocargo|accelo|atego|carrying)\b/;
const NOISE = /\s*(?:\b0 ?km\b.*|\bpermuta\b.*|\bprecio\b.*|\bdesde)\s*$/i;

const clean = (text: string | null): string => (text ?? "").replace(/^[\s\-–·:]+/, "").replace(NOISE, "").replace(/\s+/g, " ").replace(/[\s:·–-]+$/, "").trim();
const plain = (text: string): string => fold(text).replace(/[^a-z0-9]+/g, " ").trim();

const LEADING_NEW = /^(?:(?:the|new|nuev[oa]s?|all)\s+)+/i;

/** «Nissan Frontier» + «NEW FRONTIER 2.3 XE» → «Nissan FRONTIER 2.3 XE»: la versión que repite el modelo lo reemplaza. */
function titleOf(brand: string | null, name: string, version: string): string {
  const words = (/[A-ZÁÉÍÓÚÑ]/.test(name) ? name : titleCase(name)).replace(LEADING_NEW, "").split(" ");
  const trim = version.replace(LEADING_NEW, "").replace(new RegExp(`^${(brand ?? "").replace(/[^\w ]/g, ".")} `, "i"), "");
  const first = plain(trim).split(" ")[0]!;
  const repeated = first && !/^\d$/.test(first) ? words.findIndex(word => plain(word).split(" ").includes(first)) : -1;
  const body = !trim || ` ${plain(words.join(" "))} `.includes(` ${plain(trim)} `)
    ? words.join(" ")
    : [...(repeated < 0 ? words : words.slice(0, repeated)), trim].join(" ");
  const readable = body.replace(/(?<!\S)(\S+)(?:\s+\1(?!\S))+/gi, "$1");
  return brand && !` ${plain(readable)} `.includes(` ${plain(brand)} `) ? `${brand} ${readable}` : readable;
}

/**
 * Cómo llama Mercado Libre a lo que las marcas nombran de otra forma: los Haval son modelos de GWM, los
 * JMEV de JMC, y «MGS5» es el S5 de MG.
 */
function asMercadoLibre(brand: string | null, name: string, version: string): { brand: string | null; name: string; version: string } {
  const same = { brand, name, version };
  switch (slugify(brand ?? "")) {
    case "haval": return { ...same, brand: "GWM", name: /haval/i.test(name) ? name : `Haval ${name}` };
    case "gwm": {
      // Car One: «GWM HAVAL» + «NE H6 PHEV DELUXE» es un Haval H6.
      if (/^(?:gwm )?haval$/i.test(name)) {
        const trim = version.replace(/^(?:(?:gwm|haval|ne|new|nuev[oa])\s+)+/i, "");
        return { ...same, name: `Haval ${trim.split(" ")[0]}`, version: trim };
      }
      return /^(?:jolion|dargo|[hm]\d)\b/i.test(name) ? { ...same, name: `Haval ${name}` } : same;
    }
    case "jmc": case "jmev": {
      if (slugify(brand!) === "jmc" && !/\bjmev\b/i.test(name)) return same;
      // «JMEV EV2», «EV 2» y «JMEV 2» son el mismo; también «E-Wind» y «Ewind».
      const model = (text: string): string =>
        text.replace(/\b(?:jmc|jmev)\b\s*/gi, "").replace(/\bev ?(?=\d\b)/i, "").replace(/\be[- ]wind\b/i, "Ewind");
      const own = model(version).startsWith(`${model(name)} `) || !model(name) ? "" : ` ${model(name)}`;
      return { brand: "JMC", name: `JMEV${own}`, version: model(version) };
    }
    case "riddara": return /\brd6\b/i.test(name) ? same : { ...same, name: `RD6 ${name}` };
    case "deepal": {
      const model = (text: string): string => text.replace(/\bS(?=[57]\b)/i, "S0");
      return { ...same, name: model(name), version: model(version) };
    }
    case "mg": return { ...same, name: name.replace(/^MG(?=S\d)/i, "") };
    case "lynk-co": return { ...same, name: name.replace(/^modelo\s+/i, "") };
    default: return same;
  }
}

/** Marcas que las concesionarias escriben sólo dentro del nombre y Mercado Libre todavía no lista. */
const NEW_BRANDS = ["Avatr", "Deepal", "Farizon", "JMEV", "Nevo", "Riddara", "Soueast", "Wuling", "Xpeng", "Zeekr"];

/** Donde termina el nombre de un modelo y empieza su versión. */
const VERSION_WORD = /^(?:\d\d?t?|\d{3,4}|[1-9]x[1-9]|\d{2,}\w*|mt|at|cvt|dct|ev|bev|reev|erev|phev|mhev|hev|hybrid|hibrid[oa]|electric[oa]?|plus|pro|max|eco|comfort|confort|luxury|elite|premium|deluxe|standard|advance|exclusive|limited|full|gl|glx|gs|gls|rwd|awd|fwd|[24]wd|cabina|doble|simple|furgon|pick|pickup|van|smart|horizon|7pax|exceed|ultimate|flagship|performance|sport|touring|z\d+)$/;
function modelWords(title: string, brand: string): string {
  const own = plain(brand).split(" ");
  // «V6E / E6V»: el segundo es otro nombre del mismo.
  const words = plain(title.replace(/ \/ .*$/, "")).split(" ").filter((word, index) => !(index < own.length && own.includes(word)) && !/^20[2-3]\d$/.test(word));
  const end = words.findIndex((word, index) => index > 0 && VERSION_WORD.test(word) && !(index === 1 && /^(?:mini|jmev)$/.test(words[0]!)));
  return words.slice(0, end < 0 ? 3 : Math.min(end, 3)).join(" ");
}

/** El modelo con las mayúsculas del título («rd6» → «RD6»). */
function modelName(model: string, title: string): string {
  const written = title.split(/[\s/]+/);
  return model.split(" ").map(word => written.find(item => plain(item) === word) ?? titleCase(word)).join(" ");
}

/**
 * Mercado Libre tiene «C10» y «C-10» como dos modelos de Leapmotor, y entonces ese texto no dice cuál
 * es; «MG 4» no se escribe como «MG4». Se comparan las primeras palabras pegadas y gana el más listado.
 */
function sameLetters(title: string, brandId: string, dictionary: CarDictionary, brand: string): CarDictionaryModel | null {
  const words = plain(title).split(" ");
  const own = plain(brand).split(" ").length;
  const starts = new Set<string>();
  for (const from of [0, own]) for (let to = from + 1; to <= Math.min(from + 4, words.length); to += 1) starts.add(words.slice(from, to).join(""));
  const letters = (model: CarDictionaryModel): string => plain(model.model).replace(/ /g, "");
  return dictionary.models
    .filter(model => model.brandId === brandId && letters(model) !== plain(brand).replace(/ /g, "") && starts.has(letters(model)))
    .sort((a, b) => letters(b).length - letters(a).length || b.listings - a.listings)[0] ?? null;
}

function yearOf(offer: NewCarOffer, title: string, now: Date): number | null {
  const current = now.getUTCFullYear();
  if (offer.year) return offer.year;
  // «2008» y «3008» son modelos: sólo cuenta un año que un 0 km puede tener.
  const named = [...title.matchAll(/\b(?:MY ?)?(20\d{2})\b/g)].map(match => Number(match[1])).filter(year => year >= current - 3 && year <= current + 1);
  return named.length === 1 ? named[0]! : null;
}

/** Un eléctrico con generador a nafta es híbrido, aunque la web lo liste entre los eléctricos. */
const PLUG_AND_FUEL = /\b(?:hibrid[oa]|hybrid|reev|erev|[pm]?hev|dm ?-?i|em ?-?i|e-?power|e-?4orce|idd|shs|csh)\b/;
/** Lo que un nombre dice sin escribir «eléctrico»: «S5 EV», «155 KW» sin cilindrada, la furgoneta E-Tech. */
const ELECTRIC_NAME = /\bjolion max\b|\bjmev\b|\bev\b|\bnammi\b|\be-berlingo\b|\bkangoo e-?tech\b|^(?!.*\b\d[.,]\d).*\b\d{2,3} ?kw\b/;
const DIESEL_NAME = /\b(?:\d[.,]\d ?(?:d|dit)|t?dsl|tdi|hdi|crdi|dcd)\b/;
function fuelOfOffer(text: string, title: string, year: number, info: string | null, site: NewCarSite): CarFuel | null {
  if (PLUG_AND_FUEL.test(fold(text))) return "hibrido";
  if (ELECTRIC_NAME.test(fold(title))) return "electrico";
  if (DIESEL_NAME.test(fold(title))) return "diesel";
  return fuelOf(info ?? "") ?? site.fuel ?? fuelFromText(text, { title, year });
}

export function identifyNewCar(site: NewCarSite, offer: NewCarOffer, context: NewCarContext): RawCarListing | null {
  const { dictionary, now } = context;
  if (notTheListPrice(offer.priceUsd)) return null;
  // «Haval (GWM)», «Nevo (Changan)»: la segunda es quien la fabrica.
  const written = clean((offer.brand ?? site.brand ?? "").replace(/\s*\(.*\)/, "")) || null;
  const inName = written ?? NEW_BRANDS.find(item => ` ${plain(offer.name)} `.startsWith(` ${plain(item)} `)) ?? dictionary.brands.find(item => item.aliases.some(alias => ` ${plain(offer.name)} `.startsWith(` ${alias} `)))?.brand ?? null;
  const { brand, name, version } = asMercadoLibre(inName, clean([site.modelPrefix, offer.name].filter(Boolean).join(" ")), clean(offer.version));
  const named = titleOf(brand, name, version).slice(0, 200);
  if (!name || NOT_A_CAR.test(fold(named)) || TRUCK.test(fold(named))) return null;
  const stated = yearOf(offer, named, now);
  // El año va en su campo; repetido en el título, el mismo auto serían dos.
  const title = stated ? named.replace(new RegExp(`\\s*[·-]?\\s*\\b(?:MY ?)?${stated}\\b`, "i"), "").trim() : named;
  const maxYear = now.getUTCFullYear() + 1;
  const year = stated ?? now.getUTCFullYear();
  const text = `${title} ${offer.info ?? ""}`.trim();
  const match = matchCar(title, dictionary, { brand, model: name, year, km: 0, title }, maxYear);
  let identity: Pick<RawCarListing, "brandId" | "brand" | "modelId" | "model">;
  if (match) identity = { brandId: match.brandId, brand: match.brand, modelId: match.modelId, model: match.model };
  else {
    const known = dictionary.brands.find(item => item.slug === slugify(brand ?? ""));
    const brandName = known?.brand ?? brand;
    if (!brandName) return null;
    const same = known && sameLetters(title, known.brandId, dictionary, brandName);
    // Un modelo que Mercado Libre todavía no lista se publica con el nombre que le da la marca.
    const model = site.modelPrefix ?? modelWords(title, brandName);
    if (!same && !plausibleModel(model, maxYear)) return null;
    identity = {
      brandId: known?.brandId ?? `x-${slugify(brandName)}`, brand: known?.brand ?? brandName,
      ...(same ? { modelId: same.modelId, model: same.model } : { modelId: `x-${slugify(model)}`, model: site.modelPrefix ?? modelName(model, title) }),
    };
  }
  const slug = slugify(`${title}${stated ? ` ${stated}` : ""}`);
  const id = (slug.startsWith(`${site.id}-`) ? slug : `${site.id}-${slug}`).slice(0, 90).replace(/-+$/, "");
  return {
    id,
    source: site.kind,
    ...identity,
    title,
    year,
    km: 0,
    price: offer.priceUsd,
    currency: "USD",
    transmission: versionTransmission(title) ?? transmissionOf(offer.info ?? "") ?? match?.transmission ?? null,
    fuel: fuelOfOffer(text, title, year, offer.info, site) ?? match?.fuel
      ?? context.fuels.get(`${identity.brandId}|${identity.modelId}`) ?? null,
    neighborhood: null,
    department: site.department ?? null,
    sellerType: "dealer",
    sellerId: `${site.kind}:${site.id}`,
    picture: offer.picture,
    pictureCount: offer.picture ? 1 : null,
    permalink: offer.url,
    observedAt: context.observedAt,
    specText: offer.info,
    dealerName: site.name,
    currencyInferred: false,
    official: site.kind === "marca",
    priceFrom: offer.from,
    yearInferred: stated === null,
  };
}

const FUEL_ADVERTS = 3;
const FUEL_AGREEMENT = 0.95;
/** El combustible de los modelos que se venden de una sola manera, según los avisos ya identificados. */
export function modelFuels(listings: readonly Pick<RawCarListing, "brandId" | "modelId" | "fuel">[]): Map<string, CarFuel> {
  const counts = new Map<string, Map<CarFuel, number>>();
  for (const { brandId, modelId, fuel } of listings) {
    if (!fuel) continue;
    const model = `${brandId}|${modelId}`;
    const own = counts.get(model) ?? new Map<CarFuel, number>();
    counts.set(model, own.set(fuel, (own.get(fuel) ?? 0) + 1));
  }
  const fuels = new Map<string, CarFuel>();
  for (const [model, own] of counts) {
    const total = [...own.values()].reduce((sum, n) => sum + n, 0);
    const [fuel, n] = [...own].sort((a, b) => b[1] - a[1])[0]!;
    if (total >= FUEL_ADVERTS && n / total >= FUEL_AGREEMENT) fuels.set(model, fuel);
  }
  return fuels;
}

/** Las ofertas de un sitio, una por auto: a igual nombre queda el precio más bajo. */
export function identifySite(site: NewCarSite, offers: readonly NewCarOffer[], context: NewCarContext): { listings: RawCarListing[]; skipped: NewCarOffer[] } {
  const listings = new Map<string, RawCarListing>();
  const skipped: NewCarOffer[] = [];
  for (const offer of offers) {
    const listing = identifyNewCar(site, offer, context);
    if (!listing) {
      skipped.push(offer);
      continue;
    }
    const known = listings.get(listing.id);
    if (!known || listing.price < known.price) listings.set(listing.id, listing);
  }
  // «Q05 desde 22.990» al lado de «Q05 Comfort 22.990»: la misma oferta, dicha dos veces.
  const all = [...listings.values()];
  const repeated = (listing: RawCarListing): boolean => all.some(other =>
    other !== listing && other.permalink === listing.permalink && other.price === listing.price && other.title.startsWith(`${listing.title} `));
  return { listings: all.filter(listing => !repeated(listing)), skipped };
}
