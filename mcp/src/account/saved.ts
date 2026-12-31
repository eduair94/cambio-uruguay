// The adverts a person saved in the site, from the account (docs/app/LISTAS_EN_LA_CUENTA.md).

import { compact, isoDay, money, siteUrl, truncate } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
import type { AccountApi } from "./api.js";

interface Entry {
  key: string;
  at: number;
  /** Missing when the person took the advert out. */
  item?: unknown;
  link?: string | null;
}
type Raw = Record<string, any>;

const NAMES: Record<string, string> = {
  alquileres: "Alquileres",
  ventas: "Viviendas en venta",
  "mi-lista-hogar": "Mi lista para equipar la casa",
  "autos-0km": "Autos 0 km",
};
const nameOf = (list: string) => NAMES[list] ?? (list[0]!.toUpperCase() + list.slice(1)).replaceAll("-", " ");
const line = (value: unknown, max = 120) => truncate(String(value ?? "").replace(/\s+/g, " "), max);
/** How many rows the text shows of each list when no list was named. */
const SHOWN = 10;

const savedRow = (list: string, { key, at, item, link }: Entry) => {
  const raw = (item && typeof item === "object" ? item : {}) as Raw;
  return compact({
    key,
    title: raw.title ? line(raw.title) : undefined,
    // A mark keeps the price already written; the other lists, an amount.
    price: typeof raw.price === "string" ? raw.price || undefined : raw.price ? money(raw.price, raw.currency) : undefined,
    detail: line(raw.meta || [raw.categoryLabel, raw.neighborhood, raw.department].filter(Boolean).join(", ")) || undefined,
    // Lists without dates store a 1 for what was saved before they reached the account.
    savedOn: list !== "ventas" && at > 1e12 ? isoDay(new Date(at).toISOString()) : undefined,
    today: undefined as string | undefined,
    link: link ?? undefined,
  });
};
type Row = ReturnType<typeof savedRow>;

/** Today's price of the saved homes. A failure here leaves the list as it was saved, and says so. */
async function addToday(site: SiteApi, list: string, rows: Row[]): Promise<boolean> {
  if (!rows.length || (list !== "alquileres" && list !== "ventas")) return true;
  const path = list === "ventas" ? "/api/property-sales/tarjetas" : "/api/rentals/guardadas";
  const step = 24; // What the site answers of the homes for sale in one request.
  try {
    for (let i = 0; i < rows.length; i += step) {
      const part = rows.slice(i, i + step);
      const { items } = await site.get<{ items: Raw[] }>(path, { keys: part.map((row) => row.key).join(",") }, { ttlMs: TTL.search });
      const found = new Map(items.map((item) => [item.key as string, item]));
      for (const row of part) {
        const now = found.get(row.key);
        if (list === "ventas") {
          row.title ??= now?.title ? line(now.title) : undefined;
          row.detail ??= now ? [now.neighborhood, now.department].filter(Boolean).join(", ") || undefined : undefined;
        }
        const prices = list === "ventas" ? [now?.price && money(now.price.amount, now.price.currency)] : ((now?.offers ?? []) as Raw[]).map((offer) => money(offer.price, offer.currency));
        row.today = [...new Set(prices.filter(Boolean))].join(" o ") || "ya no aparece en el sitio";
      }
    }
    return true;
  } catch {
    return false;
  }
}

const rowText = (row: Row) =>
  `- ${[row.title ?? row.key, row.detail, row.price && `${row.today ? "al guardarla " : ""}${row.price}`, row.today && `hoy ${row.today}`, row.savedOn && `guardada el ${row.savedOn}`, row.link].filter(Boolean).join(" · ")}`;

export async function mySavedListings(account: AccountApi, site: SiteApi, input: { list?: string } = {}): Promise<ToolOutput> {
  const { lists } = await account.request<{ lists: Record<string, Entry[]> }>("GET", "/api/me/lists");
  const all = Object.entries(lists)
    .map(([list, entries]) => ({ list, name: nameOf(list), rows: entries.filter((entry) => entry.item !== undefined && entry.item !== null).map((entry) => savedRow(list, entry)) }))
    .filter(({ rows }) => rows.length);
  if (input.list && !all.some(({ list }) => list === input.list))
    throw new UserInputError(`No hay avisos guardados en "${input.list.slice(0, 40)}". Listas con avisos: ${all.map(({ list }) => list).join(", ") || "ninguna"}.`);
  const chosen = all.filter(({ list }) => !input.list || list === input.list);
  const read = await Promise.all(chosen.map(({ list, rows }) => addToday(site, list, rows)));
  if (!chosen.length)
    return {
      text: `No hay avisos guardados en la cuenta. Se guardan con el corazón de cada aviso; los guardados sin entrar a la cuenta quedan sólo en ese navegador hasta que la persona entre en ${siteUrl("/cuenta")}`,
      data: { lists: [] },
    };
  const shown = input.list ? Infinity : SHOWN;
  const text = chosen.flatMap(({ list, name, rows }, i) => [
    `${name} (${rows.length}, lista "${list}"):`,
    ...rows.slice(0, shown).map(rowText),
    ...(rows.length > shown ? [`  y ${rows.length - shown} más: pedí list="${list}".`] : []),
    ...(read[i] ? [] : ["  No se pudo leer el precio de hoy: el que figura es el del día en que se guardó."]),
  ]);
  return {
    text: [...text, "Son fotos del día en que se guardaron: el precio y la disponibilidad se confirman en el aviso."].join("\n"),
    data: { lists: chosen.map(({ list, name, rows }, i) => ({ list, name, total: rows.length, items: rows.slice(0, shown), todayRead: read[i] })) },
  };
}
