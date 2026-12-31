// get_site_data: one tool over every dataset in registry.ts.

import { fold, siteUrl, slugify, type QueryValue } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { DEPARTMENTS } from "../register/departments.js";
import { TTL, type SiteApi } from "../site.js";
import { plain, unreadParams } from "./echo.js";
import { SITE_DATA, SITE_DATA_KEYS, type SiteDataKey, type SiteDataset } from "./registry.js";
import { sectionNames, sectionOf, viewOf, type Cut, type Json, type ViewInput } from "./view.js";

export interface SiteDataInput extends ViewInput {
  dataset?: SiteDataKey;
  /** "name=value", one each. */
  params?: string[];
}

const paramHelp = ({ params = {}, needs = [] }: SiteDataset): string =>
  Object.entries(params)
    .map(([name, hint]) => `${name}${needs.includes(name) ? " (obligatorio)" : ""}: ${hint}`)
    .join("; ") || "ninguno";

/** "alquiler | venta" → its options; undefined for a hint in words. */
const optionsOf = (hint: string) => (/^[\w-]+( \| [\w-]+)+$/.test(hint) ? hint.split(" | ") : undefined);

/** The department as the route wants it: its name, or with hyphens when the hint says so. */
function departmentOf(name: string, value: string, hint: string): string {
  const found = DEPARTMENTS.find((one) => plain(one) === plain(value));
  if (!found) throw new UserInputError(`"${value.slice(0, 40)}" no sirve para "${name}": va ${DEPARTMENTS.join(" | ")}.`);
  return hint.startsWith("con guiones") ? slugify(found) : found;
}

/** The address of the request, with everything checked: the site answers an unknown parameter as if nothing was asked. */
export function datasetRequest(key: SiteDataKey, raw: readonly string[] = []): { path: string; query: Record<string, QueryValue>; page: string } {
  const dataset = SITE_DATA[key];
  const known = dataset.params ?? {};
  const given: Record<string, string> = {};
  for (const item of raw) {
    const at = item.indexOf("=");
    const name = item.slice(0, at < 0 ? undefined : at).trim();
    const value = at < 0 ? "" : item.slice(at + 1).trim();
    if (!Object.hasOwn(known, name)) throw new UserInputError(`"${key}" no tiene el parámetro "${name.slice(0, 40)}". Parámetros: ${paramHelp(dataset)}.`);
    if (!value) throw new UserInputError(`A "${name}" le falta el valor: ${known[name]}.`);
    const options = optionsOf(known[name]!);
    const option = options?.find((one) => fold(one) === fold(value));
    if (options && !option) throw new UserInputError(`"${value.slice(0, 40)}" no sirve para "${name}": va ${known[name]}.`);
    given[name] = option ?? (/^dep(t|art)/.test(name) ? departmentOf(name, value, known[name]!) : value.slice(0, 100));
  }
  const missing = dataset.needs?.filter((name) => !given[name]);
  if (missing?.length) throw new UserInputError(`A "${key}" le falta ${missing.map((name) => `${name} (${known[name]})`).join(" y ")}. Parámetros: ${paramHelp(dataset)}.`);
  const page = Object.values(given).reduce((found, value) => dataset.pageOf?.[value] ?? found, dataset.page).replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(given[name]!));
  const path = dataset.api.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = given[name]!;
    delete given[name];
    if (!/^[\w.:~-]+$/.test(value) || value.includes("..")) throw new UserInputError(`"${value.slice(0, 40)}" no sirve para "${name}": va ${known[name]}.`);
    return encodeURIComponent(value);
  });
  return { path, query: { ...dataset.fixed, ...given }, page };
}

const PAGERS = ["page", "pagina", "offset"] as const;

/** Rows the site has and did not send: it answers its long lists by pages. */
function pending(answer: Json, dataset: SiteDataset): { list: string; sent: number; total: number; next?: string } | undefined {
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) return undefined;
  const list = ["items", "issues", "brands"].find((name) => Array.isArray(answer[name]));
  const total = [answer.total, answer.matched, answer.found].find((value) => typeof value === "number") as number | undefined;
  const sent = list ? (answer[list] as Json[]).length : 0;
  if (!list || !total || total <= sent) return undefined;
  const pager = PAGERS.find((name) => dataset.params && Object.hasOwn(dataset.params, name));
  const at = Number(pager === "offset" ? answer.offset : answer.page) || (pager === "offset" ? 0 : 1);
  const more = pager === "offset" ? at + sent < total : at * (Number(answer.perPage) || sent) < total;
  return { list, sent, total, ...(pager && more && { next: `${pager}=${pager === "offset" ? at + sent : at + 1}` }) };
}

const cutText = ({ section, total, shown, newest }: Cut): string =>
  `${section || "la lista"} (${shown ? `${shown} de ${total}${newest ? ", las más nuevas" : ""}` : `${total}, sin mostrar`})`;
const MAX_CUTS = 8;

/** Every dataset with its parameters: what the tool answers when none was named. */
function catalog(find = ""): ToolOutput {
  const words = fold(find).split(/\s+/).filter(Boolean);
  const all = SITE_DATA_KEYS.map((key) => ({ key, label: SITE_DATA[key].label, params: paramHelp(SITE_DATA[key]) }));
  const hits = words.length ? all.filter((row) => words.some((word) => fold(`${row.key} ${row.label}`).includes(word))) : all;
  const rows = hits.length ? hits : all;
  return {
    text: `Conjuntos de datos del sitio:\n${rows.map((row) => `- ${row.key}: ${row.label}${row.params === "ninguno" ? "" : `. Parámetros: ${row.params}`}`).join("\n")}`,
    data: { datasets: rows },
  };
}

export async function getSiteData(site: SiteApi, input: SiteDataInput): Promise<ToolOutput> {
  if (!input.dataset) return catalog(input.find);
  const dataset = SITE_DATA[input.dataset];
  const { path, query, page: address } = datasetRequest(input.dataset, input.params);
  const answer = await site.get<Json>(path, query, { ttlMs: TTL.catalog });
  const part = sectionOf(answer, input.section);
  if (part === undefined || part === null) {
    const names = sectionNames(answer);
    throw new UserInputError(`"${input.dataset}" no tiene la sección "${input.section?.slice(0, 80)}". Secciones: ${names.join(", ") || "ninguna"}.`);
  }
  const { value, cuts, clipped, next } = viewOf(part, input);
  const page = siteUrl(address);
  const ignored = unreadParams(query, sectionOf(answer, "query"));
  const rest = pending(answer, dataset);
  const paged = rest && (!input.section || input.section === rest.list) ? rest : undefined;
  const lines = [
    `${dataset.label} — ${page}`,
    ...ignored.map((name) => `OJO: el sitio no reconoció ${name}=${query[name]} y contestó sin ese dato. Va: ${dataset.params?.[name]}.`),
    ...(input.find ? [`Sólo las filas con «${input.find}»${paged ? ", buscadas nada más que en esta página" : ""}. Una lista vacía quiere decir que esta respuesta no tiene ninguna.`] : []),
    ...(paged ? [`El sitio mandó ${paged.sent} de ${paged.total} filas.${paged.next ? ` Las siguientes: params ${paged.next}.` : ""}${Object.keys(dataset.params ?? {}).some((name) => name !== "limit" && !PAGERS.some((pager) => pager === name)) ? " Para buscar entre todas, filtrá con params." : ""}`] : []),
    JSON.stringify(value),
    ...(cuts.length
      ? [
          `Hay más: ${cuts.slice(0, MAX_CUTS).map(cutText).join("; ")}${cuts.length > MAX_CUTS ? `; y ${cuts.length - MAX_CUTS} listas más` : ""}. ` +
            "Pedilo con section, y con find, offset o limit.",
        ]
      : []),
    ...(next ? [`El texto sigue: la misma section con offset=${next}.`] : clipped ? [`Un texto que termina en «…» está cortado. Entero, con su section: ${clipped}.`] : []),
  ];
  return { text: lines.join("\n"), data: { dataset: input.dataset, label: dataset.label, page, section: input.section ?? null, value, more: cuts, ...(ignored.length && { ignored }), ...(paged && { total: paged.total }) } };
}
