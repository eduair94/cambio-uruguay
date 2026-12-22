// Which directories publish the adverts a contact came from, and what a lead list needs to know
// about each: what is sold, for how much, where. Read by id, never scanned.
import { canonicalDepartment } from "../rentals/normalize";
import { publicTitle } from "../publicText";

export const ADVERT_VERTICALS = [
  "cortacesped", "movilidad", "motos", "computadoras", "repuestos", "equipar", "autos", "alquileres",
] as const;
export type AdvertVertical = (typeof ADVERT_VERTICALS)[number];

/**
 * The verticals of the products desk. Cars and rentals have desks of their own, whose policy leaves
 * Facebook out (docs/app/AUTOS_CONTACTOS.md): their contacts are stored and shown in no list.
 * Mirrored in app/utils/propertyLeads.ts (PRODUCT_LEAD_VERTICALS), with a parity test there.
 */
export const DESK_VERTICALS: readonly AdvertVertical[] = [
  "cortacesped", "movilidad", "motos", "computadoras", "repuestos", "equipar",
];

export interface AdvertListing {
  title: string | null;
  category: string;
  categoryLabel: string;
  price: number | null;
  currency: "UYU" | "USD" | null;
  condition: "new" | "used" | null;
  sellerType: "business" | "private" | null;
  department: string | null;
  location: string | null;
  lastSeen: string | null;
}

type Row = Record<string, any>;

export interface AdvertDirectory {
  vertical: AdvertVertical;
  collection: string;
  /** Indexed field that holds the advert's id. */
  idField: string;
  /** How this directory writes an advert id, or null when it does not list that source. */
  idOf(advertId: string): string | null;
  projection: Record<string, 0 | 1>;
  facts(row: Row, id: string): AdvertListing;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const isoOf = (value: unknown): string | null => (value instanceof Date ? value.toISOString() : text(value));
const priceOf = (value: unknown): number | null => (typeof value === "number" && value > 0 ? value : null);
const currencyOf = (value: unknown): "UYU" | "USD" | null => (value === "UYU" || value === "USD" ? value : null);

const conditionOf = (value: unknown): "new" | "used" | null =>
  value === "new" || value === "nuevo" ? "new" : value === "used" || value === "usado" ? "used" : null;

const sellerTypeOf = (value: unknown): "business" | "private" | null => {
  if (value === "dealer" || value === "tienda" || value === "inmobiliaria") return "business";
  return value === "private" || value === "particular" || value === "owner" ? "private" : null;
};

/** Marketplace writes the place in free text («Barra De Maldonado, Maldonado, Uruguay»). */
const departmentOf = (row: Row): string | null =>
  text(row.department) ?? (text(row.location) ? canonicalDepartment(row.location) || null : null);

const common = (row: Row, category: string, categoryLabel: string): AdvertListing => ({
  title: text(publicTitle(String(row.title ?? ""))),
  category,
  categoryLabel,
  price: priceOf(row.price),
  currency: currencyOf(row.currency),
  condition: conditionOf(row.condition),
  sellerType: sellerTypeOf(row.sellerType),
  department: departmentOf(row),
  location: text(row.location) ?? text(row.city) ?? text(row.neighborhood),
  lastSeen: isoOf(row.lastSeen),
});

const facebookOnly = (prefix: string) => (advertId: string): string | null =>
  advertId.startsWith("fb:") ? `${prefix}${advertId.slice(3)}` : null;
/** `fb-123` and `ml-MLU123`. */
const dashed = (advertId: string): string | null => (/^(?:fb|ml):/.test(advertId) ? advertId.replace(":", "-") : null);

const BASE = {
  _id: 0, title: 1, price: 1, currency: 1, condition: 1, sellerType: 1, department: 1, location: 1, city: 1,
  neighborhood: 1, lastSeen: 1,
} as const;

const retail = (vertical: AdvertVertical, collection: string): AdvertDirectory => ({
  vertical,
  collection,
  idField: "listingId",
  idOf: facebookOnly("fb:"),
  projection: { ...BASE, listingId: 1, category: 1, categoryLabel: 1 },
  facts: (row) => common(row, text(row.category) ?? vertical, text(row.categoryLabel) ?? "Producto"),
});

/** In order: an advert listed twice belongs to the most specific directory. */
export const ADVERT_DIRECTORIES: readonly AdvertDirectory[] = [
  retail("cortacesped", "cortacespedlistings"),
  retail("movilidad", "movilidadlistings"),
  {
    vertical: "motos",
    collection: "motocatalog",
    idField: "key",
    idOf: dashed,
    projection: { ...BASE, key: 1 },
    facts: (row) => ({ ...common(row, "moto", "Moto"), condition: "used" }),
  },
  {
    vertical: "computadoras",
    collection: "computercatalog",
    idField: "slug",
    idOf: dashed,
    projection: { ...BASE, slug: 1, kindGroup: 1 },
    facts: (row) => ({
      ...(row.kindGroup === "computer"
        ? common(row, "computadora", "Computadora")
        : common(row, "componente-pc", "Componente de PC")),
      condition: "used",
    }),
  },
  {
    // The harvest behind the catalogue: adverts that left it (half of the computer contacts, measured
    // 2026-12-22) still say what their seller was selling.
    vertical: "computadoras",
    collection: "computerlistings",
    idField: "slug",
    idOf: dashed,
    projection: { ...BASE, slug: 1 },
    facts: (row) => ({ ...common(row, "computacion", "Computación"), condition: "used" }),
  },
  {
    vertical: "repuestos",
    collection: "carpartlistings",
    idField: "listingId",
    idOf: facebookOnly("fb-"),
    projection: { ...BASE, listingId: 1 },
    facts: (row) => common(row, "repuesto-auto", "Repuesto de auto"),
  },
  {
    vertical: "autos",
    collection: "carcatalog",
    idField: "key",
    idOf: facebookOnly("fb-"),
    projection: { ...BASE, key: 1 },
    facts: (row) => ({ ...common(row, "auto", "Auto"), condition: "used" }),
  },
  {
    vertical: "alquileres",
    collection: "rentallistings",
    idField: "offers.listingId",
    idOf: facebookOnly("facebook:"),
    projection: {
      _id: 0, title: 1, department: 1, neighborhood: 1, "offers.listingId": 1, "offers.price": 1,
      "offers.currency": 1, "offers.sellerType": 1, "offers.lastSeen": 1,
    },
    facts: (row, id) => {
      const offer = (row.offers as Row[] | undefined)?.find((item) => item.listingId === id) ?? {};
      return {
        ...common({ ...offer, title: row.title, department: row.department, neighborhood: row.neighborhood }, "alquiler", "Alquiler"),
        condition: null,
      };
    },
  },
  retail("equipar", "equiparlistings"),
];

/** The ids a stored row answers for: one, except a rental property with several adverts. */
export function rowIds(directory: AdvertDirectory, row: Row): string[] {
  if (directory.idField === "offers.listingId")
    return ((row.offers as Row[] | undefined) ?? []).map((offer) => String(offer.listingId ?? ""));
  return [String(row[directory.idField] ?? "")];
}
