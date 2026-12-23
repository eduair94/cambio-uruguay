// Tiendas de componentes que publican su catálogo entero de una vez, sin buscador ni API: cada una
// con su lector, y las dos con la misma salida que las de WooCommerce.
//
// Relevadas el 23/12/2026 (docs/app/COMPUTADORAS.md), con robots que lo permiten y contestando desde
// el servidor: Gamer.com.uy dibuja todos sus componentes en una página, y TCOMPONENTES carga su web
// desde un CSV público. Las dos escriben el rubro de cada producto, así que la pieza no se adivina
// del título: el rubro se traduce a la categoría de Mercado Libre que ya entiende `classifyKind`.
import { fetchText } from "../../retail/net";
import type { RetailListing } from "../../retail/types";
import { norm } from "../text";

export interface PartCatalog {
  key: string;
  name: string;
  url: string;
  /** Lee la respuesta entera. Null: no es el catálogo (una página de error con 200). */
  parse: (body: string, observedAt: string) => RetailListing[] | null;
}

/** Dónde deja el lector la categoría de pieza que declaró la tienda. */
export const PART_CATEGORY = "PART_CATEGORY";

const CATEGORY = { cpu: "MLU1693", gpu: "MLU1658", ram: "MLU1694", storage: "MLU1672", motherboard: "MLU1692", psu: "MLU1695", case: "MLU1696", cooler: "MLU2676" } as const;

const ENTITY: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
const decode = (value: string): string =>
  value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITY[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, " ")
    .trim();

function listing(store: { key: string; name: string }, input: { id: string; title: string; url: string; image: string | null; price: number; category: string; used?: boolean; observedAt: string }): RetailListing {
  return {
    listingId: `store:${store.key}:${input.id}`,
    source: "store",
    sellerKey: store.key,
    sellerName: store.name,
    channel: "local-store",
    title: input.title.slice(0, 300),
    url: input.url,
    price: input.price,
    currency: "USD",
    condition: input.used ? "used" : "new",
    available: true,
    image: input.image,
    brand: "",
    model: "",
    catalogId: null,
    attributes: { [PART_CATEGORY]: input.category },
    rating: null,
    ratingCount: 0,
    location: null,
    freeShipping: null,
    officialStore: true,
    observedAt: input.observedAt,
  };
}

// ---------------------------------------------------------------------------------------------
// Gamer.com.uy

const GAMER = { key: "gamer", name: "Gamer.com.uy" };
const GAMER_CATEGORY: Record<string, string> = {
  procesadores: CATEGORY.cpu,
  "tarjeta grafica": CATEGORY.gpu,
  "placas de video": CATEGORY.gpu,
  "memoria ram": CATEGORY.ram,
  "memorias ram": CATEGORY.ram,
  "+ memoria": CATEGORY.ram,
  almacenamiento: CATEGORY.storage,
  "almacenamiento interno": CATEGORY.storage,
  "nvme m.2": CATEGORY.storage,
  motherboard: CATEGORY.motherboard,
  motherboards: CATEGORY.motherboard,
  "fuente de poder": CATEGORY.psu,
  "fuentes de poder": CATEGORY.psu,
  "gabinete/case": CATEGORY.case,
  gabinetes: CATEGORY.case,
  refrigeracion: CATEGORY.cooler,
};

/** Cada producto es una tarjeta con sus datos en atributos; `data-consultar="1"` no tiene precio. */
export function parseGamer(body: string, observedAt: string): RetailListing[] | null {
  const cards = body.split('<div class="product-card"').slice(1);
  if (!cards.length) return null;
  const out: RetailListing[] = [];
  for (const card of cards) {
    const attribute = (name: string): string => decode(new RegExp(`data-${name}="([^"]*)"`).exec(card)?.[1] ?? "");
    const category = GAMER_CATEGORY[norm(attribute("subcategory"))];
    const price = Number(attribute("price"));
    const path = /<a href="(\/[^"]+)"/.exec(card)?.[1];
    const title = decode(/class="product-title">([^<]*)</.exec(card)?.[1] ?? "");
    const id = attribute("sku");
    if (!category || !path || !title || !id || attribute("consultar") === "1" || !(price > 0)) continue;
    const image = /<img src="(https:\/\/[^"]+)"/.exec(card)?.[1] ?? null;
    out.push(listing(GAMER, { id, title, url: `https://gamer.com.uy${path}`, image, price, category, observedAt }));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// TCOMPONENTES

const TCOMPONENTES = { key: "tcomponentes", name: "TCOMPONENTES" };
const TC_CATEGORY: Record<string, string> = {
  procesador: CATEGORY.cpu,
  "placa de video": CATEGORY.gpu,
  "memoria ram": CATEGORY.ram,
  almacenamiento: CATEGORY.storage,
  motherboard: CATEGORY.motherboard,
  fuente: CATEGORY.psu,
  gabinete: CATEGORY.case,
  refrigeracion: CATEGORY.cooler,
};

/** CSV con comillas y saltos de línea adentro de un campo (la descripción los trae). */
export function parseCsv(body: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < body.length; index++) {
    const char = body[index]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (body[index + 1] === '"') {
        field += '"';
        index++;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

/** `stock`: «SI», «0» o la cantidad. `precio_oferta_usd` es el que la web muestra cuando está. */
export function parseTcomponentes(body: string, observedAt: string): RetailListing[] | null {
  const [header, ...rows] = parseCsv(body.replace(/^\uFEFF/, ""));
  const column = new Map((header ?? []).map((name, index) => [name.trim(), index]));
  if (!["id", "nombre", "categoria", "precio_usd", "stock"].every((name) => column.has(name))) return null;
  const out: RetailListing[] = [];
  for (const row of rows) {
    const value = (name: string): string => decode(row[column.get(name) ?? -1] ?? "");
    const category = TC_CATEGORY[norm(value("categoria"))];
    const list = Number(value("precio_usd"));
    const offer = Number(value("precio_oferta_usd"));
    const price = offer > 0 && offer < list ? offer : list;
    const stock = value("stock").toUpperCase();
    if (!category || !value("id") || !value("nombre") || !(price > 0)) continue;
    if (value("visible").toUpperCase() !== "SI" || !(stock === "SI" || Number(stock) > 0)) continue;
    const photo = value("foto").split("|")[0]!.trim();
    out.push(
      listing(TCOMPONENTES, {
        id: value("id"),
        title: value("nombre"),
        url: `https://www.tcomponentes.com.uy/producto/${encodeURIComponent(value("id"))}`,
        image: /^https:\/\//.test(photo) ? photo : photo ? `https://www.tcomponentes.com.uy/assets/productos/${encodeURIComponent(photo)}` : null,
        price,
        category,
        used: /^usado/i.test(value("estado")),
        observedAt,
      })
    );
  }
  return out;
}

export const PART_CATALOGS: readonly PartCatalog[] = [
  { ...GAMER, url: "https://gamer.com.uy/componentes.html", parse: parseGamer },
  { ...TCOMPONENTES, url: "https://www.tcomponentes.com.uy/catalogo.csv", parse: parseTcomponentes },
];

export async function harvestPartCatalog(catalog: PartCatalog): Promise<{ listings: RetailListing[]; ok: boolean; note: string }> {
  const body = await fetchText(catalog.url, { retries: 2, timeoutMs: 45_000 });
  const listings = body ? catalog.parse(body, new Date().toISOString()) : null;
  if (!listings?.length) return { listings: [], ok: false, note: body ? "la página ya no trae el catálogo" : "no respondió" };
  return { listings, ok: true, note: `${listings.length} piezas con precio y stock` };
}
