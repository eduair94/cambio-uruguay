// Every Uruguayan storefront we can read, and how. Adapters, not scrapers-per-store: almost every
// retailer here runs one of four platforms, each of which publishes a machine-readable contract.
//
//  - `fenicio`     — the Montevideo-built SaaS behind most local chains (assets on f.fcdn.app). It
//                    publishes `/sitemap/catalogo-articulos.xml` and schema.org microdata per PDP.
//  - `shopify`     — `/products.json` gives the whole catalogue as JSON.
//  - `woocommerce` — the public Store API, `/wp-json/wc/store/v1/products`.
//  - `vtex`        — the legacy catalogue API, `/api/catalog_system/pub/products/search`.
//
// Adding a store is a few lines here, and a storefront redesign does not break us: every adapter
// reads a published contract rather than markup.
//
// The list is deliberately shared across consumers. A store that sells no fridges costs a caller
// nothing — its `accept` rejects every row — and the same Divino sitemap serves the chair directory
// and the household one from one sweep.
import type { RetailStore } from "./types";

export const RETAIL_STORES: RetailStore[] = [
  {
    key: "bertoni",
    name: "Bertoni",
    baseUrl: "https://bertoni.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Distribuidor oficial Herman Miller en Uruguay.",
  },
  {
    key: "divino",
    name: "Divino",
    baseUrl: "https://www.divino.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
    note: "Cadena de muebles y electrodomésticos.",
  },
  {
    key: "electroventas",
    name: "Electroventas",
    baseUrl: "https://electroventas.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    key: "lacuevamuebles",
    name: "La Cueva Muebles",
    baseUrl: "https://www.lacuevamuebles.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    key: "clemur",
    name: "Clemur",
    baseUrl: "https://www.clemur.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    // Same Fenicio platform as the chains above. Its /sitemap/catalogo-articulos.xml times out
    // where the others answer, so the adapter falls back to the sitemap index; if that also
    // fails the run reports the gap instead of quietly dropping the store.
    key: "soysantander",
    name: "Tienda Santander",
    baseUrl: "https://tienda.soysantander.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    // Found by ranking the MercadoLibre sellers behind the chairs already in the catalogue:
    // DIMM sells 10 of them there and runs the same Fenicio platform, so it costs a registry
    // entry and no new code.
    key: "dimm",
    name: "DIMM",
    baseUrl: "https://dimm.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
  },
  {
    key: "armo",
    name: "Armo",
    baseUrl: "https://armo.uy",
    adapter: "shopify",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Especialista en sillas ergonómicas de oficina.",
  },
  {
    key: "grassi",
    name: "Grassi",
    baseUrl: "https://grassi.uy",
    adapter: "shopify",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
  },
  {
    key: "covercompany",
    name: "Cover Company",
    baseUrl: "https://covercompany.com.uy",
    adapter: "shopify",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  // WooCommerce: sellers that already appear behind our MercadoLibre listings and run the same
  // platform, so one adapter reads all of them through the public Store API.
  {
    key: "americanmesh",
    name: "American Mesh",
    baseUrl: "https://americanmesh.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    key: "prontometal",
    name: "Prontometal",
    baseUrl: "https://prontometal.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    // Its Store API publishes `currency_code: "USD"` with `currency_minor_unit: 0`, so the integer
    // IS the price: "229" is USD 229.
    expectCurrency: "USD",
    enabled: true,
    note: "Fabricante local de sillas ergonómicas (línea Di Trevi).",
  },
  {
    key: "puntounion",
    name: "Punto Unión",
    baseUrl: "https://puntounion.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    key: "tyt",
    name: "TYT",
    baseUrl: "https://tyt.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "UYU",
    // No per-store price flag. TYT's minor unit is honest; its `currency_code` is not: it says "UYU"
    // on every product while the storefront renders 149 of 515 in dollars ("15900" is USD 159,00,
    // not $ 15.900 and not $ 159). The adapter reads the rendered currency from `price_html`; see
    // wooPricing in sources/woocommerce.ts. Measured 2026-09-16.
    enabled: true,
  },
  {
    key: "ufficio",
    name: "Ufficio Equipamientos",
    baseUrl: "https://ufficio.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  {
    // A supermarket, and the only VTEX storefront in the registry. Cheap to read and it carries
    // the small-appliance and kitchenware aisles the furniture chains do not.
    key: "eldorado",
    name: "El Dorado",
    baseUrl: "https://www.eldorado.com.uy",
    adapter: "vtex",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
  },
  // Phone specialists and phone-carrying general electronics stores, added for
  // `classes/phones` (celulares). Same Fenicio/WooCommerce platforms as the furniture/appliance
  // chains above, but NOT read by the same jobs: registering a store here only makes it available
  // to `retailStores(keys)` — it does not enroll it in chairs' or equipar's daily sweep, which each
  // pass their OWN explicit allowlist (`CHAIR_STORE_KEYS`, `EQUIPAR_STORE_KEYS`) precisely so a
  // store added for one category never silently costs another category extra requests. Verified
  // 2026-09-17: platform reachable, currency read off a real product page/row, at least one real
  // phone URL/listing found (not just an accessory). See the doc comment on `PHONE_STORE_KEYS` in
  // `classes/phones/spec.ts` for the measurements, including the two candidates (`thotcomputacion`,
  // and already-registered `tyt`) that were measured OUT for carrying zero phones despite answering
  // every request cleanly.
  {
    key: "claro",
    name: "Tienda Claro",
    baseUrl: "https://tienda.claro.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
    note: "85 URLs de celular en el sitemap (2026-09-17); PDP de muestra en UYU.",
  },
  {
    key: "zonatecno",
    name: "Zonatecno",
    baseUrl: "https://www.zonatecno.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "245 URLs de celular en el sitemap (2026-09-17); PDP de muestra en USD.",
  },
  {
    key: "nstore",
    name: "nStore",
    baseUrl: "https://nstore.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "76 URLs de celular en el sitemap (2026-09-17), varios accesorios Samsung mezclados; PDP de muestra en USD.",
  },
  {
    key: "zonalaptop",
    name: "Zonalaptop",
    baseUrl: "https://zonalaptop.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Sobre todo notebooks; 4 URLs de celular en el sitemap (2026-09-17). PDP de muestra en USD.",
  },
  {
    key: "market",
    name: "Market",
    baseUrl: "https://www.market.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
    note: "233 URLs de celular en el sitemap (2026-09-17); PDP de muestra en UYU.",
  },
  {
    key: "magiccenter",
    name: "Magic Center",
    baseUrl: "https://magiccenter.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Vende también electrodomésticos (equipar lo aprovecha); 9 URLs de celular en el sitemap (2026-09-17). PDP de muestra en USD.",
  },
  {
    key: "digitalworld",
    name: "Digital World",
    baseUrl: "https://digitalworld.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Store API con currency_minor_unit: 2; search=iphone devuelve iPhone 16/16 Plus reales (2026-09-17).",
  },
  // ---------------------------------------------------------------- movilidad eléctrica
  // Four stores added for classes/movilidad/ (monopatines y bicicletas eléctricas). Measured
  // 2026-09-17 via the WooCommerce Store API / Shopify `products.json` directly, THEN re-measured
  // through the real `matchesCategory()` gate before deciding `MOVILIDAD_STORE_KEYS` — see
  // classes/movilidad/registry.ts. Fix round 1 (controller ruling, same day): voltbike/loopbikes
  // originally measured ZERO real accepted products because their real e-bikes/e-scooters are titled
  // by bare brand/model ("SuperVolt", "Loop Cruiser") with the product type ONLY in Shopify's
  // `product_type` field. Re-measured with `productTypeInTitle: true` (classes/retail/types.ts,
  // classes/retail/sources/shopify.ts), which composes that field onto the title before classifying —
  // both now clear the bar and are in `MOVILIDAD_STORE_KEYS`.
  {
    key: "delcar",
    name: "Delcar Motos",
    baseUrl: "https://delcar.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note:
      "Medido 2026-09-17: 205 productos (WooCommerce, USD), de los cuales 88 motos, 9 bicicletas eléctricas (S-PRO) y 3 monopatines eléctricos (XIAOMI, MISTYLE) — todos titulados '… Eléctric[oa] …', así que pasan el filtro de título tal cual está. En MOVILIDAD_STORE_KEYS.",
  },
  {
    key: "superbikers",
    name: "Super Bikers",
    baseUrl: "https://superbikers.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note:
      "Medido 2026-09-17: 99 productos (WooCommerce, USD), 2 monopatines eléctricos (Go-Green Concept/Zero, categoría propia 'Eléctricas'), el resto motos a nafta. Sin bicicletas eléctricas. En MOVILIDAD_STORE_KEYS.",
  },
  {
    key: "voltbike",
    name: "Voltbike",
    baseUrl: "https://voltbike.uy",
    adapter: "shopify",
    channel: "local-store",
    expectCurrency: "USD",
    // The four product_type values in its whole catalogue (measured 2026-09-17) are "Bicicleta
    // Eléctrica", "Motopatín Eléctrico", "Accesorio" and blank — never a plain "Bicicleta"/"Monopatín"
    // that would need telling apart from an electric one, so the flag is safe here.
    productTypeInTitle: true,
    enabled: true,
    note:
      "Medido 2026-09-17: 89 productos (Shopify, USD): 5 con product_type 'Bicicleta Eléctrica', 1 'Motopatín Eléctrico', 65 'Accesorio' (cámaras, cargadores, cascos, controladores), 18 sin product_type. Sin productTypeInTitle: 0 aceptados (títulos de marca/modelo puros: 'SuperVolt', 'Monopatin Air'). Con productTypeInTitle: 6 aceptados — las 5 bicicletas eléctricas (SuperVolt, Muche, SuperCross, Foldy, Plegable R20) y el monopatín eléctrico (Monopatin Air); ninguno de los 65 'Accesorio' se coló. En MOVILIDAD_STORE_KEYS.",
  },
  {
    key: "loopbikes",
    name: "Loop",
    baseUrl: "https://shop.loop-bikes.com",
    adapter: "shopify",
    channel: "local-store",
    expectCurrency: "USD",
    // Ocho product_type distintos medidos 2026-09-17, incluido un "Bicicleta" LLANO (Loop Craft Kids
    // 24", bici manual) junto a "Bicicleta eléctrica": la distinción vive en ese campo, por eso el
    // include sigue exigiendo la palabra "eléctrica" adyacente incluso compuesto. "Accesorio de
    // bicicleta eléctrica" (canastos, espejos, cargadores…) SÍ contiene esa frase adyacente una vez
    // compuesto — de ahí el exclude de "accesorio"/"accesorios" en classes/movilidad/registry.ts.
    productTypeInTitle: true,
    enabled: true,
    note:
      "Medido 2026-09-17: 135 productos (Shopify, USD): 13 con product_type 'Bicicleta eléctrica' (12 aceptados; el otro es un cargador mal tipeado, rechazado por 'cargador'), 2 'Bicicleta' llana (bici manual, correctamente afuera), 10 'Accesorio de bicicleta eléctrica', 5 'Accesorio', 89 'Repuesto', 8 'Ropa', 5 'Merchandising'. Sin productTypeInTitle: 0 aceptados. Con productTypeInTitle: 12 bicicletas eléctricas reales (Loop Cruiser, Michael Blast Outsider/Vacay/Soda Bike/Greaser/Outsider 5.0, Loop Enduro Pro X/Ponyboy/Slim/Kids/X350/K1) y 0 monopatines; ningún 'Accesorio'/'Accesorio de bicicleta eléctrica'/'Repuesto' se coló. En MOVILIDAD_STORE_KEYS.",
  },
  // ---------------------------------------------------------------- jardín
  // Seis tiendas para classes/cortacesped/ (tractores y cortadoras de césped), medidas el 2026-12-04
  // abriendo su contrato publicado antes de registrarlas. Ninguna se agregó por nombre: cada una
  // tiene cortadoras o tractores reales en su catálogo con precio en el contrato.
  {
    key: "sodimac",
    name: "Sodimac",
    baseUrl: "https://www.sodimac.com.uy",
    adapter: "sodimac",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note:
      "Medido 2026-12-04: la página de búsqueda (Next.js) trae los resultados en __NEXT_DATA__; 'cortadora de cesped' 16, 'tractor cortacesped' 19 (tres tractores Forest & Garden titulados 'Tractor 18 hp T18/100'). Precios en USD; los de tipo AB (tarjeta) no se toman.",
  },
  {
    key: "elsue",
    name: "Elsue",
    baseUrl: "https://elsue.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-04: WooCommerce, distribuidor Husqvarna (tractores LTH/TS, cortadoras, robots Automower).",
  },
  {
    key: "kroser",
    name: "Kroser",
    baseUrl: "https://www.kroser.com.uy",
    adapter: "fenicio",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-04: Fenicio, sección Jardín y agro > Cortacésped (Equus Loncin y otras).",
  },
  {
    key: "equus",
    name: "Equus",
    baseUrl: "https://www.equus.uy",
    adapter: "sitemap",
    sitemapUrl: "https://www.equus.uy/sitemap.xml",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note:
      "Medido 2026-12-04: plataforma propia (Sublime Solutions), sitemap de 1.921 URLs, 24 en /jardineria/tractores-y-cortadoras-de-cesped/, cada ficha con Product en JSON-LD. Su robots.txt permite todo salvo a los bots de entrenamiento.",
  },
  {
    key: "grupodos",
    name: "Grupo Dos",
    baseUrl: "https://grupodos.com.uy",
    adapter: "sitemap",
    sitemapUrl: "https://grupodos.com.uy/sitemap.xml",
    channel: "local-store",
    expectCurrency: "UYU",
    enabled: true,
    note: "Medido 2026-12-04: Next.js con sitemap de 3.738 URLs, /productos/<slug> con Product en JSON-LD.",
  },
  // Siete tiendas para classes/solar/ (paneles, inversores, baterías y kits), medidas el 2026-12-21
  // contra su Store API pública, sin clave: `/wp-json/wc/store/v1/products?search=`.
  {
    key: "nexolar",
    name: "Nexolar",
    baseUrl: "https://nexolar.uy/tienda",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-21: WooCommerce, precios en dólares.",
  },
  {
    key: "renergy",
    name: "Renergy",
    baseUrl: "https://www.renergy.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-21: WooCommerce, precios en dólares.",
  },
  {
    key: "tgc",
    name: "TGC",
    baseUrl: "https://tgc.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    userAgent: "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/paneles-solares-uruguay)",
    note: "Medido 2026-12-21: WooCommerce, precios en dólares. Corta la conexión a un User-Agent de navegador.",
  },
  {
    key: "tiempoaltiempo",
    name: "Tiempo al Tiempo",
    baseUrl: "https://www.tiempoaltiempo.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-21: WooCommerce, precios en dólares.",
  },
  {
    key: "tiendasolar",
    name: "Tienda Solar",
    baseUrl: "https://tiendasolar.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-21: WooCommerce, precios en dólares.",
  },
  {
    key: "terko",
    name: "Terko",
    baseUrl: "https://terko.com.uy",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-21: WooCommerce, precios en dólares.",
  },
  {
    key: "abitecnologia",
    name: "ABI Tecnología",
    baseUrl: "https://abitecnologia.com",
    adapter: "woocommerce",
    channel: "local-store",
    expectCurrency: "USD",
    enabled: true,
    note: "Medido 2026-12-21: WooCommerce, precios en dólares.",
  },
];

const BY_KEY = new Map(RETAIL_STORES.map((store) => [store.key, store]));

/**
 * Resolves a consumer's store list. `overrides` patches one store for one caller without editing
 * the shared registry — the chair directory scans a single Grassi collection, the household one
 * wants the whole catalogue, and neither is a property of the store itself.
 */
export function retailStores(
  keys?: readonly string[],
  overrides: Readonly<Record<string, Partial<RetailStore>>> = {}
): RetailStore[] {
  const chosen = keys?.length
    ? keys.map((key) => BY_KEY.get(key)).filter((store): store is RetailStore => Boolean(store))
    : RETAIL_STORES;
  return chosen.filter((store) => store.enabled).map((store) => ({ ...store, ...overrides[store.key] }));
}
