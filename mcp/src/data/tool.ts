// get_site_data: one tool over every dataset in registry.ts.

import { fold, siteUrl, type QueryValue } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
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

/** The address of the request, with everything checked: the site answers an unknown parameter as if nothing was asked. */
export function datasetRequest(key: SiteDataKey, raw: readonly string[] = []): { path: string; query: Record<string, QueryValue> } {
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
    given[name] = option ?? value.slice(0, 100);
  }
  const missing = dataset.needs?.filter((name) => !given[name]);
  if (missing?.length) throw new UserInputError(`A "${key}" le falta ${missing.map((name) => `${name} (${known[name]})`).join(" y ")}. Parámetros: ${paramHelp(dataset)}.`);
  const path = dataset.api.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = given[name]!;
    delete given[name];
    if (!/^[\w.:~-]+$/.test(value) || value.includes("..")) throw new UserInputError(`"${value.slice(0, 40)}" no sirve para "${name}": va ${known[name]}.`);
    return encodeURIComponent(value);
  });
  return { path, query: given };
}

const cutText = ({ section, total, shown, newest }: Cut): string =>
  `${section || "la lista"} (${shown ? `${shown} de ${total}${newest ? ", las más nuevas" : ""}` : `${total}, sin mostrar`})`;
const MAX_CUTS = 8;

/** Every dataset with its parameters: what the tool answers when none was named. */
function catalog(find = ""): ToolOutput {
  const words = fold(find).split(/\s+/).filter(Boolean);
  const all = SITE_DATA_KEYS.map((key) => ({ key, label: SITE_DATA[key].label, page: siteUrl(SITE_DATA[key].page), params: paramHelp(SITE_DATA[key]) }));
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
  const { path, query } = datasetRequest(input.dataset, input.params);
  const answer = await site.get<Json>(path, query, { ttlMs: TTL.catalog });
  const part = sectionOf(answer, input.section);
  if (part === undefined || part === null) {
    const names = sectionNames(answer);
    throw new UserInputError(`"${input.dataset}" no tiene la sección "${input.section?.slice(0, 80)}". Secciones: ${names.join(", ") || "ninguna"}.`);
  }
  const { value, cuts } = viewOf(part, input);
  const page = siteUrl(dataset.page);
  const lines = [
    `${dataset.label} — ${page}`,
    ...(input.find ? [`Sólo las filas con «${input.find}». Una lista vacía quiere decir que no hay ninguna.`] : []),
    JSON.stringify(value),
    ...(cuts.length
      ? [
          `Hay más: ${cuts.slice(0, MAX_CUTS).map(cutText).join("; ")}${cuts.length > MAX_CUTS ? `; y ${cuts.length - MAX_CUTS} listas más` : ""}. ` +
            "Pedilo con section, y con find, offset o limit.",
        ]
      : []),
  ];
  return { text: lines.join("\n"), data: { dataset: input.dataset, label: dataset.label, page, section: input.section ?? null, value, more: cuts } };
}
