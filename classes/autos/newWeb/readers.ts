// Los sitios que publican sus 0 km como datos y no como texto. Cada lector devuelve ofertas sin
// identificar; una forma inesperada devuelve menos ofertas, nunca una excepción.
import { decodeEntities } from "../sources/common";
import { dollarsOf, pattern, rowsOf, strip } from "./pattern";
import type { NewCarOffer } from "./types";

function parsed(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

type Fields = Record<string, unknown>;
const objects = (value: unknown): Fields[] =>
  Array.isArray(value) ? value.filter((item): item is Fields => !!item && typeof item === "object" && !Array.isArray(item)) : [];
const words = (value: unknown): string => (typeof value === "string" ? decodeEntities(value).replace(/\s+/g, " ").trim() : "");
const dollars = (value: unknown): number | null => (typeof value === "number" && value > 0 ? value : null);

/** Hyundai: la ficha de cada modelo lleva sus versiones en `modelo_versiones = […]`, sin el nombre del modelo. */
export function readHyundaiModel(body: string, url: string): NewCarOffer[] {
  const versions = /modelo_versiones\s*=\s*(\[\{[\s\S]*?\}\])\s*;/.exec(body)?.[1];
  return objects(versions ? parsed(versions) : null).flatMap((version): NewCarOffer[] => {
    const priceUsd = dollarsOf(words(version.precio));
    return priceUsd
      ? [{ brand: null, name: "", version: words(version.descripcion) || null, year: null, priceUsd, from: false, url, picture: null, info: words(version.motor) || null }]
      : [];
  });
}

/** El catálogo público de una tienda WooCommerce. */
export function readWooProducts(body: string): NewCarOffer[] {
  return objects(parsed(body)).flatMap((product): NewCarOffer[] => {
    const prices = (product.prices ?? {}) as Fields;
    const priceUsd = prices.currency_code === "USD" ? Number(prices.price) / 10 ** Number(prices.currency_minor_unit || 0) : 0;
    const url = words(product.permalink);
    if (!(priceUsd > 0) || !url) return [];
    return [{
      brand: null, name: words(product.name), version: null, year: null, priceUsd, from: false, url,
      picture: words(objects(product.images)[0]?.src) || null,
      info: objects(product.categories).map(category => words(category.name)).join(" ") || null,
    }];
  });
}

/** AutoStore: todo su catálogo en un archivo de datos que cargan sus propias páginas. */
export function readAutostore(body: string, url: string): NewCarOffer[] {
  const start = body.indexOf("[");
  const cars = objects(parsed(body.slice(start, body.lastIndexOf("]") + 1)));
  return cars.filter(car => car.condicion === "0km" && words(car.slug)).flatMap((car): NewCarOffer[] => {
    const offer = {
      brand: words(car.marca) || null, name: words(car.modelo), year: typeof car.anio === "number" ? car.anio : null,
      url: new URL(`/auto.html?m=${encodeURIComponent(words(car.slug))}`, url).toString(),
      picture: words(car.studio) ? new URL(`/${words(car.studio)}`, url).toString() : null,
      info: [car.energia, car.motor, car.transmision].map(words).filter(Boolean).join(" ") || null,
    };
    const versions = objects(car.versiones).flatMap((version): NewCarOffer[] => {
      const priceUsd = dollars(version.precio_usd);
      return priceUsd ? [{ ...offer, version: words(version.nombre) || null, priceUsd, from: false }] : [];
    });
    const priceUsd = dollars(car.precio_usd);
    return versions.length ? versions : priceUsd ? [{ ...offer, version: null, priceUsd, from: true }] : [];
  });
}

const SHOPPING_CARD = pattern("(?:{name}|)?{version}|{pic}|{1}{from}{price}");
const SHOPPING_BRANDS: Readonly<Record<string, string>> = { geely: "Geely", "jac-auto": "JAC", "lynk-co": "Lynk & Co" };

/**
 * Shopping de Autos: una página por marca. El modelo encabeza un bloque y debajo van sus versiones
 * («GX3 PRO | GB / MT … GC / MT …»); otras veces la tarjeta ya dice el modelo («CityRay GK»).
 */
export function readShoppingDeAutos(body: string, url: string): NewCarOffer[] {
  const brand = SHOPPING_BRANDS[/0km-([a-z-]+)\/?$/.exec(new URL(url).pathname)?.[1] ?? ""];
  if (!brand) return [];
  let heading = "";
  return rowsOf(strip(body), SHOPPING_CARD).flatMap((row): NewCarOffer[] => {
    if (!row.version || !row.price) return [];
    const onlyTrim = /^[A-Z]{2}(?: \/ [A-Z]+)?$/.test(row.version);
    if (row.name && row.name.length <= 25 && !/ficha|e-brochure|^close$/i.test(row.name)) heading = row.name;
    if (onlyTrim && !heading) return [];
    return [{
      brand, name: onlyTrim ? heading : row.version, version: onlyTrim ? row.version.replace(" / ", " ") : null, year: null,
      priceUsd: row.price, from: row.from, url, picture: row.picture, info: null,
    }];
  });
}
