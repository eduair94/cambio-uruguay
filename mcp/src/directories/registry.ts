// Every directory of cambio-uruguay.com that has no tool of its own, described once: where its
// page and its API live, which filters both accept, and how one of its rows reads.
//
// The page and the API of a directory normalise the SAME query, so the filters that built an
// answer also build the link that reproduces it. The site drops a filter it does not know without
// saying so; that is why the closed lists are spelled here and checked before asking
// (search.ts), and why app/tests/unit/mcpDirectories.test.ts runs every one of them through the
// site's own normaliser: a filter renamed in the app breaks that test, not somebody's search.

import { advertLine, MOTO_CLAIMS, SALE_CLAIMS } from "../advertFacts.js";
import { DEPARTMENTS } from "../register/departments.js";
import { compact, fmt, money, PUBLIC_SITE, safeImage, slugify, type QueryValue } from "../format.js";

type Raw = Record<string, any>;

/** Free text that the site accepts only in one shape. It drops any other in silence. */
export interface ShapedFilter {
  hint: string;
  /** A number between these two. */
  number?: readonly [min: number, max: number];
  /** Read with its decimals. Any other number is a whole one: "2,3" bedrooms are not 2. */
  decimals?: true;
  pattern?: RegExp;
  /** The site's key for a name: "Ciudad de la Costa" → "ciudad-de-la-costa". */
  slug?: true;
  /** One of the options the response counts: search.ts checks it there. */
  counted?: true;
  /** A name the site matches whole: when nothing comes back, search.ts looks up how it is spelled. */
  named?: true;
}
/** A closed list of values, a sentence that says what goes there, or a shape to check. */
export type FilterSpec = readonly string[] | string | ShapedFilter;

/** What the bare numbers of a closed list measure: without it, `mar=200` was not read as a distance to the sea. */
export const FILTER_MEANING: Record<string, string> = {
  mar: "distancia al mar: frente, o hasta esa cantidad de metros",
  tamano: "pies de largo",
  memoria: "almacenamiento en GB",
  pantalla: "pulgadas",
  cilindrada: "cc: 125 = hasta 125, 300 = 126 a 300, 600 = 301 a 600, 1000 = más de 600",
  hzMin: "Hz como mínimo",
  dias: "aparecidos (publicados o vistos por primera vez) en los últimos N días",
  recent: "confirmados en su portal en los últimos N días; no es la fecha de publicación",
  hpMin: "potencia mínima en HP",
  experiencia: "no = no la exige o no lo dice",
  libreta: "no = no la exige o no lo dice",
  dice: "lo que dice el texto del aviso, todo a la vez (financia_casa = crédito de quien vende; clearing = aunque esté en el Clearing)",
  corte: "ancho de corte: chico hasta 35 cm, medio 36 a 45, grande 46 a 60, tractor 61 o más",
};

export interface DirectoryRow {
  title: string;
  /** Already formatted: "US$ 1.200", "$ 3.000/mes". */
  price?: string;
  place?: string;
  facts?: string[];
  /** The original advert or the business's own site. */
  url?: string;
  /** Its page on cambio-uruguay.com. */
  siteUrl?: string;
  image?: string;
  source?: string;
  /** What the person must know before trusting the row. */
  warning?: string;
}

export interface Directory {
  label: string;
  api: string;
  page: string;
  /** The filter that is a path of its own (`/negocios-uruguay/dentistas`): one per search, and required. */
  path?: string;
  /** Filters fixed by the directory itself: sent to the API, never shown in the link. */
  fixed?: Record<string, QueryValue>;
  /** Accepted filters, by the name they have in the URL. */
  filters: Record<string, FilterSpec>;
  /** Filters that take one option per search: with two, the page reads none. */
  single?: readonly string[];
  /** Filters the page only reads together: completes the missing one, or says what is wrong. */
  together?: (params: Record<string, QueryValue>) => string | undefined;
  /** The shared arguments of the tool → this directory's own filter names. */
  text?: string;
  department?: { key: string; as: "name" | "slug" };
  price?: { min?: string; max?: string; currency: "USD" | "UYU" };
  pageKey?: string;
  /** Orders, under this filter name; `cheap` is the one that starts from the lowest price. */
  sort?: { key: string; values: readonly string[]; cheap?: string };
  /** Facet name of the response → filter name, when they differ. */
  facets?: Record<string, string>;
  /** Field with the rows. */
  items: string;
  /** Field with how many matched. */
  total?: string;
  /** The API returns the whole list: filter it here. Its page may accept fewer filters. */
  local?: {
    haystack: (row: Raw) => string;
    match?: Record<string, (row: Raw, value: string) => boolean>;
    price?: (row: Raw) => number | undefined;
    /** Where each row is: gives the directory the filter `cerca`, which orders by distance. */
    point?: (row: Raw) => { lat: unknown; lng: unknown };
    /** The names a filter can take, read from the rows: the page wants them spelled its way. */
    names?: Record<string, (row: Raw) => readonly unknown[]>;
    /** The filters its page reads from the URL. The rest are not in the link. */
    link: readonly string[];
  };
  row: (raw: Raw) => DirectoryRow;
  /** Something every answer from this directory must carry. */
  note?: string;
}

const FLAG = ["1"] as const;
const num = (hint: string, min: number, max: number): ShapedFilter => ({ hint, number: [min, max] });
const M2_MIN = num("m² mínimos", 1, 1e7);
const M2_MAX = num("m² máximos", 1, 1e7);
const BRAND = (hint: string): ShapedFilter => ({ hint, slug: true, named: true });
const ENTRY_MAX = num("entrega inicial máxima en US$, si el texto del aviso la dice", 1, 5e5);
const YEAR = (hint: string) => num(hint, 1950, new Date().getUTCFullYear() + 1);
const site = (path: string) => `${PUBLIC_SITE}${path}`;
const seg = (value: unknown) => encodeURIComponent(String(value));
/** The page of one row; without its key there is none to link. */
const ficha = (base: string, key: unknown) => (key === undefined || key === null || key === "" ? undefined : site(`${base}/${seg(key)}`));
const NEW_USED: Record<string, string> = { new: "nuevo", used: "usado", nuevo: "nuevo", usado: "usado" };
const priceOf = (raw: Raw): string | undefined =>
  typeof raw.price === "number" ? money(raw.price, raw.currency ?? "UYU") : undefined;
const inferred = (raw: Raw) => (raw.currencyInferred ? "moneda deducida: el aviso no la dice clara" : undefined);
/** A place to measure from (search.ts turns it into a point). */
const NEAR = 'lugar o dirección ("Tres Cruces", "18 de Julio 1200"): ordena por distancia';
/** The parts worth saying. A 0 is a condition that failed ("0 && …"), never a fact. */
const words = (...parts: unknown[]): string[] =>
  parts.filter((part): part is string | number => (typeof part === "string" || typeof part === "number") && !!part).map(String);
/** What the couriers add for the postal service: app/utils/courierShipping.ts, checked by its test. */
export const POSTAL_SURCHARGE_PCT = 10;
/** What a published price covers: "parte" is one stage or session, not the whole treatment. */
const PRICE_KIND: Record<string, string> = { desde: "desde ", promo: "promoción ", parte: "por etapa o sesión, ", mensual: "por mes, " };
const has = (list: unknown, value: string) => Array.isArray(list) && list.map(String).includes(value);
const deptSlug = (value: unknown) => slugify(String(value ?? ""));

const LAND_SORTS = ["oportunidad", "recientes", "precio", "precio-desc", "m2", "superficie", "superficie-desc"];
const PRICE_SORTS = ["precio_asc", "precio_desc"];
const TECH_SORTS = [...PRICE_SORTS, "recientes", "descuento"];
/** The six technology directories: one API, each with its own kinds and filters. */
const tech = (
  label: string,
  page: string,
  categoria: string,
  tipo: readonly string[],
  own: Record<string, FilterSpec> = {}
): Directory => ({
  label,
  api: "/api/tecnologia",
  page,
  fixed: { categoria },
  single: ["hzMin"],
  filters: {
    tipo,
    modelo: { hint: "modelo, como lo listan las facetas (playstation-5-slim, ipad-air)", named: true, counted: true },
    marca: BRAND("marca"),
    estado: ["nuevo", "usado"],
    ...own,
    fuente: ["tienda", "mercadolibre", "facebook"],
    descuento: FLAG,
  },
  text: "q",
  department: { key: "departamento", as: "name" },
  price: { min: "precioMin", max: "precioMax", currency: "UYU" },
  pageKey: "pagina",
  sort: { key: "orden", values: TECH_SORTS, cheap: "precio_asc" },
  items: "items",
  total: "total",
  row: (raw) => ({
    title: raw.title,
    price: priceOf(raw),
    place: raw.department ?? raw.location ?? undefined,
    facts: words(
      NEW_USED[raw.condition],
      raw.modelLabel || raw.variantLabel,
      raw.specs?.pulgadas && `${raw.specs.pulgadas}"`,
      raw.specs?.hz && `${raw.specs.hz} Hz`,
      raw.specs?.almacenamientoGb && `${raw.specs.almacenamientoGb} GB`,
      raw.specs?.cc && `${raw.specs.cc} cc`
    ),
    url: raw.url,
    image: raw.image,
    source: raw.sellerName,
    warning: inferred(raw),
  }),
});
const STORAGE = ["64", "128", "256", "512", "1tb", "2tb"] as const;
const BUSINESS_TYPES = ["dentistas", "ferreterias", "farmacias", "veterinarias", "gomerias", "talleres-mecanicos", "cerrajerias", "opticas", "gimnasios", "peluquerias", "barberias", "carnicerias", "restaurantes", "parrilladas", "pizzerias", "hamburgueserias", "cafeterias", "panaderias", "heladerias", "fabricas-de-pastas", "rotiserias", "sushi", "bares"] as const;
/** The brands with a page of official workshops: app/utils/officialServiceBrands.json (app/tests/unit/mcpDirectories.test.ts). */
const OFFICIAL_SERVICE_BRANDS = ["audi", "baic", "bestune", "bmw", "byd", "changan", "chery", "chevrolet", "citroen", "dfsk", "dodge", "dongfeng", "faw", "fiat", "ford", "gac", "geely", "gwm", "honda", "hyundai", "jac", "jaecoo", "jaguar", "jeep", "jetour", "jmc", "karry", "land-rover", "lynk-co", "maxus", "mazda", "mercedes-benz", "mg", "mini", "mitsubishi", "nissan", "omoda", "opel", "peugeot", "porsche", "ram", "renault", "riddara", "seat", "smart", "subaru", "suzuki", "toyota", "volkswagen", "volvo", "wuling", "zxauto"] as const;

function depositRow(raw: Raw): DirectoryRow {
  return {
    title: raw.title,
    price: raw.price ? `${priceOf(raw)}${raw.perM2 ? " por m²" : ""}${raw.op === "alquiler" ? "/mes" : ""}${raw.plusVat ? " + IVA" : ""}` : undefined,
    place: words(raw.place, raw.department).join(", "),
    facts: words(raw.kind, raw.m2 && `${fmt(raw.m2)} m²`, raw.usdM2 && `US$ ${fmt(raw.usdM2, 1)} por m²`),
    url: raw.url,
    image: raw.image,
    source: raw.source,
  };
}
const DEPOSIT: Omit<Directory, "label" | "page" | "fixed"> = {
  api: "/api/depositos",
  single: ["dias"],
  filters: {
    tipo: ["galpon", "deposito", "industrial", "baulera"],
    zona: { hint: "barrio o localidad, como la escribe el sitio", named: true },
    carga: ["camiones", "playa", "trifasica", "bomberos", "muelle", "entrepiso", "montacargas", "frio"],
    comodidades: ["bano", "oficina", "estacionamiento", "vigilancia", "vestuario", "camaras"],
    condicion: ["confoto", "conprecio", "parque", "estrenar", "reciclar"],
    fuente: ["mercadolibre", "infocasas", "casasweb"],
    m2Min: M2_MIN,
    m2Max: M2_MAX,
    dias: ["7", "30", "90"],
  },
  text: "q",
  department: { key: "departamento", as: "name" },
  price: { min: "precioMin", max: "precioMax", currency: "USD" },
  pageKey: "pagina",
  sort: { key: "orden", values: ["recientes", ...PRICE_SORTS, "m2_asc", "grande"], cheap: "precio_asc" },
  items: "items",
  total: "total",
  row: depositRow,
};

function containerRow(raw: Raw): DirectoryRow {
  return {
    title: raw.title,
    price: raw.price ? `${raw.fromPrice ? "desde " : ""}${priceOf(raw)}${raw.op === "alquiler" ? "/mes" : ""}${raw.plusVat ? " + IVA" : ""}` : undefined,
    place: words(raw.neighborhood, raw.department).join(", "),
    facts: words(raw.kind, raw.feet && `${raw.feet} pies`, raw.m2 && `${fmt(raw.m2)} m²`, raw.bedrooms && `${raw.bedrooms} dorm.`, raw.state),
    url: raw.url,
    image: raw.image,
    source: raw.sellerName ?? raw.source,
    warning: inferred(raw),
  };
}
const CONTAINER: Omit<Directory, "label" | "page" | "fixed"> = {
  api: "/api/contenedores",
  filters: {
    op: ["venta", "alquiler"],
    estado: ["nuevo", "usado"],
    vende: { hint: "quién vende; la respuesta los lista (mercadolibre, facebook)", counted: true },
    m2Min: M2_MIN,
    m2Max: M2_MAX,
  },
  text: "q",
  department: { key: "departamento", as: "name" },
  price: { min: "precioMinUsd", max: "precioMaxUsd", currency: "USD" },
  pageKey: "pagina",
  sort: { key: "orden", values: [...PRICE_SORTS, "m2", "recientes"], cheap: "precio_asc" },
  items: "items",
  total: "total",
  row: containerRow,
};

function madeInUyRow(raw: Raw): DirectoryRow {
  return {
    title: raw.name,
    price: raw.priceKind === "gratis" ? "gratis" : raw.steamInfo?.price ?? undefined,
    facts: words(raw.what, Array.isArray(raw.platforms) ? raw.platforms.join(", ") : undefined),
    url: raw.url,
    siteUrl: ficha("/apps-hechas-en-uruguay", raw.id),
    image: typeof raw.image?.src === "string" && raw.image.src.startsWith("/") ? site(raw.image.src) : raw.image?.src,
  };
}

export const DIRECTORIES_BY_KEY = {
  ventas: {
    label: "Casas y apartamentos en venta",
    api: "/api/property-sales",
    page: "/venta-viviendas-uruguay",
    single: ["type", "neighborhood", "amenity", "recent"],
    filters: {
      type: ["casa", "apartamento"],
      neighborhood: { hint: 'barrio o balneario ("Pocitos", "Atlántida Sur"); una ciudad o un nombre dudoso va en text', named: true },
      bedrooms: num("dormitorios, número exacto", 0, 20),
      bathrooms: num("baños, mínimo", 1, 20),
      minArea: M2_MIN,
      maxArea: M2_MAX,
      dice: SALE_CLAIMS,
      entregaMax: ENTRY_MAX,
      parking: FLAG,
      furnished: FLAG,
      amenity: ["pool", "gym", "terrace", "garden", "barbecue", "elevator"],
      owner: FLAG,
      rentDeal: FLAG,
      minYield: { ...num("renta bruta anual estimada mínima, en %", 0, 100), decimals: true },
      recent: ["1", "3", "7"],
    },
    text: "q",
    department: { key: "department", as: "name" },
    price: { min: "minPrice", max: "maxPrice", currency: "USD" },
    pageKey: "page",
    sort: { key: "sort", values: ["opportunity", "recent", "price_asc", "price_desc", "area_desc", "rent_deal", "yield_desc"], cheap: "price_asc" },
    facets: { neighborhoods: "neighborhood", types: "type" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: raw.price?.amount ? money(raw.price.amount, raw.price.currency) : undefined,
      place: words(raw.neighborhood, raw.department).join(", "),
      facts: words(
        raw.propertyType,
        raw.bedrooms === 0 ? "monoambiente" : raw.bedrooms && `${raw.bedrooms} dorm.`,
        raw.areas?.built && `${fmt(raw.areas.built)} m²`,
        raw.expenses?.amount && `gastos comunes ${money(raw.expenses.amount, raw.expenses.currency)}`,
        raw.deal?.pct && `pide ${fmt(raw.deal.pct)} % menos que ${raw.deal.n} parecidos`,
        advertLine(raw.advert)
      ),
      url: raw.url,
      siteUrl: ficha("/venta-viviendas-uruguay", raw.key),
      warning: raw.currencyInferred ? "publicado en pesos: por el monto y la zona, son dólares" : undefined,
      image: raw.image,
      source: raw.sellerName ?? raw.source,
    }),
  },
  terrenos: {
    label: "Terrenos, chacras y campos en venta",
    api: "/api/land",
    page: "/terrenos-en-venta-uruguay",
    single: ["mar", "dias"],
    filters: {
      tipo: ["terreno", "chacra", "campo"],
      zona: { hint: 'clave "departamento/zona" ("maldonado/la-barra"); un departamento entero va en department', pattern: /^[a-z-]+\/[a-z0-9-]+$/ },
      supmin: M2_MIN,
      supmax: M2_MAX,
      entregamax: ENTRY_MAX,
      tiene: ["agua", "luz", "saneamiento", "pozo", "calle", "cercado", "barrio-privado", "esquina", "vista-al-mar", "financia", "financia-casa", "financia-banco", "permuta", "negociable", "divisible"],
      mar: ["frente", "200", "500", "1000"],
      suelo: ["urbano", "suburbano", "rural"],
      vende: ["inmobiliaria", "particular", "dueno"],
      oportunidades: FLAG,
      seco: FLAG,
      dias: ["1", "3", "7", "30"],
    },
    // The page reads a zone only next to its department, and the zone's key already names it.
    together: (params) => {
      const slugs = params.zona ? [...new Set(String(params.zona).split(",").map((zone) => zone.split("/")[0]!))] : [];
      if (!slugs.length) return undefined;
      const names = slugs.map((slug) => DEPARTMENTS.find((name) => slugify(name) === slug));
      if (names.some((name) => !name)) return `"${String(params.zona)}" no es una zona: es departamento/zona, como "maldonado/la-barra".`;
      const asked = params.departamento === undefined ? names : String(params.departamento).split(",");
      if (names.some((name) => !asked.includes(name!))) return "La zona y el departamento no coinciden.";
      params.departamento = asked.join(",");
      return undefined;
    },
    text: "q",
    department: { key: "departamento", as: "name" },
    price: { min: "preciomin", max: "preciomax", currency: "USD" },
    pageKey: "pagina",
    sort: { key: "orden", values: LAND_SORTS, cheap: "precio" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: raw.price?.amount ? `${raw.price.from ? "desde " : ""}${money(raw.price.amount, raw.price.currency)}` : undefined,
      place: words(raw.place, raw.department).join(", "),
      facts: words(
        raw.kind,
        raw.area?.m2 && `${fmt(raw.area.m2)} m²`,
        raw.usdM2 && `US$ ${fmt(raw.usdM2, 1)} por m²`,
        raw.soil?.category && `suelo ${raw.soil.category}`,
        raw.compare?.gapPct > 0 && `pide ${fmt(raw.compare.gapPct)} % menos que ${raw.compare.n} parecidos`,
        advertLine(raw.advert)
      ),
      url: raw.url,
      siteUrl: ficha("/terrenos-en-venta-uruguay", raw.key),
      image: raw.image,
      source: raw.sellerName ?? raw.source,
    }),
  },
  "depositos-alquiler": {
    label: "Depósitos, galpones y bauleras en alquiler",
    page: "/depositos-y-galpones-en-alquiler-uruguay",
    fixed: { op: "alquiler" },
    ...DEPOSIT,
  },
  "depositos-venta": {
    label: "Depósitos y galpones en venta",
    page: "/depositos-y-galpones-en-venta-uruguay",
    fixed: { op: "venta" },
    ...DEPOSIT,
  },
  contenedores: {
    label: "Contenedores, módulos y oficinas de obra",
    page: "/contenedores-uruguay",
    fixed: { ambito: "contenedores" },
    ...CONTAINER,
    filters: {
      ...CONTAINER.filters,
      tipo: ["maritimo", "modulo", "refrigerado"],
      tamano: ["10", "20", "40", "45"],
      uso: ["oficina", "bano", "deposito", "local", "obrador", "barbacoa", "vestuario"],
    },
  },
  "casas-contenedor": {
    label: "Casas contenedor",
    page: "/casas-contenedor-uruguay",
    fixed: { ambito: "casas" },
    ...CONTAINER,
    filters: { ...CONTAINER.filters, terreno: ["con", "sin", "nodice"] },
  },
  inmobiliarias: {
    label: "Inmobiliarias",
    api: "/api/agencies",
    page: "/inmobiliarias-uruguay",
    single: ["operation"],
    filters: { operation: ["rent", "sale"] },
    text: "q",
    department: { key: "department", as: "name" },
    pageKey: "page",
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.agency?.name,
      place: Array.isArray(raw.departments) ? raw.departments.slice(0, 4).join(", ") : undefined,
      facts: words(`${fmt(raw.rentals ?? 0)} en alquiler`, `${fmt(raw.sales ?? 0)} en venta`),
      siteUrl: ficha("/inmobiliarias-uruguay", raw.agency?.key),
      url: raw.agency?.profileUrl,
    }),
  },
  residenciales: {
    label: "Residenciales para adultos mayores",
    api: "/api/residenciales",
    page: "/residenciales-para-adultos-mayores-uruguay",
    filters: {
      lugar: { hint: 'barrio o localidad ("pocitos", "ciudad-de-la-costa")', slug: true },
      estado: ["habilitado", "certificado-social", "estuvo-habilitado", "registro"],
      tiene: [
        "fotos", "web", "opiniones", "medico", "enfermeria", "cuidado-24-horas", "nutricion", "fisioterapia", "psicologia", "recreacion",
        "centro-de-dia", "estadia-temporal", "demencia", "habitacion-individual", "bano-privado", "jardin", "visitas-libres", "emergencia-movil",
        "camaras", "podologia-peluqueria", "accesible",
      ],
    },
    text: "q",
    department: { key: "departamento", as: "slug" },
    pageKey: "pagina",
    sort: { key: "orden", values: ["estado", "google", "plazas", "nombre"] },
    items: "items",
    total: "matched",
    row: (raw) => ({
      title: raw.name,
      place: words(raw.address, raw.area ?? raw.locality, raw.department).join(", "),
      facts: words(
        ({ habilitado: "habilitado por el MSP", "certificado-social": "con certificado social del MIDES", "estuvo-habilitado": "estuvo habilitado, hoy no figura", registro: "sólo en el registro, sin habilitación publicada" } as Record<string, string>)[raw.status],
        raw.places && `${raw.places} plazas`,
        raw.google?.rating && `${fmt(raw.google.rating, 1)}★ en Google`,
        Array.isArray(raw.phones) && raw.phones.length && `tel. ${raw.phones.slice(0, 2).join(" / ")}`
      ),
      siteUrl: ficha("/residenciales-para-adultos-mayores-uruguay/residencial", raw.slug),
      url: raw.website,
      image: raw.photos?.[0]?.url,
    }),
    note: "La habilitación es la que publican el MSP y el MIDES; confirmala antes de decidir. Las cuotas casi nunca se publican.",
  },
  negocios: {
    label: "Comercios y locales de comida de cada zona: dentistas, ferreterías, farmacias, talleres mecánicos, peluquerías, restaurantes…",
    path: "rubro",
    api: "/api/negocios",
    page: "/negocios-uruguay",
    filters: {
      rubro: BUSINESS_TYPES,
      lugar: { hint: 'barrio o localidad ("pocitos", "atlantida")', slug: true },
      servicio: { hint: 'clave en singular ("implante", "brackets"); la respuesta las lista', slug: true, counted: true },
      opinan: ["precio", "dolor", "resultado", "explican", "rapidez", "trato"],
      abre: ["24-horas", "sabado", "domingo", "tarde"],
      tiene: ["whatsapp", "web", "precios", "gratis", "opiniones"],
    },
    text: "q",
    department: { key: "departamento", as: "slug" },
    pageKey: "pagina",
    sort: { key: "orden", values: ["destacados", "opiniones", "nombre"] },
    items: "items",
    total: "matched",
    row: (raw) => ({
      title: raw.name,
      place: words(raw.address, raw.place).join(", "),
      facts: words(
        raw.rating && `${fmt(raw.rating, 1)}★ (${fmt(raw.reviews ?? 0)} opiniones en Google)`,
        Array.isArray(raw.official) && raw.official.length && `service oficial de ${raw.official.map((brand: Raw) => brand.name).join(", ")}`,
        Array.isArray(raw.services) && raw.services.length ? raw.services.slice(0, 6).join(", ") : undefined,
        ...(Array.isArray(raw.prices) ? raw.prices : []).slice(0, 4).map((price: Raw) => `${price.service}: ${price.amount > 0 ? `${PRICE_KIND[price.kind] ?? ""}${money(price.amount, price.currency)}` : "sin costo"}`)
      ),
      siteUrl: raw.rubro && raw.id ? site(`/negocios-uruguay/${seg(raw.rubro)}/local/${seg(raw.id)}`) : undefined,
    }),
  },
  motos: {
    label: "Motos usadas",
    api: "/api/motos",
    page: "/motos-usadas-uruguay",
    single: ["dias"],
    filters: {
      marca: BRAND('marca ("honda", "royal-enfield")'),
      modelo: { hint: 'clave "marca-modelo" ("honda-cb-190")', slug: true, named: true },
      cilindrada: ["hasta-125", "126-250", "mas-250"],
      ccMin: num("cc mínimos", 1, 3_000),
      ccMax: num("cc máximos", 1, 3_000),
      tipo: ["calle", "naked", "scooter", "doble-proposito", "deportiva", "custom", "chopper", "crucero", "cross", "enduro", "trial", "turismo", "mini"],
      combustible: ["nafta", "electrica", "hibrida", "diesel"],
      vendedor: ["dealer", "private"],
      anioDesde: YEAR("año mínimo"),
      anioHasta: YEAR("año máximo"),
      kmMax: num("kilómetros máximos", 0, 1e6),
      dice: MOTO_CLAIMS,
      entregaMax: ENTRY_MAX,
      color: ["negro", "blanco", "rojo", "azul", "gris", "plata", "verde", "naranja", "amarillo", "celeste", "bordo", "beige", "marron", "dorado", "violeta"],
      dias: ["1", "3", "7", "30"],
      bajo: FLAG,
      sinRiesgo: FLAG,
      unicoDueno: FLAG,
      fuente: ["mercadolibre", "facebook"],
    },
    text: "q",
    department: { key: "departamento", as: "name" },
    price: { min: "precioMinUsd", max: "precioMaxUsd", currency: "USD" },
    pageKey: "page",
    sort: { key: "sort", values: ["recent", "price_asc", "price_desc", "km_asc", "year_desc", "cc_asc", "cc_desc"], cheap: "price_asc" },
    facets: { brands: "marca", models: "modelo", types: "tipo", bands: "cilindrada" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: raw.priceUsd ? `${money(raw.priceUsd, "USD")}${raw.currency === "UYU" && raw.price ? ` (${money(raw.price)})` : ""}` : priceOf(raw),
      place: words(raw.neighborhood, raw.department).join(", "),
      facts: words(
        raw.year,
        typeof raw.km === "number" ? `${fmt(raw.km)} km` : undefined,
        raw.displacement && `${raw.displacement} cc`,
        raw.fuel === "nafta" ? undefined : raw.fuel,
        Array.isArray(raw.risks) && raw.risks.length ? "el aviso declara un riesgo" : undefined,
        advertLine(raw.advert)
      ),
      url: raw.permalink,
      siteUrl: ficha("/motos-usadas-uruguay/aviso", raw.key),
      image: raw.picture,
      source: raw.sourceName ?? raw.source,
      warning: inferred(raw),
    }),
  },
  repuestos: {
    label: "Repuestos de autos y autos por partes",
    api: "/api/repuestos",
    page: "/repuestos-de-autos-uruguay",
    single: ["marca"],
    filters: {
      tipo: ["vehiculos"],
      marca: BRAND('marca del auto ("volkswagen", "mercedes-benz")'),
      modelo: { hint: 'clave "marca-modelo" ("volkswagen-gol"), pide marca', counted: true },
      anio: { hint: "año del auto", number: [1970, new Date().getUTCFullYear() + 1] },
      sistema: ["carroceria", "iluminacion", "vidrios", "motor", "transmision", "suspension", "frenos", "electricidad", "climatizacion", "interior", "ruedas", "otros"],
      pieza: { hint: 'clave de la pieza ("paragolpes", "farol-trasero"); la respuesta las lista', counted: true },
      estado: ["usado", "nuevo"],
      lado: ["izquierdo", "derecho"],
      posicion: ["delantero", "trasero"],
      vendedor: ["gil", "aler", "diego", "mercadolibre"],
    },
    together: (params) => {
      if (params.modelo && !params.marca) return 'El filtro "modelo" pide también "marca" (modelo=volkswagen-gol con marca=volkswagen).';
      const ignored = ["sistema", "pieza", "estado", "lado", "posicion", "precioMin", "precioMax", "orden"].filter((key) => params[key] !== undefined);
      return params.tipo && ignored.length ? `Un auto que se vende por partes no tiene ${ignored.join(", ")}: sacá eso o sacá tipo=vehiculos.` : undefined;
    },
    text: "q",
    price: { min: "precioMin", max: "precioMax", currency: "UYU" },
    pageKey: "pagina",
    sort: { key: "orden", values: ["recientes", ...PRICE_SORTS], cheap: "precio_asc" },
    facets: { brands: "marca", models: "modelo", systems: "sistema", pieces: "pieza", conditions: "estado" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: raw.price ? priceOf(raw) : "a consultar",
      place: raw.department ?? undefined,
      facts: words(
        raw.condition,
        Array.isArray(raw.modelNames) && raw.modelNames.length ? `para ${raw.brand} ${raw.modelNames.slice(0, 4).join(", ")}` : raw.brand,
        raw.yearFrom && `${raw.yearFrom}${raw.yearTo && raw.yearTo !== raw.yearFrom ? `–${raw.yearTo}` : ""}`
      ),
      url: raw.url,
      image: raw.image,
      source: raw.sellerName ?? raw.source,
    }),
    note: "Confirmá con el vendedor que la pieza va en tu auto (número de motor o de pieza).",
  },
  desarmaderos: {
    label: "Desarmaderos y autopartes",
    api: "/api/desarmaderos",
    page: "/desarmaderos-de-autos-uruguay",
    filters: { tipo: ["desarmadero", "autopartes"] },
    text: "q",
    department: { key: "departamento", as: "slug" },
    items: "entries",
    local: {
      haystack: (raw) => words(raw.name, raw.address, raw.barrio, raw.locality, raw.department).join(" "),
      match: { tipo: (raw, value) => raw.kind === value, departamento: (raw, value) => deptSlug(raw.department) === value },
      link: ["q", "departamento", "tipo"],
    },
    row: (raw) => ({
      title: raw.name,
      place: words(raw.address, raw.barrio, raw.department).join(", "),
      facts: words(raw.kind, raw.rating?.value && `${fmt(raw.rating.value, 1)}★ (${fmt(raw.rating.count ?? 0)} opiniones en Google)`),
    }),
    note: "El teléfono de cada uno se ve en la página del directorio.",
  },
  services: {
    label: "Services oficiales de autos: los talleres que nombra cada marca",
    api: "/api/services-oficiales",
    page: "/services-oficiales-de-autos-uruguay",
    path: "marca",
    filters: { marca: OFFICIAL_SERVICE_BRANDS },
    text: "q",
    department: { key: "departamento", as: "slug" },
    items: "cards",
    local: {
      haystack: (raw) => words(raw.name, raw.address, raw.locality, raw.department).join(" "),
      match: { departamento: (raw, value) => deptSlug(raw.department) === value },
      link: ["departamento"],
    },
    row: (raw) => ({
      title: raw.name,
      place: words(raw.address, raw.locality === raw.department ? undefined : raw.locality, raw.department).join(", "),
      facts: words(
        ({ mecanica: "mecánica", chapa: "sólo chapa y pintura, no hace el service", ambos: "mecánica, chapa y pintura" } as Record<string, string>)[raw.work],
        Array.isArray(raw.phones) && raw.phones.length && `tel. ${raw.phones.slice(0, 2).join(" / ")}`,
        raw.listing?.rating && `${fmt(raw.listing.rating, 1)}★ (${fmt(raw.listing.reviews ?? 0)} opiniones en Google)`,
        raw.seenAt && `la marca lo nombraba el ${raw.seenAt}`
      ),
      url: raw.url,
      siteUrl: raw.listing?.slug ? site(`/negocios-uruguay/talleres-mecanicos/local/${seg(raw.listing.slug)}`) : undefined,
    }),
    note: "«Oficial» quiere decir que la marca lo nombra en su sitio de Uruguay; no es una recomendación. Para otros talleres usá negocios con rubro=talleres-mecanicos.",
  },
  cortacesped: {
    label: "Cortadoras de césped, tractores y robots",
    api: "/api/cortacesped",
    page: "/cortadoras-de-cesped-uruguay",
    single: ["hpMin"],
    filters: {
      tipo: ["cortadora", "tractor", "robot"],
      motor: ["nafta", "electrica", "bateria", "manual"],
      estado: ["nuevo", "usado"],
      marca: BRAND("marca"),
      corte: ["chico", "medio", "grande", "tractor"],
      hpMin: ["4", "6", "15", "20"],
      recolector: FLAG,
      autopropulsada: FLAG,
      mulching: FLAG,
      fuente: ["tienda", "mercadolibre", "facebook"],
    },
    text: "q",
    department: { key: "departamento", as: "name" },
    price: { min: "precioMinUsd", max: "precioMaxUsd", currency: "USD" },
    pageKey: "pagina",
    sort: { key: "orden", values: [...PRICE_SORTS, "recientes", "corte", "potencia", "descuento"], cheap: "precio_asc" },
    facets: { kinds: "tipo", motors: "motor", conditions: "estado", brands: "marca" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: priceOf(raw),
      place: raw.department ?? raw.location ?? undefined,
      facts: words(NEW_USED[raw.condition], raw.variantLabel, raw.cutCm && `corte ${raw.cutCm} cm`, raw.hp && `${raw.hp} HP`),
      url: raw.url,
      image: raw.image,
      source: raw.sellerName,
      warning: inferred(raw),
    }),
  },
  consolas: tech(
    "Consolas",
    "/consolas-uruguay",
    "consola",
    ["ps5", "ps4", "ps3", "ps2", "psp", "xbox-series", "xbox-one", "xbox-360", "switch-2", "switch", "wii", "nintendo-ds", "pc-portatil", "retro", "otra"],
    { memoria: STORAGE }
  ),
  tablets: tech("Tablets", "/tablets-uruguay", "tablet", ["ipad", "galaxy-tab", "otras"], {
    pantalla: ["chica", "mediana", "grande", "maxima"],
    memoria: STORAGE,
    chip: FLAG,
  }),
  monitores: tech("Monitores", "/monitores-uruguay", "monitor", ["oficina", "gamer", "ultraancho"], {
    pantalla: ["22", "24", "27", "32", "34"],
    resolucion: ["fhd", "qhd", "4k"],
    hzMin: ["100", "144", "165", "240"],
    panel: ["ips", "va", "oled"],
    curvo: FLAG,
  }),
  smartwatches: tech("Smartwatches", "/smartwatches-uruguay", "smartwatch", ["apple-watch", "galaxy-watch", "garmin", "otros"], { chip: FLAG }),
  lectores: tech("Lectores de libros electrónicos (Kindle, Kobo)", "/lectores-de-libros-uruguay", "ereader", ["kindle", "kobo", "otros"], {
    memoria: ["64", "128"],
  }),
  proyectores: tech("Proyectores", "/proyectores-uruguay", "proyector", ["proyector", "mini"]),
  cuatriciclos: tech("Cuatriciclos y UTV", "/cuatriciclos-uruguay", "cuatriciclo", ["cuatriciclo", "utv", "infantil"], {
    cilindrada: ["125", "300", "600", "1000"],
  }),
  solar: {
    label: "Paneles solares, inversores, baterías y kits",
    api: "/api/solar/equipos",
    page: "/paneles-solares-uruguay/equipos",
    single: ["marca"],
    filters: {
      tipo: ["panel", "inversor", "bateria", "kit", "instalado"],
      sistema: ["ongrid", "hibrido", "offgrid"],
      marca: { hint: "marca", named: true },
      vende: ["mercadolibre", "nexolar", "renergy", "tgc", "tiempoaltiempo", "tiendasolar", "terko", "abitecnologia"],
    },
    text: "q",
    price: { min: "precioMinUsd", max: "precioMaxUsd", currency: "USD" },
    pageKey: "pagina",
    sort: { key: "orden", values: [...PRICE_SORTS, "unidad", "recientes"], cheap: "precio_asc" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: priceOf(raw),
      facts: words(raw.kind, raw.kw && `${fmt(raw.kw, 1)} kW`, raw.kwh && `${fmt(raw.kwh, 1)} kWh`, raw.system),
      url: raw.url,
      image: raw.image,
      source: raw.sellerName,
    }),
  },
  "componentes-pc": {
    label: "Componentes de PC en venta (nuevos y usados)",
    api: "/api/computadoras/ofertas",
    page: "/componentes-pc-uruguay",
    filters: {
      pieza: ["cpu", "gpu", "ram", "storage", "motherboard", "psu", "case", "cooler"],
      modelo: { hint: 'clave del modelo ("ram:ddr4:16"); la respuesta las lista', pattern: /^[a-z]+:[a-z0-9:.-]+$/i },
      estado: ["nuevo", "usado"],
      vende: { hint: "vendedor (mercadolibre, facebook, thot…)", counted: true },
      zocalo: ["AM5", "AM4", "LGA1851", "LGA1700", "LGA1200", "LGA1151"],
      ddr: ["ddr5", "ddr4", "ddr3"],
      buenas: FLAG,
    },
    text: "q",
    price: { min: "precioMinUsd", max: "precioMaxUsd", currency: "USD" },
    pageKey: "pagina",
    sort: { key: "orden", values: ["oferta", "precio_asc", "precio_desc", "rendimiento", "relacion", "recientes"], cheap: "precio_asc" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: priceOf(raw),
      place: raw.department ?? undefined,
      facts: words(raw.label, NEW_USED[raw.condition], raw.medianUsd && `mediana del modelo ${money(raw.medianUsd, "USD")}`),
      url: raw.url,
      image: raw.image,
      source: raw.sellerName ?? raw.source,
      warning: raw.credible === false ? "precio que no parece real" : inferred(raw),
    }),
  },
  "hogar-avisos": {
    label: "Avisos para equipar la casa (electrodomésticos, muebles, colchones…)",
    api: "/api/equipar/productos",
    page: "/equipar-casa-uruguay/productos",
    single: ["categoria", "variante", "condicion", "fuente", "marca"],
    filters: {
      categoria: [
        "heladera", "lavarropas", "cocina", "sommier", "ropero", "colchon", "calefon", "cuchillo", "microondas", "mesa-sillas", "mixer", "sabanas", "tv",
        "aspiradora", "escurridor", "toallas", "aire-acondicionado", "ventilador", "sofa", "estufa", "vasos", "almohada", "cafetera", "cubiertos", "sarten",
        "impresora", "horno-electrico", "acolchado", "tostadora", "olla", "pava", "vajilla", "plancha", "limpieza", "tacho", "secarropas", "cortina-bano",
        "deshumidificador", "tabla-picar",
      ],
      variante: { hint: "clave de la variante, pide categoria", counted: true },
      condicion: ["nuevo", "usado"],
      fuente: ["mercadolibre", "facebook", "tienda"],
      marca: BRAND("marca"),
    },
    together: (params) => (params.variante && !params.categoria ? 'El filtro "variante" pide también "categoria".' : undefined),
    text: "q",
    price: { min: "precioMin", max: "precioMax", currency: "UYU" },
    pageKey: "page",
    sort: { key: "orden", values: [...PRICE_SORTS, "reciente"], cheap: "precio_asc" },
    facets: { categorias: "categoria", variantes: "variante", marcas: "marca" },
    items: "items",
    total: "total",
    row: (raw) => ({
      title: raw.title,
      price: priceOf(raw),
      place: raw.location ?? undefined,
      facts: words(raw.categoryLabel, raw.variantLabel, NEW_USED[raw.condition]),
      url: raw.url,
      image: raw.image,
      source: raw.sellerName,
    }),
  },
  emprendimientos: {
    label: "Emprendimientos de Instagram",
    api: "/api/emprendimientos",
    page: "/emprendimientos-de-instagram-uruguay",
    single: ["rubro"],
    filters: {
      rubro: [
        "impresion-3d-y-laser", "arte-y-artesanias", "regalos-y-papeleria", "ninos", "comida", "tecnologia", "servicios", "accesorios", "belleza", "otros",
        "mascotas", "ropa", "deporte", "autos-y-motos", "hogar-y-deco", "mate-y-bebidas", "plantas",
      ],
      raros: FLAG,
      solo: FLAG,
    },
    text: "q",
    department: { key: "depto", as: "slug" },
    pageKey: "pagina",
    sort: { key: "orden", values: ["descubrir", "nuevos", "activos", "chicos"] },
    items: "items",
    total: "matched",
    row: (raw) => ({
      title: raw.name,
      place: words(raw.barrio, raw.departamento).join(", "),
      facts: words(raw.summary, Array.isArray(raw.tags) ? raw.tags.slice(0, 4).join(", ") : undefined, raw.envios === "todo-el-pais" ? "envía a todo el país" : raw.envios === "local" && "retiro o envío en su zona"),
      url: raw.handle ? `https://www.instagram.com/${seg(raw.handle)}/` : undefined,
      siteUrl: ficha("/emprendimientos-de-instagram-uruguay/cuenta", raw.handle),
      source: raw.handle ? `@${raw.handle}` : undefined,
    }),
    note: "Estar en el directorio no es una recomendación ni una garantía.",
  },
  tiendas: {
    label: "Tiendas online",
    api: "/api/stores",
    page: "/tiendas-online-uruguay",
    filters: {
      rubro: ["electrodomesticos", "bicicletas", "motos", "muebles", "celulares", "hogar", "supermercado", "moda", "deportes", "ferreteria", "tecnologia", "farmacia", "general", "colchones"],
    },
    text: "q",
    items: "stores",
    local: {
      haystack: (raw) => words(raw.name, raw.domain, ...(raw.rubros ?? [])).join(" "),
      match: { rubro: (raw, value) => has(raw.rubros, value) },
      link: [],
    },
    row: (raw) => ({
      title: raw.name,
      facts: words(raw.domain, (raw.rubros ?? []).join(", "), raw.google && `${fmt(raw.google.rating, 1)}★ (${fmt(raw.google.reviews)} en Google)`, raw.trustpilot?.score && `${fmt(raw.trustpilot.score, 1)}★ (${fmt(raw.trustpilot.reviews ?? 0)} en Trustpilot)`),
      url: raw.domain ? `https://${raw.domain}` : undefined,
      siteUrl: raw.hasProfile ? ficha("/tiendas-online-uruguay", raw.key) : undefined,
    }),
    note: "Son señales públicas con fecha, no un veredicto de confianza; el detalle de una, con check_online_store.",
  },
  couriers: {
    label: "Couriers (compras en el exterior)",
    api: "/api/couriers",
    page: "/couriers-uruguay",
    filters: {},
    text: "q",
    items: "couriers",
    local: { haystack: (raw) => words(raw.name, raw.modality, raw.note).join(" "), link: [] },
    row: (raw) => ({
      title: raw.name,
      price: raw.perKgUsd ? `US$ ${fmt(raw.perKgUsd, 2)} por kg` : undefined,
      facts: words(
        raw.modality,
        raw.transit,
        // The cheapest per kilo is not the cheapest parcel: one of them adds a US$ 75 clearance.
        raw.baseUsd && `más US$ ${fmt(raw.baseUsd, 2)}${raw.baseIvaExcluded ? " + IVA" : ""} fijos por envío${/manejo/i.test(raw.note ?? "") ? " (es el «manejo» de la nota: va una sola vez)" : ""}`,
        ...(Array.isArray(raw.extraFees) ? raw.extraFees : []).map(
          (fee: Raw) => fee.usd && `${fee.label}${fee.kind === "optional" ? " (opcional)" : ""}: ${fee.approximate ? "≈ " : ""}US$ ${fmt(fee.usd, 2)}${fee.when ? ` (${fee.when})` : ""}`
        ),
        raw.perKgUsd && (raw.rateIncludesSurcharge ? "tarifa con todo incluido" : `más ${POSTAL_SURCHARGE_PCT} % de tasa postal (TFSPU) sobre la tarifa y el cargo fijo`),
        raw.note,
        raw.rating && `${fmt(raw.rating, 1)}★`
      ),
      url: raw.website,
    }),
    note: "Lo que cuesta un envío: el precio por kilo por los kilos, más el cargo fijo, la tasa postal y los adicionales de su fila. Si la nota da un precio para ese peso (un tramo, un mínimo o un paquete chico), manda ése. Con franquicia una compra no paga aranceles, pero sí IVA: sólo se salva la de Estados Unidos hasta el tope por compra, y si lo pasa paga sobre el total. No digas que no paga impuestos sin leer https://cambio-uruguay.com/franquicia-aduana-uruguay con read_page.",
  },
  prestamos: {
    label: "Préstamos: bancos, cooperativas y financieras",
    api: "/api/prestamos",
    page: "/prestamos-uruguay",
    filters: { tipo: ["banco", "cooperativa", "financiera", "fintech"] },
    text: "q",
    items: "lenders",
    local: {
      haystack: (raw) => words(raw.name, raw.type, raw.note).join(" "),
      match: { tipo: (raw, value) => raw.type === value },
      link: [],
    },
    row: (raw) => ({
      title: raw.name,
      price: raw.teaPct ? `TEA ${fmt(raw.teaPct, 1)} %${raw.rate?.plusVat ? " + IVA" : ""}` : "tasa sin publicar",
      facts: words(raw.type, raw.maxAmount && `hasta ${money(raw.maxAmount, raw.currency ?? "UYU")}`, raw.maxTermMonths && `hasta ${raw.maxTermMonths} meses`, Array.isArray(raw.requirements) ? raw.requirements.join("; ") : undefined, raw.note),
      url: raw.website,
    }),
    note: "Tasas de referencia publicadas: la que te ofrezcan depende de tu perfil. No es una recomendación financiera.",
  },
  llamados: {
    label: "Llamados públicos (trabajo en el Estado)",
    api: "/api/llamados",
    page: "/llamados-publicos-uruguay",
    filters: { estudios: "estudio mínimo que pide: primaria, ciclo básico, bachillerato, terciario…", experiencia: ["no", "si"], libreta: ["no", "si"] },
    text: "q",
    department: { key: "departamento", as: "slug" },
    items: "calls",
    local: {
      haystack: (raw) => words(raw.title, raw.employer, raw.summary, raw.studies, ...(raw.departments ?? [])).join(" "),
      match: {
        departamento: (raw, value) => (raw.departments ?? []).some((name: string) => deptSlug(name) === value),
        estudios: (raw, value) => deptSlug(raw.studies).includes(deptSlug(value)),
        // Like the page: `false` is an experience that adds points, and a licence nobody mentions.
        experiencia: (raw, value) => (raw.experience === true) === (value === "si"),
        libreta: (raw, value) => (raw.licence === true) === (value === "si"),
      },
      link: [],
    },
    row: (raw) => ({
      title: raw.title,
      place: words(raw.employer, (raw.departments ?? []).join(", ")).join(" — "),
      facts: words(
        raw.closesOn && `cierra el ${raw.closesOn}`,
        raw.positions && `${raw.positions} puesto${raw.positions === 1 ? "" : "s"}`,
        raw.studies ? `pide ${raw.studies}` : "el portal no dice qué estudios pide",
        typeof raw.experience === "boolean" ? (raw.experience ? "pide experiencia" : "la experiencia suma puntos, no es obligatoria") : "el portal no dice si pide experiencia",
        raw.licence && "pide libreta de conducir",
        (raw.ageMin || raw.ageMax) && `edad: ${words(raw.ageMin && `desde ${raw.ageMin}`, raw.ageMax && `hasta ${raw.ageMax}`).join(" ")}`,
        raw.student && "para quien está estudiando",
        raw.draw && "hay sorteo",
        Array.isArray(raw.quotas) && raw.quotas.length && `cupos: ${raw.quotas.join(", ")}`,
        raw.pay ? `sueldo ${typeof raw.pay === "string" ? raw.pay : "publicado en el llamado"}` : undefined,
        raw.summary
      ),
      url: raw.id ? `https://www.uruguayconcursa.gub.uy/llamado/${seg(raw.id)}` : undefined,
    }),
  },
  "apps-uruguayas": {
    label: "Apps hechas en Uruguay",
    api: "/api/apps-hechas",
    page: "/apps-hechas-en-uruguay",
    fixed: { coleccion: "apps" },
    filters: {
      tema: ["plata", "transporte", "dia-a-dia", "negocios", "salidas", "herramientas", "deporte", "codigo-abierto"],
      plataforma: ["web", "android", "ios", "windows", "mac", "api", "biblioteca"],
      precio: ["gratis", "parte-paga", "pago"],
    },
    text: "q",
    pageKey: "pagina",
    items: "items",
    total: "matched",
    row: madeInUyRow,
  },
  "juegos-uruguayos": {
    label: "Juegos hechos en Uruguay",
    api: "/api/apps-hechas",
    page: "/juegos-hechos-en-uruguay",
    fixed: { coleccion: "juegos" },
    filters: {
      plataforma: ["web", "android", "ios", "windows", "mac", "linux", "consola"],
      precio: ["gratis", "parte-paga", "pago"],
    },
    text: "q",
    pageKey: "pagina",
    items: "items",
    total: "matched",
    row: madeInUyRow,
  },
  "ideas-de-negocio": {
    label: "Proyectos de incubadoras para retomar",
    api: "/api/incubadoras/ideas",
    page: "/ideas-de-negocio-para-retomar-uruguay",
    filters: {
      sector: ["salud", "finanzas", "movilidad", "construccion", "cultura", "educacion", "alimentos", "industria", "agro", "turismo", "empresas", "comercio", "mascotas"],
    },
    text: "q",
    items: "ideas",
    local: {
      haystack: (raw) => words(raw.name, raw.sector, raw.idea).join(" "),
      match: { sector: (raw, value) => raw.sector === value },
      link: [],
    },
    row: (raw) => ({
      title: raw.name,
      facts: words(raw.sector, raw.startYear, raw.idea),
      siteUrl: raw.slug ? ficha("/ideas-de-negocio-para-retomar-uruguay", raw.slug) : undefined,
    }),
  },
  armadores: {
    label: "Armadores de muebles (Montevideo)",
    api: "/api/armadores",
    page: "/armadores-de-muebles-montevideo",
    single: ["mueble", "barrio"],
    filters: { barrio: "barrio de Montevideo", mueble: ["ropero", "cama", "cucheta", "comoda", "mesa-de-luz", "escritorio", "rack", "biblioteca", "cocina", "mesa", "bano", "colgado"] },
    text: "q",
    items: "entries",
    local: {
      haystack: (raw) => words(raw.name, raw.summary, raw.base?.barrio, ...(raw.services ?? [])).join(" "),
      match: {
        barrio: (raw, value) =>
          deptSlug(raw.base?.barrio) === deptSlug(value) || !!raw.coverage?.allMontevideo || (raw.coverage?.barrios ?? []).some((name: string) => deptSlug(name) === deptSlug(value)),
        mueble: (raw, value) => (raw.prices ?? []).some((price: Raw) => price.item === value),
      },
      names: { barrio: (raw) => [raw.base?.barrio, ...(raw.coverage?.barrios ?? [])] },
      link: ["q", "barrio", "mueble"],
    },
    row: (raw) => ({
      title: raw.name,
      place: words(raw.base?.barrio, raw.base?.department).join(", "),
      facts: words(
        raw.summary,
        ...(raw.prices ?? []).slice(0, 3).map((price: Raw) => `${price.label}: ${price.kind === "from" ? "desde " : ""}${money(price.amount, price.currency)}`),
        raw.rating?.value && `${fmt(raw.rating.value, 1)}★`
      ),
      url: raw.url,
      image: raw.image,
      source: raw.source,
    }),
  },
  "sucursales-cambio": {
    label: "Sucursales de casas de cambio y bancos (dirección y horario)",
    api: "/api/branches",
    page: "/sucursal",
    filters: { cerca: NEAR, casa: 'clave de la casa ("brou", "gales", "cambilex")' },
    text: "q",
    department: { key: "departamento", as: "name" },
    items: "branches",
    local: {
      haystack: (raw) => words(raw.casaName, raw.name, raw.addressLabel ?? raw.address, raw.locality, raw.deptLabel).join(" "),
      match: {
        casa: (raw, value) => slugify(String(raw.origin)) === slugify(value) || slugify(String(raw.casaName)) === slugify(value),
        departamento: (raw, value) => deptSlug(raw.deptLabel) === deptSlug(value),
      },
      point: (raw) => ({ lat: raw.lat, lng: raw.lng }),
      link: [],
    },
    row: (raw) => ({
      title: words(raw.casaName, raw.name).join(": "),
      place: words(raw.addressLabel ?? raw.address, raw.locality, raw.deptLabel).join(", "),
      facts: words(raw.hoursLabel ?? raw.hours, (raw.phoneLabel ?? raw.phone) && `tel. ${raw.phoneLabel ?? raw.phone}`),
      siteUrl: ficha("/sucursal", raw.slug),
    }),
    note: "El precio de cada casa está en best_house y get_rates: acá, dónde queda y a qué hora abre según su registro. Confirmá el horario antes de ir.",
  },
  "redes-de-pago": {
    label: "Sucursales de Redpagos, Correo y bancos",
    api: "/api/cash-points",
    page: "/mapa",
    filters: { cerca: NEAR, red: ["redpagos", "gales", "correo", "brou", "santander", "bbva", "scotiabank", "heritage"] },
    text: "q",
    items: "",
    local: {
      haystack: (raw) => words(raw.label, raw.name, raw.address, raw.locality).join(" "),
      match: { red: (raw, value) => raw.network === value },
      point: (raw) => ({ lat: raw.lat, lng: raw.lng }),
      link: [],
    },
    row: (raw) => ({ title: words(raw.label, raw.name).join(": "), place: words(raw.address, raw.locality).join(", "), facts: words(raw.hours) }),
    note: "No están Abitab ni el BHU (no dejan leer su lista): no digas que no hay ni que ésta es la más cercana de todas. Para casas de cambio usá sucursales-cambio.",
  },
  "cambios-de-precio": {
    label: "Bajas y subas de precio de la semana",
    api: "/api/price-changes",
    page: "/cambios-de-precio-uruguay",
    filters: { rubro: ["alquiler", "venta", "autos", "celulares", "equipar", "movilidad", "sillas"], direccion: ["baja", "suba"] },
    text: "q",
    items: "snapshot.changes",
    local: {
      haystack: (raw) => words(raw.title, raw.sellerName).join(" "),
      match: { rubro: (raw, value) => raw.vertical === value, direccion: (raw, value) => raw.direction === value },
      link: [],
    },
    row: (raw) => ({
      title: raw.title,
      price: money(raw.to, raw.currency),
      facts: words(raw.vertical, `antes ${money(raw.from, raw.currency)}`, raw.at && `cambió el ${raw.at}`),
      url: raw.external ? raw.url : undefined,
      siteUrl: !raw.external && typeof raw.url === "string" && raw.url.startsWith("/") ? site(raw.url) : undefined,
      source: raw.sellerName,
    }),
  },
} as const satisfies Record<string, Directory>;

export type DirectoryKey = keyof typeof DIRECTORIES_BY_KEY;
export const DIRECTORY_KEYS = Object.keys(DIRECTORIES_BY_KEY) as [DirectoryKey, ...DirectoryKey[]];
export const directoryOf = (key: DirectoryKey): Directory => DIRECTORIES_BY_KEY[key];

/** A filter that is a path of its own (`/negocios-uruguay/dentistas`), not one of the URL. */
export function routeOf(key: DirectoryKey, params: Record<string, QueryValue>): { api: string; page: string; params: Record<string, QueryValue> } {
  const directory = directoryOf(key);
  if (!directory.path) return { api: directory.api, page: directory.page, params };
  const { [directory.path]: segment, ...rest } = params;
  return { api: `${directory.api}/${seg(segment)}`, page: `${directory.page}/${seg(segment)}`, params: rest };
}

/** A row ready to travel: no empty fields, and only photos and links a client may use. */
export function cleanRow(row: DirectoryRow): DirectoryRow {
  const link = (value: unknown) => (typeof value === "string" && /^https?:\/\//i.test(value) ? value : undefined);
  return compact({
    ...row,
    title: String(row.title ?? "").replace(/\s+/g, " ").trim().slice(0, 160) || "Sin título",
    place: row.place || undefined,
    facts: row.facts?.length ? row.facts.map((fact) => fact.replace(/\s+/g, " ").trim().slice(0, 220)) : undefined,
    url: link(row.url),
    siteUrl: link(row.siteUrl),
    image: safeImage(row.image),
  } as unknown as Record<string, unknown>) as unknown as DirectoryRow;
}
