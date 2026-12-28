// Los precios de dentista cargados a mano en el app (/precios-dentista-uruguay): cada semana se mira si el
// monto sigue escrito en la página de la clínica y si las listas oficiales tienen una edición más nueva.
//
// El backend no importa nada del app: qué mirar lo dice `GET /api/dentista/precios/fuentes`. Acá no se corrige
// ningún precio: la página deja de mostrar el que faltó dos veces seguidas o nadie vio en 100 días
// (`dentalClinicRows`), y de una lista nueva avisa classes/freshness.
import * as cheerio from "cheerio";
import axios from "axios";
import { robotsAllows } from "../bankosbrands/site";
import { siteBaseUrl } from "../creatorreport/catalog";
import { publicUrl } from "../incubadoras/http";
import { pageFetcher, type SiteFetch } from "../residenciales/website";
import { daysBetween } from "./build";
import { NEGOCIOS_UA, readableLines } from "./site";
import type { Store } from "./store";

const EVERY_DAYS = 7;
const PAUSE_MS = 800;
/** Con menos texto que esto la página se arma en el navegador o es un desafío: no dice nada. */
const MIN_TEXT = 200;

interface PriceSource {
  id: string;
  url: string;
  amount: number;
}
interface ListSource {
  id: string;
  label: string;
  /** El archivo que usa la página. */
  url: string;
  /** Dónde aparecería uno más nuevo, y qué dice su nombre. */
  page: string;
  named: string;
  validTo: string | null;
}
export interface DentalSources {
  prices: PriceSource[];
  lists: ListSource[];
}

export interface PriceCheck {
  id: string;
  askedAt: string;
  /** El último día en que el monto estaba. */
  okAt: string | null;
  /** Revisiones seguidas en que la página contestó sin el monto. Sólo cuentan si alguna vez se lo leyó. */
  misses: number;
}
export interface ListCheck extends Pick<ListSource, "id" | "label" | "url" | "validTo"> {
  askedAt: string;
  /** El último día en que la página oficial enlazaba una lista. */
  seenAt: string | null;
  /** Lo que enlazaba cuando se cargó la nuestra: lo que aparece después es otra edición. */
  known: string[];
  /** Una edición más nueva que la nuestra. */
  newer: string | null;
}
export interface DentalCheckDoc {
  checkedAt: string;
  prices: PriceCheck[];
  lists: ListCheck[];
}

const FREE = String.raw`(?:gratis|gratuit\w+|sin (?:costo|cargo)|bonificad\w+)`;
/** «Consulta sin costo» o «Gratis la primera consulta», y no «envío gratis». */
const FREE_VISIT = new RegExp(
  String.raw`\b(?:consulta|valoraci[oó]n|evaluaci[oó]n)[^.;]{0,60}\b${FREE}|\b${FREE}[^.;]{0,30}\b(?:consulta|valoraci[oó]n|evaluaci[oó]n)`,
  "i"
);
const SIGN_BEFORE = /(?:\$ ?u?|u ?\$ ?s?|us ?\$|\buyu|\busd|\bpesos) ?$/i;
const SIGN_AFTER = /^(?:[.,]00)? ?(?:\$|pesos\b|uyu\b|usd\b|d[oó]lares\b)/i;
/** «Antes $ 1.700, ahora $ 1.950»: está escrito, pero ya no es el precio. */
const NO_LONGER = /\b(?:antes|era|anterior)(?: de| a)?:? ?$/i;

/** ¿El monto sigue escrito como un precio? 1.700, 1,700, 1700, 1 700 o 1.700,00, con su moneda al lado. */
export function writesAmount(text: string, amount: number): boolean {
  if (amount === 0) return FREE_VISIT.test(text);
  const digits = amount.toString().replace(/\B(?=(\d{3})+$)/g, "([., ]?)");
  return [...text.matchAll(new RegExp(`(?<!\\d[.,-]?)${digits}(?!\\d|[.,](?!00(?!\\d))\\d)`, "g"))].some(({ 0: written, 1: separator, index = 0 }) => {
    const before = text.slice(Math.max(0, index - 30), index).replace(/\s/g, " ");
    const after = text.slice(index + written.length, index + written.length + 12).replace(/\s/g, " ");
    // «1 700 000» es otro número; «$ 1.700 45 minutos», no.
    if (separator === " " && /^ \d{3}(?!\d)/.test(after)) return false;
    const sign = SIGN_BEFORE.exec(before);
    return (!!sign || SIGN_AFTER.test(after)) && !NO_LONGER.test(before.slice(0, sign?.index ?? before.length));
  });
}

const uploadMonth = (url: string): string => /\/uploads\/(\d{4}\/\d{2})\//.exec(url)?.[1] ?? "";
/** Lo que enlaza una página (o la lista de archivos de un WordPress, que escapa las barras) y se llama así. */
const listsIn = (body: string, page: string, named: string): string[] => {
  const links = [...body.replaceAll("\\/", "/").matchAll(/["']((?:https?:\/)?\/[^\s"'<>\\?#]+)/gi)].map(([, link]) => new URL(link, page).toString());
  return [...new Set(links)].filter(url => url.slice(url.lastIndexOf("/")).toLowerCase().includes(named));
};

const isText = (value: unknown): value is string => typeof value === "string" && !!value;
/** Una respuesta sin precios es una ruta rota, no una guía vacía. */
export function parseSources(raw: unknown): DentalSources {
  const data = (raw ?? {}) as Partial<Record<keyof DentalSources, any[]>>;
  const rows = (name: keyof DentalSources): any[] => (Array.isArray(data[name]) ? data[name] : []);
  const prices = rows("prices").filter(one => isText(one?.id) && Number.isFinite(one.amount) && publicUrl(one.url));
  const lists = rows("lists").filter(one => [one?.id, one?.label, one?.url, one?.named].every(isText) && publicUrl(one.page));
  if (!prices.length || !lists.length) throw new Error("precios de dentista: la respuesta no trae fuentes");
  return { prices, lists };
}
const fetchSources = async (): Promise<DentalSources> =>
  parseSources((await axios.get(`${siteBaseUrl()}/api/dentista/precios/fuentes`, { timeout: 20_000, headers: { "User-Agent": NEGOCIOS_UA } })).data);

export interface DentalCheckOptions {
  store: Pick<Store, "dentalCheck" | "saveDentalCheck">;
  day: string;
  now: Date;
  sources?: () => Promise<DentalSources>;
  fetchPage?: SiteFetch["page"];
  wait?: number;
}

export async function checkDentalPrices({
  store,
  day,
  now,
  sources = fetchSources,
  fetchPage = pageFetcher(NEGOCIOS_UA),
  wait = PAUSE_MS,
}: DentalCheckOptions): Promise<string> {
  const { prices, lists } = await sources();
  const last = await store.dentalCheck();
  const isDue = (check: { askedAt: string } | undefined): boolean => !check || daysBetween(check.askedAt, day) >= EVERY_DAYS;

  const rules = new Map<string, string>();
  /** El texto de la respuesta; "" si la página ya no existe y null si no contestó. */
  const ask = async (url: string): Promise<string | null> => {
    const { origin, pathname } = new URL(url);
    if (!rules.has(origin)) {
      const robots = await fetchPage(`${origin}/robots.txt`);
      rules.set(origin, robots?.status === 200 && !/<html/i.test(robots.body) ? robots.body : "");
    }
    if (!robotsAllows(rules.get(origin)!, pathname)) return null;
    await new Promise(resolve => setTimeout(resolve, wait));
    const answer = await fetchPage(url);
    if (answer?.status === 200) return answer.body;
    return answer && [404, 410].includes(answer.status) ? "" : null;
  };
  const pages = new Map<string, string | null>();
  /** Lo que dice la página, que se pide una vez aunque tenga varios precios; null si no prueba nada. */
  const textOf = async (url: string): Promise<string | null> => {
    if (!pages.has(url)) {
      const body = await ask(url);
      const text = body && readableLines(cheerio.load(body)).join("\n");
      pages.set(url, body && text!.length < MIN_TEXT ? null : text);
    }
    return pages.get(url)!;
  };

  const doc: DentalCheckDoc = { checkedAt: now.toISOString(), prices: [], lists: [] };
  for (const { id, url, amount } of prices) {
    const before = last?.prices.find(check => check.id === id);
    if (!isDue(before)) {
      doc.prices.push(before!);
      continue;
    }
    const text = await textOf(url);
    const { okAt = null, misses = 0 } = before ?? {};
    if (text !== null && writesAmount(text, amount)) doc.prices.push({ id, askedAt: day, okAt: day, misses: 0 });
    else doc.prices.push({ id, askedAt: day, okAt, misses: text === null || !okAt ? misses : misses + 1 });
  }
  for (const { id, label, url, page, named, validTo } of lists) {
    const known = last?.lists.find(check => check.id === id);
    // Al cargar la lista nueva, lo anterior deja de valer.
    const before = known?.url === url ? known : undefined;
    const found = isDue(before) ? listsIn((await ask(page)) ?? "", page, named) : null;
    const seen = !!found?.length;
    const links = before?.known.length ? before.known : (found ?? []);
    // Otra edición puede subirse el mismo mes que la nuestra: también es nueva la que antes no estaba.
    const isNewer = (link: string): boolean => link !== url && (uploadMonth(link) > uploadMonth(url) || !links.includes(link));
    doc.lists.push({
      id,
      label,
      url,
      validTo,
      askedAt: found ? day : before!.askedAt,
      seenAt: seen ? day : (before?.seenAt ?? null),
      known: links,
      newer: seen ? (found.filter(isNewer).sort((a, b) => uploadMonth(b).localeCompare(uploadMonth(a)))[0] ?? null) : (before?.newer ?? null),
    });
  }
  await store.saveDentalCheck(doc);
  const asked = doc.prices.filter(check => check.askedAt === day);
  return `precios de dentista: ${asked.length} revisados, ${asked.filter(check => check.okAt === day).length} siguen, ${doc.prices.filter(check => check.misses).length} faltan de su página`;
}
