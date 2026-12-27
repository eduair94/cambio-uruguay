// The price lists Uruguayan container companies publish on their own sites.
//
// Two kinds of page. Multicontainer's shop has a public Store API with the price of each model. The
// others print their list in a page, and each row below was read by a person: the job only re-reads the
// page and publishes the row while the page still says that text next to that price. A page that
// changed drops its rows and says so in the log; nobody's price is ever guessed.
//
// Left out on 26/12/2026: Living Containers (its offers had expired), Tu Casa Containers (every product
// of its shop at price 0) and Multicontainer's stock in Peru.
import { fetchText } from "../retail/net";
import { parseWooProducts, wooPricing } from "../retail/sources/woocommerce";
import type { RetailListing, RetailSourceResult } from "../retail/types";
import { ATTR } from "./build";

export interface CompanyModel {
  id: string;
  /** Our own words, with the facts the page states: size, surface, bedrooms. */
  title: string;
  priceUsd: number;
  /** What the page prints: `price` has to follow `name` within {@link NEAR} characters. */
  name: string;
  price: string;
  m2?: number;
  bedrooms?: number;
  /** One unit at one price; every other row is where a model starts. */
  exact?: true;
}
interface CompanyPage {
  key: string;
  seller: string;
  /** The page read, and the one the card links to when it is another. */
  url: string;
  link?: string;
  models: readonly CompanyModel[];
}

const NEAR = 220;

export const COMPANY_PAGES: readonly CompanyPage[] = [
  {
    key: "contenedorescasas",
    seller: "Contenedores Casas",
    url: "https://contenedorescasas.uy/precios/",
    models: [
      { id: "casa-20", title: "Casa contenedor de 20 pies, monoambiente", priceUsd: 9_500, name: "Casa contenedor de 20 pies (monoambiente)", price: "9.500", m2: 15, bedrooms: 0 },
      { id: "casa-1d", title: "Casa contenedor de 1 dormitorio, 40 pies High Cube", priceUsd: 15_000, name: "Casa contenedor de 1 dormitorio 1 ×", price: "15.000", m2: 30, bedrooms: 1 },
      { id: "casa-2d-compacta", title: "Casa contenedor de 2 dormitorios compacta, 40 pies High Cube", priceUsd: 15_000, name: "Casa contenedor de 2 dormitorios , compacta", price: "15.000", m2: 30, bedrooms: 2 },
      { id: "casa-2d-45", title: "Casa contenedor de 2 dormitorios, 45 m²", priceUsd: 23_500, name: "Casa contenedor de 2 dormitorios de 45 m²", price: "23.500", m2: 45, bedrooms: 2 },
      { id: "casa-2x40", title: "Casa de 2 contenedores de 40 pies High Cube, 2 dormitorios", priceUsd: 30_000, name: "Casa con 2 contenedores , 2 dormitorios", price: "30.000", m2: 60, bedrooms: 2 },
      { id: "casa-3d", title: "Casa contenedor de 3 dormitorios, desde 60 m²", priceUsd: 30_000, name: "Casa contenedor de 3 dormitorios 2 o 3 ×", price: "30.000", m2: 60, bedrooms: 3 },
      { id: "casa-3x40", title: "Casa de 3 contenedores de 40 pies High Cube", priceUsd: 45_000, name: "Casa con 3 contenedores 3 ×", price: "45.000", m2: 90 },
      { id: "oficina-20", title: "Oficina en contenedor de 20 pies", priceUsd: 8_000, name: "Oficina en contenedor de 20 pies, simple", price: "8.000", m2: 15 },
      { id: "oficina-20-bano", title: "Oficina en contenedor de 20 pies con baño y kitchenette", priceUsd: 9_500, name: "Oficina de 20 pies con baño y kitchenette", price: "9.500", m2: 15 },
      { id: "local-20", title: "Local comercial en contenedor de 20 pies", priceUsd: 8_000, name: "Local comercial en contenedor", price: "8.000" },
      { id: "barbacoa-20", title: "Barbacoa en contenedor de 20 pies", priceUsd: 9_500, name: "Barbacoa en contenedor de 20 pies", price: "9.500", m2: 15 },
      { id: "barbacoa-40", title: "Barbacoa en contenedor de 40 pies High Cube con baño y kitchenette", priceUsd: 15_000, name: "Barbacoa en 40 pies High Cube con baño y kitchenette", price: "15.000", m2: 30 },
    ],
  },
  {
    key: "contenedorescasas",
    seller: "Contenedores Casas",
    url: "https://contenedorescasas.uy/contenedores-maritimos/",
    models: [
      { id: "maritimo-20", title: "Contenedor marítimo de 20 pies usado", priceUsd: 1_500, name: "usado cuesta desde US$ 1.500 el de 20 pies", price: "1.500" },
      { id: "maritimo-40", title: "Contenedor marítimo de 40 pies High Cube usado", priceUsd: 2_700, name: "desde US$ 2.700 el de 40 pies High Cube", price: "2.700" },
      { id: "maritimo-40-onetrip", title: "Contenedor marítimo de 40 pies High Cube one trip", priceUsd: 3_900, name: "one trip (US$)", price: "3.900 a 4.500" },
    ],
  },
  {
    key: "cacontainers",
    seller: "CA Containers UY",
    url: "https://cacontainersuy.com/casa-contenedor-1-dormitorio-precio",
    models: [
      { id: "mono-20", title: "Casa contenedor monoambiente de 20 pies", priceUsd: 9_800, name: "Casa monoambiente 20 pies", price: "USD 9.800", m2: 15, bedrooms: 0 },
      { id: "1d-40", title: "Casa contenedor de 40 pies, 1 dormitorio, llave en mano", priceUsd: 15_300, name: "Casa 40 pies 1 dormitorio", price: "USD 15.300", m2: 30, bedrooms: 1 },
    ],
  },
  {
    key: "cacontainers",
    seller: "CA Containers UY",
    url: "https://cacontainersuy.com/casa-contenedor-2-dormitorios-precio",
    models: [
      { id: "2d-45", title: "Casa contenedor de 45 m², 2 dormitorios", priceUsd: 23_500, name: "Casa 45 m² 2 dormitorios", price: "USD 23.500", m2: 45, bedrooms: 2 },
      { id: "3d-45", title: "Casa contenedor de 45 m², 3 dormitorios", priceUsd: 23_800, name: "Casa 45 m² 3 dormitorios", price: "USD 23.800", m2: 45, bedrooms: 3 },
      { id: "2x40", title: "Casa de 2 contenedores de 40 pies, 2 dormitorios, llave en mano", priceUsd: 31_800, name: "Casa 2 containers de 40 pies", price: "USD 31.800", m2: 56, bedrooms: 2 },
    ],
  },
  {
    key: "misterconstrucciones",
    seller: "Mister Construcciones",
    url: "https://misterconstrucciones.uy/",
    link: "https://misterconstrucciones.uy/oferta-entrega-inmediata",
    models: [
      { id: "36m2", title: "Casa contenedor de 36 m² terminada, entrega inmediata", priceUsd: 28_000, name: "Casa contenedor 36m²", price: "USD 28.000", m2: 36, exact: true },
    ],
  },
];

/** The page's text. Scripts stay: one of the sites prints its offer from one. */
export function pageText(html: string): string {
  return html
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&times;|&#215;/gi, "×")
    .replace(/&sup2;|&#178;/gi, "²")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ");
}

/** The page still prints this price beside this model. */
export function stillPublished(text: string, model: Pick<CompanyModel, "name" | "price">): boolean {
  for (let at = text.indexOf(model.name); at >= 0; at = text.indexOf(model.name, at + 1)) {
    if (text.slice(at, at + model.name.length + NEAR).includes(model.price)) return true;
  }
  return false;
}

interface CompanyOffer {
  key: string;
  seller: string;
  id: string;
  title: string;
  url: string;
  priceUsd: number;
  image?: string | null;
  m2?: number;
  bedrooms?: number;
  fromPrice: boolean;
  plusVat?: boolean;
}

const toListing = (offer: CompanyOffer, observedAt: string): RetailListing => ({
  listingId: `store:${offer.key}:${offer.id}`,
  source: "store",
  sellerKey: offer.key,
  sellerName: offer.seller,
  channel: "local-store",
  title: offer.title,
  url: offer.url,
  price: offer.priceUsd,
  currency: "USD",
  condition: "new",
  available: true,
  image: offer.image ?? null,
  brand: "",
  model: "",
  catalogId: null,
  attributes: {
    ...(offer.m2 ? { [ATTR.area]: String(offer.m2) } : {}),
    ...(offer.bedrooms !== undefined ? { [ATTR.bedrooms]: String(offer.bedrooms) } : {}),
    ...(offer.fromPrice ? { [ATTR.fromPrice]: "1" } : {}),
    ...(offer.plusVat ? { [ATTR.plusVat]: "1" } : {}),
  },
  rating: null,
  ratingCount: 0,
  location: null,
  freeShipping: null,
  officialStore: true,
  observedAt,
});

const MULTICONTAINER = {
  key: "multicontainer",
  seller: "Multicontainer",
  api: "https://multicontainer.com/wp-json/wc/store/v1/products?per_page=100",
} as const;

/** Its titles are model names ("Sauce – 44.5m2"); what each is made of is in the description. */
export function multicontainerOffers(body: string): CompanyOffer[] {
  const offers: CompanyOffer[] = [];
  for (const product of parseWooProducts(body) ?? []) {
    const pricing = wooPricing(product);
    if (!pricing || "dropped" in pricing || pricing.currency !== "USD" || !product.permalink || !product.id) continue;
    const name = pageText(String(product.name ?? "")).replace(/&#8211;/g, "-").trim();
    const about = pageText(`${product.short_description ?? ""} ${product.description ?? ""}`);
    if (/per[uú]\b|paita/i.test(`${name} ${about}`)) continue;
    const m2 = /([\d.,]+) ?m2/i.exec(name);
    const box = /\b(20|40) ?pies/i.exec(`${name} ${about}`)?.[1];
    if (!m2 && !box) continue;
    const boxes = [...about.matchAll(/(\d) contenedor(?:es)? de (\d{2}) pies/gi)].map((match) => `${match[1]} de ${match[2]} pies`);
    const model = name.split(" - ")[0]!.trim();
    offers.push({
      key: MULTICONTAINER.key,
      seller: MULTICONTAINER.seller,
      id: String(product.id),
      title: m2
        ? `Casa contenedor ${model}, ${m2[1]!.replace(".", ",")} m²${boxes.length ? ` (${boxes.join(" y ")})` : ""}`
        : `Contenedor marítimo de ${box} pies${/\bhc\b/i.test(name) ? " High Cube" : ""}${/nuevo/i.test(name) ? " nuevo" : /ocasi[oó]n/i.test(name) ? " de ocasión" : ""}`,
      url: product.permalink,
      priceUsd: pricing.price,
      image: product.images?.[0]?.src || null,
      ...(m2 ? { m2: Math.round(Number(m2[1]!.replace(",", "."))) } : {}),
      fromPrice: false,
      plusVat: /\+ ?iva/i.test(about),
    });
  }
  return offers;
}

export async function harvestCompanies(read: (url: string) => Promise<string | null> = (url) => fetchText(url, { retries: 2, timeoutMs: 30_000 })): Promise<RetailSourceResult> {
  const observedAt = new Date().toISOString();
  const offers: CompanyOffer[] = [];
  const notes: string[] = [];
  let answered = 0;

  const shop = await read(MULTICONTAINER.api);
  const shopOffers = shop ? multicontainerOffers(shop) : [];
  if (shopOffers.length) answered += 1;
  else notes.push(`${MULTICONTAINER.seller}: ${shop ? "sin productos con precio" : "no contestó"}`);
  offers.push(...shopOffers);

  for (const page of COMPANY_PAGES) {
    const html = await read(page.url);
    if (!html) {
      notes.push(`${page.seller}: ${page.url} no contestó`);
      continue;
    }
    answered += 1;
    const text = pageText(html);
    const gone: string[] = [];
    for (const model of page.models) {
      if (!stillPublished(text, model)) gone.push(model.id);
      else {
        offers.push({
          key: page.key, seller: page.seller, id: model.id, title: model.title, url: page.link ?? page.url, priceUsd: model.priceUsd,
          ...(model.m2 ? { m2: model.m2 } : {}), ...(model.bedrooms !== undefined ? { bedrooms: model.bedrooms } : {}), fromPrice: !model.exact,
        });
      }
    }
    if (gone.length) notes.push(`${page.seller}: cambió la página, revisar ${gone.join(", ")}`);
  }

  return {
    listings: offers.map((offer) => toListing(offer, observedAt)),
    ok: answered > 0,
    note: `${offers.length} modelos con precio${notes.length ? `; ${notes.join("; ")}` : ""}`,
  };
}
