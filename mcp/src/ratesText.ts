// The currency tools as text. Some clients hand the model only this (the site's own chat does) and
// others only the structured data: what a question needs (the price of one house, how the dollar
// moved, where a headline is) has to be in both.

import type { NewsItem } from "./api.js";
import type { BestHouseResult, BestPrice, ConvertResult, HouseListItem, HousePrice, RatesResult } from "./tools.js";

/** An Argentine peso is worth cents: two decimals would say nothing of it. */
const price = (n: number) => n.toLocaleString("es-UY", { minimumFractionDigits: 2, maximumFractionDigits: n < 10 ? 4 : 2 });
const day = (iso: unknown) => String(iso ?? "").slice(0, 10);

const named = ({ name, channel }: { name: string; channel?: string }) => (channel ? `${name} (${channel})` : name);

const place = (n: string) => n.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase());
/** The best price, and where: it is often in one city only. */
const located = (h: Omit<BestPrice, "counter">) =>
  named(h) + (h.departments?.length ? ` — sucursales en ${h.departments.length > 4 ? `${h.departments.length} departamentos` : h.departments.map(place).join(", ")}` : "") +
  (h.tied.length ? `; al mismo precio: ${h.tied.slice(0, 6).join(", ")}${h.tied.length > 6 ? ` y ${h.tied.length - 6} más` : ""}` : "");
/** The best price; when it asks for an account, also the best one without. */
const bestText = (h: BestPrice) => `${price(h.rate)}, ${located(h)}.` + (h.counter ? ` En mostrador y sin cuenta: ${price(h.counter.rate)}, ${located(h.counter)}.` : "");

const houseLine = (h: HousePrice) =>
  `- ${named(h)}: compra ${price(h.buy)} / venta ${price(h.sell)}` +
  (h.offMarket ? " — fuera de mercado o sin actualizar: no la recomiendes" : h.frozen ? " — hace días que no cambia" : "");

export function ratesText(r: RatesResult): string {
  return [
    `${r.currency} al ${day(r.date)}, en pesos uruguayos: ${r.houseCount} cotizaciones. «Compra» es lo que la casa te paga; «venta», lo que te cobra.`,
    `Promedio: compra ${price(r.marketAvgBuy)} / venta ${price(r.marketAvgSell)}.`,
    `Mejor para vender ${r.currency}: ${bestText(r.bestBuy)}`,
    `Mejor para comprar ${r.currency}: ${bestText(r.bestSell)}`,
    `Menor diferencia entre compra y venta: ${named(r.lowestSpread)}, ${price(r.lowestSpread.spread)}.`,
    "Por casa, de la que vende más barato a la que vende más caro:",
    ...r.houses.map(houseLine),
  ].join("\n");
}

export const bestHouseText = (r: BestHouseResult): string =>
  `Mejor lugar para ${r.side === "buy" ? "comprar" : "vender"} ${r.currency}, en pesos por unidad: ${bestText(r)}`;

export const convertText = (r: ConvertResult): string =>
  [
    `${price(r.amount)} ${r.from} = ${price(r.result)} ${r.to}${r.steps.length ? `, con el mejor precio de hoy (${r.path})` : ""}.`,
    ...r.steps.map((step) => `${step.side === "sell" ? "Vendiendo" : "Comprando"} ${step.currency} a ${price(step.rate)}, ${named(step)}.`),
    r.counterResult !== undefined ? `En mostrador y sin cuenta: ${price(r.counterResult)} ${r.to}.` : "",
  ]
    .filter(Boolean)
    .join("\n");

export const housesText = (houses: HouseListItem[]): string =>
  houses.map((h) => [`- ${h.name} (id: ${h.origin})`, h.website, h.departments?.join(", ")].filter(Boolean).join(" — ")).join("\n");

export const newsText = (items: NewsItem[]): string =>
  items
    .map((n) => {
      const at = new Date(n.pubDate);
      return `- ${n.title} — ${n.source}${Number.isNaN(at.getTime()) ? "" : `, ${day(at.toISOString())}`}: ${n.link}`;
    })
    .join("\n") || "Sin titulares.";

interface Side {
  min?: number;
  max?: number;
  avg?: number;
  current?: number;
  change?: number;
}
interface Evolution {
  statistics?: { type?: string; buy?: Side; sell?: Side; dateRange?: { start?: string; end?: string } };
  evolution?: Array<{ date?: string; type?: string; buy?: number; sell?: number }>;
}

/** Points of the series written out: enough to see its shape. */
const POINTS = 13;

const sideText = (label: string, side: Side | undefined) =>
  side && typeof side.current === "number"
    ? `${label}: hoy ${price(side.current)}, mínimo ${price(side.min ?? side.current)}, máximo ${price(side.max ?? side.current)}` +
      (typeof side.avg === "number" ? `, promedio ${price(side.avg)}` : "") +
      (typeof side.change === "number" ? `, variación ${side.change > 0 ? "+" : ""}${side.change.toFixed(1).replace(".", ",")} %` : "")
    : "";

export function evolutionText(origin: string, currency: string, months: number, raw: unknown): string {
  const { statistics, evolution } = (raw ?? {}) as Evolution;
  const kind = statistics?.type ?? "";
  // A bank publishes two series (counter and app): the statistics are of one, and so are the points.
  const rows = (Array.isArray(evolution) ? evolution : []).filter((row) => (row.type ?? "") === kind && typeof row.sell === "number");
  const head = `${currency.toUpperCase()} en ${origin}, últimos ${months} meses`;
  if (!rows.length) return `${head}: sin datos. Los ids de las casas están en list_houses.`;
  const step = Math.max(1, (rows.length - 1) / (POINTS - 1));
  const picked = [...new Set(Array.from({ length: Math.min(POINTS, rows.length) }, (_, i) => rows[Math.min(rows.length - 1, Math.round(i * step))]!))];
  return [
    `${head} (${day(rows[0]!.date)} a ${day(rows.at(-1)!.date)}), en pesos:`,
    sideText("Compra", statistics?.buy),
    sideText("Venta", statistics?.sell),
    `Compra / venta en algunas fechas: ${picked.map((row) => `${day(row.date)} ${price(row.buy ?? 0)} / ${price(row.sell!)}`).join("; ")}.`,
  ]
    .filter(Boolean)
    .join("\n");
}
