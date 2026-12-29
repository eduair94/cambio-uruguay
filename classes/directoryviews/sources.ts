// What each directory offers today, with the same freshness its page uses. Reads the public catalogs of
// the APP DB; nothing here opens a portal.
import { appConnection } from "../appdb";
import { CAR_CATALOG_FRESH_DAYS } from "../autos/project";
import { CLOSED_SNAPSHOTS } from "../closedlistings/snapshots";
import { CORTACESPED_FRESH_DAYS } from "../cortacesped/store";
import { DIRECTORY_FRESH_DAYS } from "../equipar/priceFlags";
import { facebookItemIdOfRow } from "../fbphotos/sources";
import { MOTO_CATALOG_FRESH_DAYS } from "../motos/catalog";
import { SALE_CATALOG_FRESH_DAYS } from "../propertysales/project";
import { publicTitle } from "../publicText";
import { LAND_FRESH_DAYS } from "../terrenos/project";
import { closedRubroOf, MODEL_PREFIX, type CatalogItem, type ClosedItem, type ViewDirectory } from "./types";

type Row = Record<string, any>;
type Dims = Record<string, readonly [string, string?] | null>;

interface Source {
  collection: string;
  filter?: (now: Date) => Row;
  fields: readonly string[];
  /** A list stored inside one document. */
  list?: string;
  read: (row: Row) => (Omit<CatalogItem, "dims" | "facts"> & { facts?: unknown[]; dims?: Dims }) | null;
}

const DAY_MS = 86_400_000;
const since = (now: Date, days: number): string => new Date(now.getTime() - days * DAY_MS).toISOString();
const sinceDay = (now: Date, days: number): string => since(now, days).slice(0, 10);
const text = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
const amount = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);
const currency = (value: unknown): CatalogItem["currency"] => (value === "USD" || value === "UYU" ? value : null);
const web = (value: unknown): string | null => (typeof value === "string" && /^https:\/\//.test(value) ? value : null);
const thousands = (value: number): string => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** «10000-15000»: the step of a price ladder a price falls in; the last step has no top. */
export function priceStep(price: number | null, steps: readonly number[]): readonly [string] | null {
  if (price === null) return null;
  const index = steps.findIndex(step => price < step);
  const from = index === -1 ? steps[steps.length - 1]! : (steps[index - 1] ?? 0);
  return [index === -1 ? `${from}-` : `${from}-${steps[index]}`];
}

const CAR_STEPS = [5_000, 10_000, 15_000, 20_000, 30_000, 50_000];
const MOTO_STEPS = [1_000, 2_000, 4_000, 8_000];
const COMPUTER_STEPS = [200, 400, 700, 1_200];
const RENT_STEPS = [15_000, 20_000, 25_000, 30_000, 40_000, 60_000];
const HOME_STEPS = [80_000, 120_000, 170_000, 250_000, 400_000];
const LAND_STEPS = [40_000, 80_000, 150_000, 300_000, 700_000];

const placeOf = (row: Row): string => [text(row.neighborhood), text(row.department)].filter(Boolean).join(", ");
const zone = (row: Row): readonly [string, string] | null =>
  text(row.neighborhood) && text(row.department) ? [`${text(row.department)}|${text(row.neighborhood)}`, text(row.neighborhood)] : null;
const named = (value: unknown, label: unknown): readonly [string, string] | null => (text(value) && text(label) ? [text(value), text(label)] : null);
const plain = (value: unknown): readonly [string] | null => (text(value) ? [text(value)] : null);
const bedrooms = (value: unknown): string => (value === 0 ? "Monoambiente" : value === 1 ? "1 dormitorio" : typeof value === "number" ? `${value} dormitorios` : "");
const rooms = (value: unknown): readonly [string] | null => (typeof value === "number" && value >= 0 ? [String(Math.min(value, 4))] : null);
const LAND_KIND: Readonly<Record<string, string>> = { terreno: "Terreno", chacra: "Chacra", campo: "Campo" };
const surface = (m2: unknown): string => (typeof m2 !== "number" ? "" : m2 < 10_000 ? `${thousands(m2)} m²` : `${String(Math.round(m2 / 1_000) / 10).replace(".", ",")} ha`);
const km = (value: unknown): string => (typeof value === "number" ? `${thousands(value)} km` : "");

/** The picture of its card in the directory (app/utils/appsHechasDirectory.ts): the cover of a game, or our own capture. */
const appImage = (row: Row): string | null => {
  const shot = row.shots?.find((item: Row) => item?.kind === "desktop");
  return web(row.steamInfo?.coverUrl) ?? (text(shot?.hash) ? `https://cambio-uruguay.com/api/apps-hechas/shot/${text(row.slug)}/desktop-${text(shot.hash)}.webp` : null);
};

const retail = (row: Row, dims: Dims): ReturnType<Source["read"]> => ({
  id: text(row.listingId), title: text(row.title), image: web(row.image), price: amount(row.price), currency: currency(row.currency), url: web(row.url),
  facts: [row.condition === "new" ? "Nuevo" : row.condition === "used" ? "Usado" : "", text(row.brand)],
  dims: { ...dims, marca: named(row.brandKey, row.brand), estado: plain(row.condition) },
});
const RETAIL_FIELDS = ["listingId", "title", "image", "price", "currency", "url", "condition", "brand", "brandKey"] as const;
const onOffer = { suspect: { $ne: true }, unavailable: null };

/** The adverts of a kind of scooter or e-bike, and the page of each model. */
const mobility = (category: string): Source[] => [
  {
    collection: "movilidadlistings", fields: RETAIL_FIELDS,
    filter: now => ({ category, lastSeen: { $gte: sinceDay(now, DIRECTORY_FRESH_DAYS) }, ...onOffer }),
    read: row => retail(row, {}),
  },
  {
    collection: "movilidadmodels", fields: ["slug", "name", "image", "newBand.min", "usedBand.min", "listings"],
    filter: now => ({ retired: { $ne: true }, lastSeen: { $gte: sinceDay(now, 7) }, category: category === "monopatin-electrico" ? { $in: [category, null] } : category }),
    read: row => ({
      id: `${MODEL_PREFIX}${text(row.slug)}`, title: text(row.name), image: web(row.image), price: amount(row.newBand?.min) ?? amount(row.usedBand?.min), currency: "UYU", priceFrom: true, url: null,
      facts: ["Modelo", row.listings === 1 ? "1 aviso" : `${row.listings} avisos`],
    }),
  },
];

export const VIEW_SOURCES: Readonly<Record<ViewDirectory, readonly Source[]>> = {
  autos: [{
    collection: "carcatalog", filter: now => ({ lastSeen: { $gte: since(now, CAR_CATALOG_FRESH_DAYS) } }),
    fields: ["key", "title", "year", "km", "price", "currency", "priceUsd", "picture", "permalink", "department", "brand", "brandSlug", "model", "marketSlug", "body.type"],
    read: row => ({
      id: text(row.key), title: text(row.title), image: web(row.picture), price: amount(row.price), currency: currency(row.currency), url: web(row.permalink),
      facts: [row.year ? String(row.year) : "", km(row.km), text(row.department)],
      dims: { modelo: named(row.marketSlug, `${text(row.brand)} ${text(row.model)}`), marca: named(row.brandSlug, row.brand), carroceria: plain(row.body?.type), precio: priceStep(amount(row.priceUsd), CAR_STEPS) },
    }),
  }],
  motos: [{
    collection: "motocatalog", filter: now => ({ lastSeen: { $gte: since(now, MOTO_CATALOG_FRESH_DAYS) } }),
    fields: ["key", "title", "year", "km", "price", "currency", "priceUsd", "picture", "permalink", "department", "brand", "brandSlug", "displacementBand"],
    read: row => ({
      id: text(row.key), title: text(row.title), image: web(row.picture), price: amount(row.price), currency: currency(row.currency), url: web(row.permalink),
      facts: [row.year ? String(row.year) : "", km(row.km), text(row.department)],
      dims: { marca: named(row.brandSlug, row.brand), cilindrada: plain(row.displacementBand), precio: priceStep(amount(row.priceUsd), MOTO_STEPS) },
    }),
  }],
  alquileres: [{
    collection: "rentallistings", filter: now => ({ lastSeen: { $gte: sinceDay(now, 10) } }),
    fields: ["key", "title", "price", "currency", "priceUyu", "department", "neighborhood", "bedrooms", "offers.image", "offers.url"],
    read: row => ({
      id: text(row.key), title: text(row.title), image: web(row.offers?.find((offer: Row) => web(offer?.image))?.image), price: amount(row.price), currency: currency(row.currency), url: web(row.offers?.[0]?.url),
      facts: [placeOf(row), bedrooms(row.bedrooms)],
      dims: { zona: zone(row), dormitorios: rooms(row.bedrooms), precio: priceStep(amount(row.priceUyu), RENT_STEPS) },
    }),
  }],
  viviendas: [{
    collection: "propertysalecatalog", filter: now => ({ lastSeen: { $gte: since(now, SALE_CATALOG_FRESH_DAYS) } }),
    fields: ["key", "title", "price", "department", "neighborhood", "bedrooms", "propertyType", "image", "url"],
    read: row => ({
      id: text(row.key), title: text(row.title), image: web(row.image), price: amount(row.price?.amount), currency: currency(row.price?.currency), url: web(row.url),
      facts: [placeOf(row), bedrooms(row.bedrooms)],
      dims: { zona: zone(row), tipo: plain(row.propertyType), dormitorios: rooms(row.bedrooms), precio: row.price?.currency === "USD" ? priceStep(amount(row.price?.amount), HOME_STEPS) : null },
    }),
  }],
  terrenos: [{
    collection: "landcatalog", filter: now => ({ lastSeen: { $gte: since(now, LAND_FRESH_DAYS) } }),
    fields: ["key", "title", "price", "kind", "area.m2", "department", "place", "zone", "image", "url"],
    read: row => {
      // A price per hectare says little without its land: what the whole of it asks.
      const whole = row.price?.basis === "total";
      return {
        id: text(row.key), title: text(row.title), image: web(row.image), url: web(row.url),
        price: amount(whole ? row.price.amount : row.price?.usd), currency: whole ? currency(row.price.currency) : "USD",
        ...(row.price?.from ? { priceFrom: true } : {}),
        facts: [LAND_KIND[text(row.kind)], surface(row.area?.m2), [...new Set([text(row.place), text(row.department)])].filter(Boolean).join(", ")],
        dims: { tipo: plain(row.kind), zona: named(row.zone, row.place), precio: priceStep(amount(row.price?.usd), LAND_STEPS) },
      };
    },
  }],
  computadoras: [{
    collection: "computercatalog",
    fields: ["slug", "title", "price", "currency", "priceUsd", "image", "url", "kind", "kindGroup", "department", "line", "lineLabel", "cpu.label", "ramGb"],
    read: row => ({
      id: text(row.slug), title: text(row.title), image: web(row.image), price: amount(row.price), currency: currency(row.currency), url: web(row.url),
      facts: [text(row.cpu?.label), typeof row.ramGb === "number" ? `${row.ramGb} GB de RAM` : "", text(row.department)],
      dims: { tipo: plain(row.kind), linea: named(row.line, row.lineLabel), precio: row.kindGroup === "computer" ? priceStep(amount(row.priceUsd), COMPUTER_STEPS) : null },
    }),
  }],
  equipar: [{
    collection: "equiparlistings", fields: [...RETAIL_FIELDS, "category", "categoryLabel"],
    filter: now => ({ lastSeen: { $gte: sinceDay(now, DIRECTORY_FRESH_DAYS) }, ...onOffer }),
    read: row => retail(row, { categoria: named(row.category, row.categoryLabel) }),
  }],
  monopatines: mobility("monopatin-electrico"),
  bicicletas: mobility("bicicleta-electrica"),
  cortadoras: [{
    collection: "cortacespedlistings", fields: [...RETAIL_FIELDS, "kind", "motor"],
    filter: now => ({ lastSeen: { $gte: sinceDay(now, CORTACESPED_FRESH_DAYS) }, ...onOffer }),
    read: row => retail(row, { tipo: plain(row.kind), motor: plain(row.motor) }),
  }],
  repuestos: [{
    collection: "carpartlistings", filter: now => ({ freshUntil: { $gte: now.toISOString() }, unavailable: null }),
    fields: ["listingId", "title", "image", "price", "currency", "url", "condition", "brand", "brandSlug", "modelNames", "piece"],
    read: row => ({
      id: text(row.listingId), title: text(row.title), image: web(row.image), price: amount(row.price), currency: currency(row.currency), url: web(row.url),
      facts: [[text(row.brand), text(row.modelNames?.[0])].filter(Boolean).join(" "), row.condition === "nuevo" ? "Nuevo" : row.condition === "usado" ? "Usado" : ""],
      dims: { marca: named(row.brandSlug, row.brand), pieza: plain(row.piece) },
    }),
  }],
  celulares: [{
    collection: "phonemodels", filter: now => ({ lastSeen: { $gte: sinceDay(now, 4) } }),
    fields: ["slug", "name", "image", "brand", "brandLabel", "bands"],
    read: row => ({
      id: text(row.slug), title: text(row.name), image: web(row.image), currency: "UYU", url: null,
      // A model only sold used has no «desde»: what its adverts usually ask.
      price: amount(row.bands?.new?.min) ?? amount(row.bands?.used?.median),
      ...(amount(row.bands?.new?.min) ? { priceFrom: true } : { facts: ["Usado"] }),
      dims: { marca: named(row.brand, row.brandLabel) },
    }),
  }],
  sillas: [{
    collection: "chaircatalogproducts", filter: now => ({ lastSeen: { $gte: sinceDay(now, 7) } }),
    fields: ["slug", "name", "brand", "images", "price.min", "category"],
    read: row => ({
      id: text(row.slug), title: text(row.name), image: web(row.images?.[0]?.url), price: amount(row.price?.min), currency: "UYU", priceFrom: true, url: null,
      dims: { categoria: plain(row.category === "unknown" ? "" : row.category) },
    }),
  }],
  tiendas: [{
    collection: "storeprofiles", fields: ["key", "name", "domain", "rubros"],
    read: row => ({ id: text(row.key), title: text(row.name), image: null, price: null, currency: null, url: null, facts: [text(row.domain)], dims: { rubro: plain(row.rubros?.[0]) } }),
  }],
  inmobiliarias: [{
    collection: "agencydirectorysnapshots", filter: () => ({ key: "uy:v1" }), list: "rows",
    fields: ["rows.agency.key", "rows.agency.name", "rows.listings", "rows.departments"],
    read: row => ({ id: text(row.agency?.key), title: text(row.agency?.name), image: null, price: null, currency: null, url: null, facts: [row.listings === 1 ? "1 aviso" : `${thousands(row.listings ?? 0)} avisos`, text(row.departments?.length === 1 ? row.departments[0] : "")] }),
  }],
  emprendimientos: [{
    collection: "emprendimientolistings", fields: ["handle", "name", "rubro", "departamento", "summary", "profilePic", "photosExpireAt"],
    read: row => ({
      id: text(row.handle), title: text(row.name) || text(row.handle), image: String(row.photosExpireAt instanceof Date ? row.photosExpireAt.toISOString() : row.photosExpireAt) > new Date().toISOString() ? web(row.profilePic) : null, price: null, currency: null, url: null,
      facts: [`@${text(row.handle)}`], dims: { rubro: plain(row.rubro), departamento: plain(row.departamento) },
    }),
  }],
  apps: [{
    collection: "hechasenuyapps", filter: () => ({ status: "published" }), fields: ["slug", "name", "tagline", "category", "shots.kind", "shots.hash", "steamInfo.coverUrl"],
    read: row => ({ id: text(row.slug), title: text(row.name), image: appImage(row), price: null, currency: null, url: null, facts: [text(row.tagline)], dims: { categoria: plain(row.category) } }),
  }],
  residenciales: [{
    collection: "residencialessnapshots", filter: () => ({ key: "uy" }), list: "entries",
    fields: ["entries.slug", "entries.name", "entries.department", "entries.area", "entries.locality", "entries.photos"],
    read: row => ({ id: text(row.slug), title: text(row.name), image: web(row.photos?.[0]), price: null, currency: null, url: null, facts: [[text(row.area) || text(row.locality), text(row.department)].filter(Boolean).join(", ")], dims: { departamento: plain(row.department) } }),
  }],
};

/** PURE. One row of a catalog as an item, or null if it cannot be named. */
export function itemOf(source: Source, row: Row): CatalogItem | null {
  const read = source.read(row);
  if (!read?.id || read.id === MODEL_PREFIX) return null;
  const title = publicTitle(read.title);
  if (!title) return null;
  return {
    ...read,
    title,
    ...(read.price === null ? { currency: null } : {}),
    facts: (read.facts ?? []).map(text).filter(Boolean),
    dims: Object.fromEntries(Object.entries(read.dims ?? {}).flatMap(([dim, value]) => (value ? [[dim, value]] : []))),
  } as CatalogItem;
}

export async function readCatalog(directory: ViewDirectory, now: Date): Promise<CatalogItem[]> {
  const lists = await Promise.all(VIEW_SOURCES[directory].map(async source => {
    const docs = (await appConnection().db!.collection(source.collection)
      .find(source.filter?.(now) ?? {}, { projection: { _id: 0, ...Object.fromEntries(source.fields.map(field => [field, 1])) }, maxTimeMS: 60_000 })
      .toArray()) as Row[];
    const rows = source.list ? ((docs[0]?.[source.list] ?? []) as Row[]) : docs;
    return rows.flatMap(row => itemOf(source, row) ?? []);
  }));
  return lists.flat();
}

/**
 * PURE. A closed copy as an item: the same row its directory published, read the same way, and what became
 * of it. Whoever took an advert down took its photo and its link with it.
 */
export function closedItemOf(source: Source, row: Row): ClosedItem | null {
  const item = row.closed?.state && row.closed.since ? itemOf(source, row) : null;
  if (!item) return null;
  const { state, since: closedSince, days = null, listedExact = false } = row.closed;
  return { ...item, ...(state === "removed" ? { image: null, url: null } : {}), closed: { state, since: closedSince, days, listedExact } };
}

/**
 * PURE. A row its directory still stores, already marked by the job that read the advert
 * (classes/fbphotos/unavailable.ts): out of the catalog at once, and without a copy until the hourly run.
 */
export const markedItemOf = (source: Source, row: Row): ClosedItem | null => closedItemOf(source, { ...row, closed: row.unavailable });

/** The directories whose rows carry that mark. */
const MARKED: readonly ViewDirectory[] = ["equipar", "monopatines", "bicicletas", "cortadoras", "repuestos"];

/** The visited adverts of a directory that are no longer in its catalog: their copies, or else their marked rows. */
export async function readClosed(directory: ViewDirectory, visited: readonly string[]): Promise<ClosedItem[]> {
  const rubro = closedRubroOf(directory);
  if (!rubro || !visited.length) return [];
  const source = VIEW_SOURCES[directory][0]!;
  const { collection, field } = CLOSED_SNAPSHOTS[rubro];
  const read = async (from: string, ids: readonly string[], mark: "closed" | "unavailable"): Promise<Row[]> =>
    appConnection().db!.collection(from)
      .find({ [field]: { $in: [...ids] }, [mark]: { $ne: null } }, { projection: { _id: 0, [mark]: 1, ...Object.fromEntries(source.fields.map(name => [name, 1])) }, maxTimeMS: 30_000 })
      .toArray();
  const copies = (await read(collection, visited, "closed")).flatMap(row => closedItemOf(source, row) ?? []);
  if (!MARKED.includes(directory)) return copies;
  const copied = new Set(copies.map(item => item.id));
  const marked = await read(source.collection, visited.filter(id => !copied.has(id)), "unavailable");
  return [...copies, ...marked.flatMap(row => markedItemOf(source, row) ?? [])];
}

const PHOTOS_BASE = "https://fotos.cambio-uruguay.com/";
const EXPIRES = /\.(?:fbcdn\.net|cdninstagram\.com)\//;

/**
 * Facebook's own picture addresses expire in days. The copy `currency-fb-photos` keeps stands in for them;
 * without a copy the picture stays while its address lives, and the page falls back to an icon.
 */
export async function withCopiedPhotos<T extends { image: string | null; url: string | null }>(rows: readonly T[]): Promise<T[]> {
  const ids = new Map(rows.flatMap(row => {
    const id = row.image && EXPIRES.test(row.image) ? facebookItemIdOfRow({ url: row.url }) : null;
    return id ? [[row, id] as const] : [];
  }));
  if (!ids.size) return [...rows];
  const docs = await appConnection().db!.collection("fbitemphotos")
    .find({ id: { $in: [...ids.values()] } }, { projection: { _id: 0, id: 1, photos: { $slice: 1 } }, maxTimeMS: 20_000 })
    .toArray();
  const copies = new Map(docs.flatMap(doc => (typeof doc.photos?.[0]?.name === "string" ? [[String(doc.id), PHOTOS_BASE + doc.photos[0].name] as const] : [])));
  return rows.map(row => ({ ...row, image: copies.get(ids.get(row) ?? "") ?? row.image }));
}

