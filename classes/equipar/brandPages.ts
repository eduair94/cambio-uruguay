// La primera familia de «páginas de datos» (classes/datapages/): un producto para la casa y su marca,
// `/equipar-casa-uruguay/productos/lavarropas/james`. Una función pura: avisos → documentos.
//
// Lo que esas búsquedas no encuentran hoy en ningún lado es el precio del MISMO modelo en cada tienda:
// los resultados son la web de una sola tienda o el listado de Mercado Libre (relevado el 27/12/2026).
//
// Nuevo y usado nunca se mezclan: todas las cifras de la página son de avisos nuevos, y lo usado va en
// su propia sección. Un aviso con precio dudoso o moneda deducida no llega acá (store.ts).
import type { BuiltDataPage, DataPageCard, DataPageContent, DataPageSection } from "../datapages/types";
import { homeBrandLabel } from "./brands";
import { NOT_A_BRAND } from "./catalog";
import type { EquiparListingRow } from "./listings";
import { modelCode } from "./modelCode";
import { EQUIPAR_CATEGORIES } from "./registry";

export const BRAND_PAGES_FAMILY = "hogar-marca";

export type BrandPageRow = Pick<
  EquiparListingRow,
  | "listingId" | "category" | "variant" | "condition" | "source" | "sellerKey" | "sellerName"
  | "brand" | "brandKey" | "title" | "url" | "image" | "priceUyu" | "ficha"
>;

/** «heladera», femenino, «heladeras»: como en app/utils/equiparCategoryPages.ts (con test de paridad). */
interface Noun {
  one: string;
  many: string;
  f: boolean;
}
const noun = (one: string, many: string, gender: "f" | "m"): Noun => ({ one, many, f: gender === "f" });
export const BRAND_PAGE_NOUNS: Readonly<Record<string, Noun>> = {
  heladera: noun("heladera", "heladeras", "f"),
  colchon: noun("colchón", "colchones", "m"),
  lavarropas: noun("lavarropas", "lavarropas", "m"),
  cocina: noun("cocina", "cocinas y anafes", "f"),
  calefon: noun("calefón", "calefones", "m"),
  microondas: noun("microondas", "microondas", "m"),
  tv: noun("televisor", "televisores", "m"),
  "aire-acondicionado": noun("aire acondicionado", "aires acondicionados", "m"),
  ropero: noun("ropero", "roperos y placares", "m"),
  sofa: noun("sofá", "sofás", "m"),
  olla: noun("olla", "ollas", "f"),
  sarten: noun("sartén", "sartenes", "f"),
  cuchillo: noun("cuchillo", "cuchillos de cocina", "m"),
  cubiertos: noun("juego de cubiertos", "juegos de cubiertos", "m"),
  vajilla: noun("juego de platos", "juegos de platos", "m"),
  vasos: noun("vaso", "vasos", "m"),
  "tabla-picar": noun("tabla de picar", "tablas de picar", "f"),
  escurridor: noun("escurridor de platos", "escurridores de platos", "m"),
  pava: noun("pava", "pavas y calderas", "f"),
  mixer: noun("mixer", "mixers y licuadoras", "m"),
  tostadora: noun("tostadora", "tostadoras", "f"),
  cafetera: noun("cafetera", "cafeteras", "f"),
  "horno-electrico": noun("horno eléctrico", "hornos eléctricos", "m"),
  sommier: noun("sommier", "sommiers", "m"),
  sabanas: noun("juego de sábanas", "juegos de sábanas", "m"),
  almohada: noun("almohada", "almohadas", "f"),
  acolchado: noun("acolchado", "acolchados y frazadas", "m"),
  toallas: noun("toalla", "toallas", "f"),
  tacho: noun("tacho de basura", "tachos de basura", "m"),
  plancha: noun("plancha", "planchas", "f"),
  ventilador: noun("ventilador", "ventiladores", "m"),
  estufa: noun("estufa", "estufas y calefactores", "f"),
  aspiradora: noun("aspiradora", "aspiradoras", "f"),
  secarropas: noun("secarropas", "secarropas", "m"),
  deshumidificador: noun("deshumidificador", "deshumidificadores", "m"),
  impresora: noun("impresora", "impresoras", "f"),
};

/** Con menos que esto, el directorio filtrado ya contesta y una página propia sería una copia flaca. */
const PUBLISH = { total: 10, fresh: 5, sellers: 3 };
const KEEP = { total: 6, fresh: 3, sellers: 2 };

const HUB = "/equipar-casa-uruguay";
const money = (value: number): string => `$ ${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const median = (sorted: readonly number[]): number => {
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};
const cut = (text: string, max: number): string => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
};
export const brandSlug = (brandKey: string): string => brandKey.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const brandPagePath = (category: string, brandKey: string): string =>
  `${HUB}/productos/${category}/${brandSlug(brandKey)}`;

/** A cell with the shop as a link. The address goes escaped: a «)» would end the link early. */
const linkTo = (row: BrandPageRow): string =>
  `[${money(row.priceUyu)} en ${row.sellerName.replace(/[[\]*]/g, "")}](${row.url.replace(/\(/g, "%28").replace(/\)/g, "%29")})`;
const photoOf = (rows: readonly BrandPageRow[]): string | undefined =>
  rows.find((row) => row.image?.startsWith("https://"))?.image ?? undefined;

// ---------------------------------------------------------------- tamaños

interface SizeRule {
  title: string;
  field: string;
  label: (value: number) => string;
}
/** Sólo donde el aviso declara el tamaño: el que no lo dice no cae en uno por defecto. */
const SIZES: Readonly<Record<string, SizeRule>> = {
  heladera: {
    title: "Precio según la capacidad",
    field: "capacidadL",
    label: (l) => (l < 130 ? "Hasta 129 litros" : l <= 250 ? "130 a 250 litros" : l <= 330 ? "251 a 330 litros" : "Más de 330 litros"),
  },
  lavarropas: {
    title: "Precio según los kilos",
    field: "capacidadKg",
    label: (kg) => (kg < 7 ? "Hasta 6,9 kg" : kg < 9 ? "7 a 8,9 kg" : kg < 11 ? "9 a 10,9 kg" : "11 kg o más"),
  },
  tv: { title: "Precio según las pulgadas", field: "pulgadas", label: (inches) => `${inches} pulgadas` },
  "aire-acondicionado": {
    title: "Precio según los BTU",
    field: "btu",
    label: (btu) => (btu < 10500 ? "9.000 BTU" : btu < 15000 ? "12.000 BTU" : btu < 21000 ? "18.000 BTU" : "24.000 BTU o más"),
  },
};

const sizeValue = (row: BrandPageRow): number | null => {
  const rule = SIZES[row.category];
  const value = rule ? row.ficha?.values[rule.field] : null;
  return typeof value === "number" ? value : null;
};

function sizeSection(category: string, fresh: readonly BrandPageRow[]): DataPageSection | null {
  const rule = SIZES[category];
  const variants = EQUIPAR_CATEGORIES.find((other) => other.key === category)?.variants ?? [];
  const groups = new Map<string, { order: number; prices: number[] }>();
  const add = (label: string, order: number, price: number) => {
    const group = groups.get(label) ?? { order, prices: [] };
    group.order = Math.min(group.order, order);
    group.prices.push(price);
    groups.set(label, group);
  };
  for (const row of fresh) {
    if (rule) {
      const value = sizeValue(row);
      if (value !== null) add(rule.label(value), value, row.priceUyu);
      continue;
    }
    // The registry's own kinds. One of them also takes whatever does not say its kind, and says so.
    const variant = variants.find((other) => other.key === row.variant);
    if (variant) add(variant.fallback ? `${variant.label} o sin aclarar` : variant.label, variant.rank, row.priceUyu);
  }
  const rows = [...groups].filter(([, group]) => group.prices.length >= 2).sort((a, b) => a[1].order - b[1].order);
  if (rows.length < 2) return null;
  return {
    id: "tamanos",
    title: rule?.title ?? "Precio según el tipo",
    blocks: [
      {
        type: "table",
        caption: "Precio de los avisos nuevos por tamaño o tipo",
        headers: [
          { title: rule ? "Tamaño" : "Tipo" },
          { title: "Desde", align: "end" },
          { title: "Precio del medio", align: "end" },
          { title: "Avisos", align: "end" },
        ],
        rows: rows.slice(0, 12).map(([label, { prices }]) => {
          const sorted = [...prices].sort((a, b) => a - b);
          return [label, money(sorted[0]!), money(median(sorted)), String(sorted.length)];
        }),
      },
    ],
    ...(rule ? { note: "Sólo cuenta los avisos que declaran el tamaño." } : {}),
  };
}

// ---------------------------------------------------------------- modelos

interface Model {
  name: string;
  size: string;
  /** Cheapest first, one per seller. */
  offers: BrandPageRow[];
  adverts: number;
}

/** An on/off air conditioner costs a quarter less than the inverter of the same code; null when nobody says. */
function motorOf({ title, ficha }: BrandPageRow): string | null {
  if (/\binv(?:erter)?\b/i.test(title)) return "inverter";
  if (/\bon\b.{0,3}\bof+\b/i.test(title)) return "on/off";
  if (ficha?.from?.inverter !== "ficha") return null;
  return ficha.values.inverter ? "inverter" : "on/off";
}

/** The same code at twice the price is another size, a combo or a typo, not a dearer shop. */
const NEAR_THE_MIDDLE = 1.3;
const WIDEST_GAP = 1.5;

function modelsOf(brand: string, fresh: readonly BrandPageRow[]): Model[] {
  const groups = new Map<string, { code: string; size: string; rows: BrandPageRow[] }>();
  for (const row of fresh) {
    const code = modelCode(row.title, brand);
    if (!code) continue;
    // A television's code names the range: the U8000H exists from 43 to 85 inches. Without its size
    // there is no telling which one it is.
    const ranged = row.category === "tv" || row.category === "aire-acondicionado";
    const value = ranged ? sizeValue(row) : null;
    if (ranged && value === null) continue;
    const motor = row.category === "aire-acondicionado" ? motorOf(row) : "";
    if (motor === null) continue;
    // The exact size, never a range: one Enxuta code goes from 9.000 to 36.000 BTU.
    const measure = value === null ? "" : row.category === "tv" ? `${value}″` : `${Math.round(value / 1000)}.000 BTU`;
    const size = `${measure} ${motor}`.trim();
    const key = `${code}|${size}`;
    const group = groups.get(key) ?? { code, size, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ code, size, rows }): Model => {
      const middle = median(rows.map((row) => row.priceUyu).sort((a, b) => a - b));
      const near = rows
        .filter((row) => row.priceUyu <= middle * NEAR_THE_MIDDLE && row.priceUyu >= middle / NEAR_THE_MIDDLE)
        .sort((a, b) => a.priceUyu - b.priceUyu || a.listingId.localeCompare(b.listingId));
      const sellers = new Set<string>();
      const offers = near.filter((row) => !sellers.has(row.sellerKey) && sellers.add(row.sellerKey));
      return { name: code.toUpperCase(), size, offers, adverts: near.length };
    })
    .filter(({ offers }) => offers.length && offers.at(-1)!.priceUyu <= offers[0]!.priceUyu * WIDEST_GAP)
    .sort((a, b) => b.offers.length - a.offers.length || b.adverts - a.adverts || a.name.localeCompare(b.name));
}

/** A shop that writes its titles in capitals, in sentence case: the codes and the brand stay as they are. */
function readable(title: string, brand: string): string {
  if (/[a-záéíóúñ]/.test(title)) return title;
  const upperBrand = brand.toUpperCase();
  return capital(
    title
      .split(" ")
      .map((word) => (word === upperBrand ? brand : /\d/.test(word) ? word : word.toLowerCase()))
      .join(" ")
  );
}

function modelCard(brand: string, model: Model): DataPageCard {
  const [cheapest] = model.offers;
  const top = model.offers.at(-1)!;
  const where =
    model.offers.length === 1
      ? `en ${cheapest!.sellerName}`
      : top.priceUyu === cheapest!.priceUyu
        ? `mismo precio en ${model.offers.length} vendedores`
        : `${model.offers.length} vendedores, hasta ${money(top.priceUyu)}`;
  return {
    title: cut(`${brand} ${model.name}${model.size ? ` ${model.size}` : ""}`, 60),
    image: photoOf(model.offers),
    value: `${top.priceUyu > cheapest!.priceUyu ? "desde " : ""}${money(cheapest!.priceUyu)}`,
    note: cut(where, 90),
    url: cheapest!.url,
  };
}

/** Four or eight cards close the last row at every width (PhotoTiles). */
const fullRows = <T>(cards: T[]): T[] =>
  cards.slice(0, cards.length >= 4 ? Math.min(8, cards.length - (cards.length % 4)) : cards.length);

/** The cheapest advert of each shop, then the second of each: never eight of the same shop. */
function cheapestByShop(brand: string, fresh: readonly BrandPageRow[]): DataPageCard[] {
  const photos = new Set<string>();
  const turns = new Map<string, number>();
  const picks: { turn: number; row: BrandPageRow; image: string }[] = [];
  for (const row of fresh) {
    const image = photoOf([row]);
    // One product in five colours is five adverts of the same shop at the same price.
    const same = `${row.sellerKey}|${row.priceUyu}`;
    if (!image || photos.has(image) || photos.has(same)) continue;
    photos.add(image).add(same);
    const turn = turns.get(row.sellerKey) ?? 0;
    turns.set(row.sellerKey, turn + 1);
    picks.push({ turn, row, image });
  }
  return fullRows(picks.sort((a, b) => a.turn - b.turn || a.row.priceUyu - b.row.priceUyu)).map(({ row, image }) => ({
    title: cut(readable(row.title, brand), 60),
    image,
    value: money(row.priceUyu),
    note: cut(`en ${row.sellerName}`, 90),
    url: row.url,
  }));
}

function cardsSection(brand: string, word: Noun, models: readonly Model[], fresh: readonly BrandPageRow[]): DataPageSection | null {
  const known = models.filter((model) => photoOf(model.offers));
  if (known.length >= 4)
    return {
      id: "modelos",
      title: `Modelos de ${word.one} ${brand} y su precio`,
      blocks: [{ type: "cards", cards: fullRows(known).map((model) => modelCard(brand, model)) }],
      note: "Cada tarjeta abre el aviso más barato que vimos de ese modelo.",
    };
  const cards = cheapestByShop(brand, fresh);
  if (cards.length < 2) return null;
  return {
    id: "modelos",
    title: "Lo más barato de cada vendedor",
    blocks: [{ type: "cards", cards }],
    note: "Cada tarjeta abre el aviso.",
  };
}

// ---------------------------------------------------------------- la página

/** What fits in Google's 60 characters once the site's name is added. */
const TITLE_MAX = 43;

function buildPage(category: string, brandKey: string, rows: readonly BrandPageRow[]): BuiltDataPage | null {
  const word = BRAND_PAGE_NOUNS[category];
  if (!word) return null;
  const brand = homeBrandLabel(brandKey) ?? rows[0]!.brand;
  const all = rows.filter((row) => row.condition === "new").sort((a, b) => a.priceUyu - b.priceUyu || a.listingId.localeCompare(b.listingId));
  if (all.length < KEEP.fresh) return null;
  // An accessory the registry let through costs a fraction of the product and would be the «desde».
  const floor = median(all.map((row) => row.priceUyu)) * 0.2;
  const fresh = all.filter((row) => row.priceUyu >= floor);
  const usedPrices = rows.filter((row) => row.condition === "used").map((row) => row.priceUyu).sort((a, b) => a - b);
  const total = fresh.length + usedPrices.length;
  const sellers = new Set(fresh.map((row) => row.sellerKey)).size;
  const meets = (bar: typeof KEEP) => total >= bar.total && fresh.length >= bar.fresh && sellers >= bar.sellers;
  if (!meets(KEEP)) return null;

  const name = `${word.one} ${brand}`;
  const Name = capital(name);
  const cheapest = fresh[0]!;
  const middle = median(fresh.map((row) => row.priceUyu));
  const models = modelsOf(brand, fresh);
  const compared = models.filter((model) => model.offers.length >= 2);
  const gapOf = ({ offers }: Model) => offers.at(-1)!.priceUyu - offers[0]!.priceUyu;
  const byGap = [...compared].sort((a, b) => gapOf(b) - gapOf(a));
  const saving = byGap[0] && { model: byGap[0], gap: gapOf(byGap[0]) };
  const path = brandPagePath(category, brandKey);
  const parent = `${HUB}/productos/${category}`;

  const sections: DataPageSection[] = [];
  const cards = cardsSection(brand, word, models, fresh);
  if (cards) sections.push(cards);
  if (compared.length)
    sections.push({
      id: "comparar",
      title: "El mismo modelo, en cada tienda",
      intro: "Los que más cambian de precio de un vendedor a otro, con el mismo código de modelo.",
      blocks: [
        {
          type: "table",
          caption: `Precio más bajo y más alto de cada modelo ${brand}`,
          headers: [
            { title: "Modelo" },
            { title: "Más barato", align: "end" },
            { title: "Más caro", align: "end" },
            { title: "Vendedores", align: "end" },
          ],
          rows: byGap
            .slice(0, 6)
            .map(({ name: code, size, offers }) => [
              `${code}${size ? ` ${size}` : ""}`,
              linkTo(offers[0]!),
              offers.at(-1)!.priceUyu > offers[0]!.priceUyu ? linkTo(offers.at(-1)!) : "Mismo precio en todos",
              String(offers.length),
            ]),
        },
      ],
      note: "El precio no incluye el envío ni los descuentos por pagar con una tarjeta.",
    });
  const sizes = sizeSection(category, fresh);
  if (sizes) sections.push(sizes);
  if (usedPrices.length >= 5) {
    const quarter = (share: number) => usedPrices[Math.floor((usedPrices.length - 1) * share)]!;
    const usedNote = EQUIPAR_CATEGORIES.find((other) => other.key === category)?.usedNote;
    sections.push({
      id: "usados",
      title: `Avisos usados de ${name}`,
      blocks: [
        {
          type: "text",
          text:
            `Hay **${usedPrices.length} avisos** de usados. La mitad pide entre **${money(quarter(0.25))}** y **${money(quarter(0.75))}**.` +
            (usedNote ? ` ${usedNote}` : ""),
        },
      ],
    });
  }
  if (!sections.length) return null;

  const faqs: DataPageContent["faqs"] = [
    {
      id: "precio",
      question: `¿Cuánto cuesta ${word.f ? "una" : "un"} ${name} en Uruguay?`,
      answer: `Desde ${money(cheapest.priceUyu)}. La mitad de los ${fresh.length} avisos nuevos que leímos cuesta menos de ${money(middle)}.`,
    },
    {
      id: "donde",
      question: `¿Dónde está más ${word.f ? "barata" : "barato"}?`,
      answer: `El aviso más barato es «${cut(cheapest.title, 90)}», a ${money(cheapest.priceUyu)} en ${cheapest.sellerName}. Compará el modelo antes de decidir: el más barato suele ser el más chico.`,
    },
  ];
  if (saving && saving.gap >= saving.model.offers[0]!.priceUyu * 0.03)
    faqs.push({
      id: "mismo-modelo",
      question: "¿El mismo modelo cuesta igual en todas las tiendas?",
      answer: `No. El ${brand} ${saving.model.name}${saving.model.size ? ` de ${saving.model.size}` : ""} va de ${money(saving.model.offers[0]!.priceUyu)} en ${saving.model.offers[0]!.sellerName} a ${money(saving.model.offers.at(-1)!.priceUyu)} en ${saving.model.offers.at(-1)!.sellerName}.`,
    });

  const byShop = new Map<string, { label: string; url: string; n: number }>();
  for (const row of rows) {
    if (row.source === "facebook") continue;
    const url = new URL(row.url).origin;
    const shop = byShop.get(url) ?? { label: row.source === "mercadolibre" ? "Mercado Libre" : row.sellerName, url, n: 0 };
    shop.n += 1;
    byShop.set(url, shop);
  }
  const sources = [...byShop.values()].sort((a, b) => b.n - a.n || a.url.localeCompare(b.url)).slice(0, 6).map(({ label, url }) => ({ label, url }));
  if (!sources.length) return null;

  const title = [`${Name} en Uruguay: precios y modelos`, `${Name} en Uruguay: precios`, `${Name}: precios y modelos`, `${Name}: precios`, Name].find(
    (candidate) => candidate.length <= TITLE_MAX
  );
  if (!title) return null;
  const listed = models.filter((model) => photoOf(model.offers)).slice(0, 10);

  return {
    path,
    keys: { categoria: category, marca: brandKey },
    strength: meets(PUBLISH) ? "publish" : "keep",
    weight: total,
    tile: { title: Name, photo: photoOf(fresh) ?? null, value: `desde ${money(cheapest.priceUyu)}`, note: plural(total, "aviso", "avisos") },
    groups: [
      { title: `Otras marcas de ${word.many}`, key: "categoria", value: category },
      { title: `Más de ${brand} para la casa`, key: "marca", value: brandKey },
    ],
    page: {
      path,
      title,
      description: cut(
        `${Name}: ${fresh.length} avisos nuevos desde ${money(cheapest.priceUyu)}, de ${plural(sellers, "vendedor", "vendedores")}. ${compared.length ? "Modelos con foto y el mismo modelo comparado entre tiendas." : "Con foto, precio por tamaño y todos los avisos con filtros."}`,
        155
      ),
      crumb: brand,
      parents: [
        { label: "Equipar una casa", path: HUB },
        { label: "Avisos", path: `${HUB}/productos` },
        { label: capital(word.many), path: parent },
      ],
      type: "website",
      card: { title: `${Name} en Uruguay`, subtitle: `Desde ${money(cheapest.priceUyu)}`, tag: "PRECIOS" },
      h1: `${Name}: precios y modelos en Uruguay`,
      eyebrow: "PRECIOS",
      icon: "mdi-tag-outline",
      lead:
        `Hay **${fresh.length} avisos nuevos** desde **${money(cheapest.priceUyu)}**, de ${plural(sellers, "vendedor", "vendedores")}.` +
        (saving && saving.gap >= 100
          ? ` El mismo modelo llega a costar **${money(saving.gap)} menos** según dónde lo compres.`
          : ""),
      after: [
        {
          type: "stats",
          stats: [
            { label: "Desde", value: money(cheapest.priceUyu), note: cut(`en ${cheapest.sellerName}`, 90) },
            { label: "Precio del medio", value: money(middle), note: "la mitad cuesta menos" },
            { label: "Avisos nuevos", value: String(fresh.length), ...(usedPrices.length ? { note: `y ${plural(usedPrices.length, "usado", "usados")}` } : {}) },
            { label: "Vendedores", value: String(sellers) },
          ],
        },
      ],
      sections,
      faqs,
      related: [
        { to: `${HUB}/${category}`, label: `Cuánto salen ${word.f ? "las" : "los"} ${word.many}` },
        { to: parent, label: `Todos los avisos de ${word.many}` },
        { to: HUB, label: "Cuánto sale equipar una casa" },
      ],
      sources,
      sourcesNote: "Son precios pedidos en avisos públicos, no una oferta de Cambio Uruguay. Confirmá el precio con el vendedor.",
      graph: listed.length
        ? [
            {
              "@type": "ItemList",
              name: `Modelos de ${name}`,
              numberOfItems: listed.length,
              itemListElement: listed.map((model, index) => ({
                "@type": "ListItem",
                position: index + 1,
                item: {
                  "@type": "Product",
                  name: `${Name} ${model.name}${model.size ? ` ${model.size}` : ""}`,
                  brand: { "@type": "Brand", name: brand },
                  image: photoOf(model.offers),
                  offers: {
                    "@type": "AggregateOffer",
                    priceCurrency: "UYU",
                    lowPrice: model.offers[0]!.priceUyu,
                    highPrice: model.offers.at(-1)!.priceUyu,
                    offerCount: model.offers.length,
                  },
                },
              })),
            },
          ]
        : [],
    },
  };
}

export function buildBrandPages(rows: readonly BrandPageRow[]): BuiltDataPage[] {
  const groups = new Map<string, BrandPageRow[]>();
  for (const row of rows) {
    // The cards open the advert: one from Facebook dies within days, and one without an address opens nothing.
    if (!URL.canParse(row.url) || (row.condition === "new" && row.source === "facebook")) continue;
    if (!row.brandKey || NOT_A_BRAND.test(row.brandKey) || !brandSlug(row.brandKey)) continue;
    const key = `${row.category}|${row.brandKey}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  // Two spellings with one address («black+decker», «black decker»): the one with more adverts.
  const pages = new Map<string, BuiltDataPage>();
  for (const group of [...groups.values()].sort((a, b) => b.length - a.length)) {
    const page = buildPage(group[0]!.category, group[0]!.brandKey, group);
    if (page && !pages.has(page.path)) pages.set(page.path, page);
  }
  return [...pages.values()];
}
