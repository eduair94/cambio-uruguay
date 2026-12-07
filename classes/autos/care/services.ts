// Lo que sale el service de cada modelo y el cambio de correa de distribución, del catálogo público de un
// taller independiente de Montevideo (Multicenter, tienda WooCommerce: su Store API pública).
//
// No es la lista del representante y la página lo dice. Es la única fuente encontrada con un precio por
// MODELO para casi todo el parque. Las listas oficiales por kilómetro (Peugeot, Opel, BYD) van aparte,
// en `official.ts`, y la ficha muestra las dos.
//
// La misma tienda publica baterías con precios en dólares rotulados como pesos: acá se leen sólo las
// categorías de service y correas, con piso y techo.
import { fold } from "../normalize";
import type { CareModel } from "./recalls";

export const SERVICE_SHOP = { name: "Multicenter", url: "https://multicenter.uy", packCategory: 22, beltCategory: 152, everyKm: 10_000 } as const;

export interface ShopProduct {
  name: string;
  permalink: string;
  prices: { price: string; currency_code: string; currency_minor_unit: number };
}

export interface CareService {
  /** Con varias motorizaciones del modelo, el rango entre ellas. */
  minUyu: number;
  maxUyu: number;
  url: string;
  shop: string;
  readAt: string;
}

const RANGE = { pack: [5_000, 60_000], belt: [6_000, 150_000] } as const;
const words = (text: string): string => ` ${fold(text).replace(/[^a-z0-9]+/g, " ").trim()} `;
const decode = (text: string): string => text.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code))).replace(/&amp;/g, "&");

export function productPrice(product: ShopProduct, kind: keyof typeof RANGE): number | null {
  if (product.prices?.currency_code !== "UYU") return null;
  const price = Number(product.prices.price) / 10 ** (product.prices.currency_minor_unit || 0);
  return price >= RANGE[kind][0] && price <= RANGE[kind][1] ? Math.round(price) : null;
}

/**
 * El modelo del directorio que nombra un producto («Pack de mantenimiento estándar – Volkswagen Gol 1.8L»):
 * la marca y, pegado a ella, el nombre más largo que coincide.
 */
export function productModel(name: string, models: readonly CareModel[]): string | null {
  const text = words(decode(name));
  let best: { slug: string; length: number } | null = null;
  for (const item of models) {
    const full = `${words(item.brand).trimEnd()}${words(item.model.replace(/^Clase\s+/i, ""))}`;
    if (text.includes(full) && full.length > (best?.length ?? 0)) best = { slug: item.marketSlug, length: full.length };
  }
  return best?.slug ?? null;
}

export function servicesByModel(products: readonly ShopProduct[], kind: keyof typeof RANGE, models: readonly CareModel[], readAt: string): Map<string, CareService> {
  const result = new Map<string, CareService>();
  for (const product of products) {
    const price = productPrice(product, kind);
    const slug = price === null ? null : productModel(product.name, models);
    if (price === null || !slug || !/^https:\/\/(?:www\.)?multicenter\.uy\//.test(product.permalink)) continue;
    const previous = result.get(slug);
    result.set(slug, previous
      ? { ...previous, minUyu: Math.min(previous.minUyu, price), maxUyu: Math.max(previous.maxUyu, price) }
      : { minUyu: price, maxUyu: price, url: product.permalink, shop: SERVICE_SHOP.name, readAt });
  }
  return result;
}
