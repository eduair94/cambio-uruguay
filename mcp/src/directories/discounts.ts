// The card-discount directory for search_directory. It is not a row in registry.ts because its API
// answers two different questions: "¿con qué tarjeta tengo descuento en X?" (a shop, by name) and
// "¿qué descuentos hay en farmacias con el BROU?" (an issuer and a category).

import { compact, fmt, fold, matchesWords, siteUrl } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
import { weekdaysNamedIn } from "./weekdays.js";

export const DISCOUNT_LABEL = "Descuentos con tarjeta";
const PAGE = "/descuentos-con-tarjeta-uruguay";

/** Issuer id of the API → its name and the slug of its page. */
const ISSUERS: Record<string, { name: string; slug: string }> = {
  itau: { name: "Itaú", slug: "itau" },
  bbva: { name: "BBVA", slug: "bbva" },
  santander: { name: "Santander", slug: "santander" },
  scotiabank: { name: "Scotiabank", slug: "scotiabank" },
  brou: { name: "BROU", slug: "brou" },
  oca: { name: "OCA", slug: "oca" },
  clubelpais: { name: "Club El País", slug: "club-el-pais" },
  mercadopago: { name: "Mercado Pago", slug: "mercado-pago" },
  prex: { name: "Prex", slug: "prex" },
  anda: { name: "ANDA", slug: "anda" },
};
const CATEGORIES = [
  "Restaurantes", "Mercados", "Moda", "Hogar", "Farmacias", "Cafeterías", "Ópticas", "Deporte", "Vehículos",
  "Librerías y Papelerías", "Tecnología", "Heladerías", "Viajes", "Jugueterías", "Mascotas", "Cines", "Otros",
];
const DAYS = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
/** How many shops get their conditions read: one request each. */
const DETAILED = 4;

export const DISCOUNT_FILTERS = `banco=${Object.keys(ISSUERS).join("|")}; rubro=${CATEGORIES.join("|")}; dia=${DAYS.slice(1).map(fold).join("|")}`;

export interface DiscountInput {
  text?: string;
  department?: string;
  minPrice?: number;
  maxPrice?: number;
  filters?: string[];
  sort?: string;
  page?: number;
  limit?: number;
}

interface Tier {
  text?: string;
}
interface BrandRow {
  brandId: string;
  name: string;
  categories?: string[];
  locations?: number;
  offers?: Array<{ bankId: string; credit: number | null; debit: number | null; days: number[] | null }>;
  pageSlug?: string | null;
  summary?: string | null;
}
interface SearchHit {
  brandId: string;
  name: string;
  pageSlug?: string | null;
  bankIds?: string[];
  locations?: number;
}
interface OffersResponse {
  issuers?: Array<{
    bankId: string;
    bankName?: string;
    bankos?: { credit?: string | null; debit?: string | null; days?: number[] | null } | null;
    offers?: Array<{ text?: string; cardLabel?: string | null; days?: number[] | null; daysConfirmed?: boolean; endsAt?: string | null; conditions?: string[] }>;
  }>;
}

function readFilters(input: DiscountInput): { banco?: string; rubro?: string; dia?: number } {
  if (input.department || input.minPrice !== undefined || input.maxPrice !== undefined || input.sort)
    throw new UserInputError(`Los descuentos no se filtran por departamento, precio ni orden. Usá text (el comercio) o filters: ${DISCOUNT_FILTERS}.`);
  const out: { banco?: string; rubro?: string; dia?: number } = {};
  for (const raw of input.filters ?? []) {
    const [key = "", ...rest] = raw.split("=");
    const value = fold(rest.join("="));
    // Its page takes one card and one category: with two, the last one would win without a word.
    if (Object.hasOwn(out, key.trim()) || value.includes(",")) throw new UserInputError(`"${key.trim()}" lleva una sola opción por búsqueda: repetí la búsqueda con cada una.`);
    if (key.trim() === "banco") {
      out.banco = Object.keys(ISSUERS).find((id) => id === value.replace(/[\s-]/g, "") || fold(ISSUERS[id]!.name) === value);
      if (!out.banco) throw new UserInputError(`"${rest.join("=")}" no es un emisor del directorio. Valores: ${Object.keys(ISSUERS).join(", ")}.`);
    } else if (key.trim() === "rubro") {
      out.rubro = CATEGORIES.find((name) => fold(name) === value) ?? CATEGORIES.find((name) => value.length > 3 && fold(name).startsWith(value));
      if (!out.rubro) throw new UserInputError(`"${rest.join("=")}" no es un rubro del directorio. Valores: ${CATEGORIES.join(", ")}.`);
    } else if (key.trim() === "dia") {
      out.dia = DAYS.findIndex((name) => name && fold(name) === value);
      if (out.dia < 1) throw new UserInputError(`"${rest.join("=")}" no es un día. Valores: ${DAYS.slice(1).map(fold).join(", ")}.`);
    } else throw new UserInputError(`Los descuentos no tienen el filtro "${key.trim()}". Filtros: ${DISCOUNT_FILTERS}.`);
  }
  return out;
}

const dayNames = (days: number[] | null | undefined) =>
  days?.length ? days.map((day) => DAYS[day]).filter(Boolean).join(", ") : undefined;

/** Credit and debit say the same thing for many issuers: once is enough. */
function cardText(credit?: string | null, debit?: string | null): string {
  if (credit && debit) return credit === debit ? `crédito y débito: ${credit}` : `crédito: ${credit}; débito: ${debit}`;
  return credit ? `crédito: ${credit}` : debit ? `débito: ${debit}` : "";
}

const withDays = (text: string, days: number[] | null | undefined, unconfirmed = false) =>
  dayNames(days) ? `${text} (${dayNames(days)})` : unconfirmed && !weekdaysNamedIn(text) ? `${text} (día sin confirmar)` : text;

/**
 * The offers of an issuer by card, each with its days: without them a Tuesday benefit read as every day.
 * Next to the issuer's main text, only those that rule on other days.
 */
function offerTexts(offers: NonNullable<NonNullable<OffersResponse["issuers"]>[number]["offers"]>, mainDays: number[] | null | undefined, hasMain: boolean): string[] {
  const texts = offers
    .filter((offer) => offer.text && (!hasMain || (dayNames(offer.days) && dayNames(offer.days) !== dayNames(mainDays))))
    .map((offer) => withDays(offer.cardLabel ? `${offer.text} con ${offer.cardLabel}` : offer.text!, offer.days, offer.daysConfirmed === false));
  return [...new Set(texts)].slice(0, 3);
}

const brandUrl = (row: { name: string; pageSlug?: string | null }) =>
  row.pageSlug ? siteUrl(`${PAGE}/marca/${encodeURIComponent(row.pageSlug)}`) : siteUrl(PAGE, { q: row.name });

function output(total: number, page: number, items: Array<Record<string, any>>, url: string, filtersInLink: boolean): ToolOutput {
  const lines = [
    `${DISCOUNT_LABEL}: ${fmt(total)} ${total === 1 ? "comercio" : "comercios"}${page > 1 ? ` (página ${page})` : ""}.`,
    ...items.map((item, i) => [`${i + 1}. ${item.title}`, ...(item.facts ?? []).map((fact: string) => `   ${fact}`), `   ficha: ${item.siteUrl}`].join("\n")),
  ];
  const notes = [
    "Un descuento que no nombra días, ni en su texto ni entre paréntesis, figura sin restricción de día.",
    "Los descuentos cambian: antes de pagar, confirmá tope, vigencia y día en la ficha o con el emisor.",
  ];
  if (!items.length) notes.unshift(`Sin resultados: probá con el nombre del comercio en text o con otro filtro (${DISCOUNT_FILTERS}).`);
  lines.push(`${filtersInLink ? "Ver esta búsqueda en el sitio" : "El directorio en el sitio (sin todos los filtros en el enlace)"}: ${url}`);
  lines.push(...notes);
  return { text: lines.join("\n"), data: { directory: "descuentos", label: DISCOUNT_LABEL, total, page, items, siteUrl: url, filtersInLink, notes } };
}

export async function searchDiscounts(site: SiteApi, input: DiscountInput): Promise<ToolOutput> {
  const { banco, rubro, dia } = readFilters(input);
  const text = input.text?.replace(/\s+/g, " ").trim().slice(0, 80);
  const limit = Math.max(1, Math.min(24, input.limit ?? 10));
  const page = Math.max(1, input.page ?? 1);
  if (!text && !banco && !rubro && !dia)
    throw new UserInputError(`Decí el comercio en text, o el emisor o el rubro en filters: ${DISCOUNT_FILTERS}.`);

  if (text && !banco && !rubro && !dia) {
    const res = await site.get<{ total?: number; hits?: SearchHit[] }>("/api/bankos/brand-search", { q: text }, { ttlMs: TTL.catalog });
    const hits = (res.hits ?? []).slice(0, limit);
    const details = await Promise.allSettled(
      hits.slice(0, DETAILED).map((hit) => site.get<OffersResponse>(`/api/bankos/offers/${encodeURIComponent(hit.brandId)}`, undefined, { ttlMs: TTL.catalog }))
    );
    const items = hits.map((hit, i) => {
      const detail = details[i]?.status === "fulfilled" ? (details[i] as PromiseFulfilledResult<OffersResponse>).value : undefined;
      const facts = (detail?.issuers ?? []).map((issuer) => {
        const main = cardText(issuer.bankos?.credit, issuer.bankos?.debit);
        const said = [main && withDays(main, issuer.bankos?.days), ...offerTexts(issuer.offers ?? [], main ? issuer.bankos?.days : undefined, !!main)].filter(Boolean).join("; ");
        const conditions = (issuer.offers ?? []).flatMap((offer) => offer.conditions ?? []).slice(0, 2);
        const until = (issuer.offers ?? []).find((offer) => offer.endsAt)?.endsAt;
        return [
          `${issuer.bankName ?? ISSUERS[issuer.bankId]?.name ?? issuer.bankId}: ${said || "ver la ficha"}`,
          conditions.length ? `— ${conditions.join("; ")}` : "",
          until ? `— hasta el ${until}` : "",
        ]
          .filter(Boolean)
          .join(" ")
          .slice(0, 600);
      });
      if (!facts.length && hit.bankIds?.length) facts.push(`Con ${hit.bankIds.map((id) => ISSUERS[id]?.name ?? id).join(", ")}`);
      return compact({ title: hit.name, facts, place: hit.locations ? `${fmt(hit.locations)} locales` : undefined, siteUrl: brandUrl(hit) });
    });
    return output(res.total ?? hits.length, 1, items, siteUrl(PAGE, { q: text }), true);
  }

  const res = await site.get<{ brands?: BrandRow[]; tiers?: Tier[] }>("/api/bankos/brands", { banco, rubro }, { ttlMs: TTL.catalog });
  // `credit` and `debit` point into `tiers`, the list of distinct discount texts.
  const tier = (index: number | null) => (index === null ? undefined : res.tiers?.[index]?.text);
  // The source often leaves the days only in the text ("los viernes"), and each card has its own.
  const offersOf = (row: BrandRow) =>
    (row.offers ?? []).flatMap((offer) => {
      const applies = (text?: string) => {
        const days = offer.days?.length ? offer.days : weekdaysNamedIn(text);
        return !dia || !days || days.includes(dia);
      };
      const [credit, debit] = [tier(offer.credit), tier(offer.debit)];
      const kept = { bankId: offer.bankId, days: offer.days, credit: applies(credit) ? credit : undefined, debit: applies(debit) ? debit : undefined };
      return !dia || kept.credit || kept.debit || (!credit && !debit && applies()) ? [kept] : [];
    });
  const brands = (res.brands ?? []).map((row) => ({ ...row, offers: offersOf(row) })).filter((row) => !dia || row.offers.length);
  const rows = brands.filter((row) => matchesWords([row.name, row.summary, ...(row.categories ?? [])].filter(Boolean).join(" "), text));
  const items = rows.slice((page - 1) * limit, page * limit).map((row) =>
    compact({
      title: row.name,
      place: row.locations ? `${fmt(row.locations)} locales` : undefined,
      facts: row.offers.slice(0, 6).map((offer) =>
        [`${ISSUERS[offer.bankId]?.name ?? offer.bankId}: ${cardText(offer.credit, offer.debit) || "ver la ficha"}`, dayNames(offer.days) && `(${dayNames(offer.days)})`]
          .filter(Boolean)
          .join(" ")
          .slice(0, 400)
      ),
      siteUrl: brandUrl(row),
    })
  );
  // An issuer has a page of its own; the map reads the category and the shop from the URL.
  const url = banco ? siteUrl(`${PAGE}/${ISSUERS[banco]!.slug}`) : siteUrl(PAGE, { categoria: rubro, q: text });
  return output(rows.length, page, items, url, !dia && (!banco || (!rubro && !text)));
}
