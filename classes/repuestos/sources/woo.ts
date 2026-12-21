// Las dos casas de repuestos nuevos con catálogo abierto por la Store API de WooCommerce, el mismo
// contrato que ya lee classes/retail/sources/woocommerce.ts (de ahí salen el parser y el precio). La
// diferencia es el recorrido: acá se lee el catálogo ENTERO, no lo que encuentra una búsqueda.
//
// - Grupo Aler (~12.100): autos chinos; la marca y el modelo son sus categorías («LIFAN», «LIFAN X60»).
// - Diego Radiadores (~3.000): refrigeración y aire. También vende herramientas y guantes de boxeo, que
//   caen solos porque ningún título nombra una marca de auto.
import { fetchText, sleep } from "../../rentals/net";
import { parseWooProducts, wooPricing } from "../../retail/sources/woocommerce";
import { fold } from "../../autos/normalize";
import type { PartSystem } from "../pieces";
import type { PartSource, RawPart } from "../types";

export interface WooPartsStore {
  source: Extract<PartSource, "aler" | "diego">;
  sellerName: string;
  baseUrl: string;
  department: string;
  /** La marca del auto es una categoría propia de la tienda. */
  brandInCategories: boolean;
}

export const WOO_PARTS_STORES: readonly WooPartsStore[] = [
  { source: "aler", sellerName: "Grupo Aler", baseUrl: "https://www.grupoaler.com", department: "Montevideo", brandInCategories: true },
  { source: "diego", sellerName: "Diego Radiadores", baseUrl: "https://diegoradiadores.com.uy", department: "Montevideo", brandInCategories: false },
];

const PAGE_SIZE = 100;
const MAX_PAGES = 200;

const CATEGORY_SYSTEM: ReadonlyArray<[RegExp, PartSystem]> = [
  [/^carroceria/, "carroceria"], [/^optica|iluminacion/, "iluminacion"], [/^vidrios/, "vidrios"], [/^frenos/, "frenos"],
  [/^transmision/, "transmision"], [/^suspension/, "suspension"], [/^electrico/, "electricidad"],
  [/^motor y refrigeracion/, "motor"], [/^(?:climatizacion|aires acondicionados|radiadores|electroventiladores)/, "climatizacion"],
];

type WooProducts = NonNullable<ReturnType<typeof parseWooProducts>>;

export function wooPartsOf(products: WooProducts, store: WooPartsStore): RawPart[] {
  return products.flatMap(product => {
    const pricing = wooPricing(product);
    const price = pricing && "price" in pricing ? pricing : null;
    if (product.is_in_stock === false || !product.id || !product.name || !product.permalink) return [];
    const categories = (product.categories ?? []).map(category => String(category.name ?? "").trim()).filter(Boolean);
    const isSystem = (name: string) => CATEGORY_SYSTEM.find(([pattern]) => pattern.test(fold(name)));
    // «LIFAN», «LIFAN X50», «LIFAN 530»: la marca es la categoría que encabeza a las otras.
    const cars = store.brandInCategories ? categories.filter(name => !isSystem(name) && !/^otros/i.test(name)) : [];
    const brand = cars.find(name => cars.every(other => fold(other).startsWith(fold(name)))) ?? (cars.length === 1 ? cars[0]! : null);
    return [{
      source: store.source,
      sourceId: String(product.id),
      title: product.name,
      brand,
      carText: cars.length ? cars.join(" / ") : null,
      yearText: null,
      systemHint: categories.map(isSystem).find(Boolean)?.[1] ?? null,
      url: product.permalink,
      image: product.images?.[0]?.src ?? null,
      price: price?.price ?? null,
      currency: price?.currency === "USD" ? "USD" as const : "UYU" as const,
      condition: "nuevo" as const,
      sellerName: store.sellerName,
      department: store.department,
    }];
  });
}

export async function harvestWooParts(store: WooPartsStore, options: {
  gapMs: number;
  maxDurationMs: number;
  maxPages?: number;
  fetchPage?: (url: string) => Promise<string | null>;
}): Promise<{ parts: RawPart[]; requests: number; ok: boolean; note: string | null }> {
  const fetchPage = options.fetchPage ?? (url => fetchText(url, { timeoutMs: 40_000, retries: 2, headers: { accept: "application/json" } }));
  const started = Date.now();
  const parts: RawPart[] = [];
  let requests = 0;
  for (let page = 1; page <= (options.maxPages ?? MAX_PAGES); page++) {
    if (Date.now() - started >= options.maxDurationMs) return { parts, requests, ok: parts.length > 0, note: "presupuesto de tiempo agotado" };
    if (requests > 0 && options.gapMs > 0) await sleep(options.gapMs);
    const products = parseWooProducts(await fetchPage(`${store.baseUrl}/wp-json/wc/store/v1/products?per_page=${PAGE_SIZE}&page=${page}&orderby=id&order=asc`));
    requests++;
    if (!products) return { parts, requests, ok: parts.length > 0, note: `sin respuesta en la página ${page}` };
    parts.push(...wooPartsOf(products, store));
    if (products.length < PAGE_SIZE) break;
  }
  return { parts, requests, ok: parts.length > 0, note: null };
}
