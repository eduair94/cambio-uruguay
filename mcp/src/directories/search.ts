// search_directory: one tool over every directory in registry.ts. It checks the filters before
// asking (the site ignores an unknown one in silence, and an answer that says "sólo de Pocitos"
// over an unfiltered list is worse than an error) and always returns the link that reproduces
// the search on the site.

import { DEPARTMENTS } from "../register/departments.js";
import { fmt, fold, matchesWords, siteUrl, slugify, type QueryValue } from "../format.js";
import { refuseInvertedRanges, UserInputError, type ToolOutput } from "../output.js";
import { resolveNear } from "../rentals/search.js";
import { TTL, type SiteApi } from "../site.js";
import { DISCOUNT_FILTERS, DISCOUNT_LABEL, searchDiscounts } from "./discounts.js";
import { cleanRow, DIRECTORY_KEYS, directoryOf, FILTER_MEANING, routeOf, type Directory, type DirectoryKey, type DirectoryRow } from "./registry.js";

export type SearchableDirectory = DirectoryKey | "descuentos";
export const SEARCHABLE_DIRECTORIES = [...DIRECTORY_KEYS, "descuentos"] as [SearchableDirectory, ...SearchableDirectory[]];

/** What each directory is and the names of its filters: how a model picks one. */
export const directorySummaries = () =>
  SEARCHABLE_DIRECTORIES.map((key) =>
    key === "descuentos"
      ? { key, label: DISCOUNT_LABEL, page: "/descuentos-con-tarjeta-uruguay", filters: ["banco", "rubro", "dia"], help: DISCOUNT_FILTERS }
      : { key, label: directoryOf(key).label, page: directoryOf(key).page, filters: Object.keys(directoryOf(key).filters), help: filterHelp(directoryOf(key)) }
  );

export interface DirectorySearchInput {
  directory: SearchableDirectory;
  text?: string;
  department?: string;
  minPrice?: number;
  maxPrice?: number;
  /** "clave=valor", one per filter; a comma joins several options of one. */
  filters?: string[];
  sort?: string;
  page?: number;
  limit?: number;
}

type Raw = Record<string, any>;

const meaning = (key: string) => (Object.hasOwn(FILTER_MEANING, key) ? ` (${FILTER_MEANING[key]})` : "");
const describe = (key: string, spec: Directory["filters"][string]) =>
  typeof spec === "string" ? `${key} (${spec})` : "hint" in spec ? `${key} (${spec.hint})` : spec.length === 1 && spec[0] === "1" ? `${key}=1` : `${key}=${spec.join("|")}${meaning(key)}`;

/** Every filter of a directory in one line, for the error that corrects a wrong one. */
export function filterHelp(directory: Directory): string {
  const parts = Object.entries(directory.filters).map(([key, spec]) => describe(key, spec));
  return parts.length ? parts.join("; ") : "ninguno";
}

function departmentName(input: string): string {
  const wanted = fold(input);
  const hit = DEPARTMENTS.find((name) => fold(name) === wanted) ?? DEPARTMENTS.find((name) => slugify(name) === slugify(input));
  if (!hit) throw new UserInputError(`"${input}" no es un departamento de Uruguay. Un barrio o una ciudad va en text o en su filtro. Departamentos: ${DEPARTMENTS.join(", ")}.`);
  return hit;
}

/** "60.000", "60000 km", "4,5" → a number the site reads; anything else, undefined. */
function plainNumber(value: string): number | undefined {
  const digits = /^\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(?:km|m2|m²|cc|%)?\s*$/i.exec(value);
  return digits ? Number(`${digits[1]!.replace(/\./g, "")}.${digits[2] ?? 0}`) : undefined;
}

/** What a filter that takes a number accepts; undefined for any other. */
function numberSpec(directory: Directory, key: string) {
  const spec = Object.hasOwn(directory.filters, key) ? directory.filters[key] : undefined;
  return typeof spec === "object" && "hint" in spec && spec.number ? spec : undefined;
}

/** "marca=honda" → ["marca", "honda"], checked against what the directory accepts. */
function parseFilter(directory: Directory, raw: string): [string, string | number] {
  const at = raw.indexOf("=");
  const key = (at < 0 ? raw : raw.slice(0, at)).trim();
  let value = at < 0 ? "" : raw.slice(at + 1).trim();
  const spec = Object.hasOwn(directory.filters, key) ? directory.filters[key] : undefined;
  if (spec === undefined) throw new UserInputError(`Este directorio no tiene el filtro "${key}". Filtros: ${filterHelp(directory)}.`);
  if (!value) throw new UserInputError(`Al filtro "${key}" le falta el valor: ${describe(key, spec)}.`);
  if (directory.single?.includes(key) && value.includes(",")) throw new UserInputError(`"${key}" lleva una sola opción por búsqueda: repetí la búsqueda con cada una.`);
  if (typeof spec === "string") return [key, value.slice(0, 100)];
  if ("hint" in spec) {
    if (spec.number) {
      const amount = plainNumber(value);
      const [min, max] = spec.number;
      if (amount === undefined || amount < min || amount > max || (!spec.decimals && (value.includes(",") || !Number.isInteger(amount))))
        throw new UserInputError(`"${value.slice(0, 40)}" no sirve para "${key}": va un número${spec.decimals ? "" : " entero"} entre ${fmt(min)} y ${fmt(max)} (${spec.hint}).`);
      return [key, amount];
    }
    const typed = value;
    if (spec.slug) value = value.split(",").map(slugify).filter(Boolean).join(",");
    if (!value) throw new UserInputError(`"${typed.slice(0, 40)}" no sirve para "${key}": ${spec.hint}.`);
    if (spec.pattern && !value.split(",").every((part) => spec.pattern!.test(part.trim()))) throw new UserInputError(`"${value.slice(0, 80)}" no sirve para "${key}": ${spec.hint}.`);
    return [key, value.slice(0, 100)];
  }
  if (spec.length === 1 && spec[0] === "1" && /^(true|s[ií]|yes)$/i.test(value)) value = "1";
  const values = value.split(",").map((part) => part.trim()).filter(Boolean);
  const matched = values.map((part) => spec.find((option) => option === part) ?? spec.find((option) => slugify(option) === slugify(part)));
  const wrong = values.filter((_, i) => !matched[i]);
  if (wrong.length || !values.length) throw new UserInputError(`"${wrong.join(", ") || value}" no es un valor de "${key}". Valores${meaning(key)}: ${spec.join(", ")}.`);
  return [key, matched.join(",")];
}

/** ["type=casa", "type=apartamento"] is one filter with two options: the last one must not win. */
function joinRepeated(directory: Directory, filters: readonly string[]): string[] {
  const values = new Map<string, string[]>();
  for (const raw of filters) {
    const [key = "", ...rest] = raw.split("=");
    const known = values.get(key.trim()) ?? [];
    const value = rest.join("=").trim();
    if (!known.includes(value)) known.push(value);
    values.set(key.trim(), known);
  }
  return [...values].map(([key, options]) => {
    // Joined, 5 and 7 would read as 5,7.
    if (options.length > 1 && numberSpec(directory, key)) throw new UserInputError(`"${key}" lleva un solo número por búsqueda: repetí la búsqueda con cada uno.`);
    return `${key}=${options.filter(Boolean).join(",")}`;
  });
}

/** The shared arguments and the directory's own filters → the query of its page and its API. */
/**
 * "The cheapest" asked of a directory without that order. Refusing the search left the model without
 * the list, and it named the cheapest of a partial page: it gets the list, and is told it is not sorted.
 */
const cannotSortByPrice = (directory: Directory, input: DirectorySearchInput) => input.sort === "cheapest" && !directory.sort?.cheap;

export function directoryParams(directory: Directory, input: DirectorySearchInput): Record<string, QueryValue> {
  const params: Record<string, QueryValue> = {};
  const refuse = (what: string) => {
    throw new UserInputError(`Este directorio no filtra por ${what}. Filtros: ${filterHelp(directory)}.`);
  };
  for (const raw of joinRepeated(directory, input.filters ?? [])) {
    const [key, value] = parseFilter(directory, raw);
    params[key] = value;
  }
  const text = input.text?.replace(/\s+/g, " ").trim();
  if (text) params[directory.text ?? "q"] = text.slice(0, 80);
  if (input.department?.trim()) {
    if (!directory.department) refuse("departamento");
    const name = departmentName(input.department);
    params[directory.department!.key] = directory.department!.as === "slug" ? slugify(name) : name;
  }
  const { minPrice, maxPrice } = input;
  refuseInvertedRanges(input);
  refuseInvertedRanges(params);
  if (minPrice !== undefined || maxPrice !== undefined) {
    if (!directory.price) refuse("precio");
    if (minPrice !== undefined) params[directory.price!.min!] = minPrice;
    if (maxPrice !== undefined) params[directory.price!.max!] = maxPrice;
  }
  if (input.sort && !cannotSortByPrice(directory, input)) {
    if (!directory.sort) refuse("orden");
    const { key, values, cheap } = directory.sort!;
    const sort = input.sort === "cheapest" ? cheap : input.sort;
    if (!sort || !values.includes(sort)) throw new UserInputError(`"${input.sort}" no es un orden de este directorio. Órdenes: ${values.join(", ")}.`);
    params[key] = sort;
  }
  if (input.page && input.page > 1 && directory.pageKey) params[directory.pageKey] = input.page;
  const wrong = directory.together?.(params);
  if (wrong) throw new UserInputError(wrong);
  return params;
}

const at = (raw: Raw, path: string): unknown => (path ? path.split(".").reduce<any>((value, key) => value?.[key], raw) : raw);

interface Option {
  value: string;
  count?: number;
}
/** The options the site counted for this search, by filter name. */
function countedOptions(directory: Directory, facets: unknown): Map<string, Option[]> {
  const counted = new Map<string, Option[]>();
  if (!facets || typeof facets !== "object") return counted;
  for (const [name, options] of Object.entries(facets as Record<string, unknown>)) {
    const key = directory.facets?.[name] ?? name;
    if (!Object.hasOwn(directory.filters, key)) continue;
    const rows: Option[] = Array.isArray(options)
      ? options.map((option: Raw) => ({ value: String(option.value ?? option.slug ?? ""), count: option.count }))
      : options && typeof options === "object"
        ? Object.entries(options).map(([value, count]) => ({ value, count: Number(count) }))
        : [];
    counted.set(key, rows.filter((row) => row.value));
  }
  return counted;
}

const optionList = (options: Option[], max: number) =>
  options
    .slice(0, max)
    .map((row) => (row.count ? `${row.value} (${fmt(row.count)})` : row.value))
    .join(", ");

/** Those options as filters the next call can use. */
const refinements = (counted: Map<string, Option[]>, params: Record<string, QueryValue>): string[] =>
  [...counted].flatMap(([key, options]) => (params[key] === undefined && options.length > 1 ? [`${key}${meaning(key)}: ${optionList(options, 8)}`] : []));

/** The site drops an option it does not know and answers everything: that must not read as an answer. */
function refuseUnknownOptions(directory: Directory, counted: Map<string, Option[]>, params: Record<string, QueryValue>, total: number) {
  if (!total) return;
  for (const [key, spec] of Object.entries(directory.filters)) {
    if (typeof spec !== "object" || !("counted" in spec) || !spec.counted || params[key] === undefined) continue;
    const options = counted.get(key) ?? [];
    const known = new Set(options.map(({ value }) => fold(value)));
    const wrong = String(params[key]).split(",").map((part) => part.trim()).filter((part) => !known.has(fold(part)));
    if (wrong.length) throw new UserInputError(`"${wrong.join(", ")}" no es una opción de "${key}" con resultados en esta búsqueda. Opciones: ${optionList(options, 40) || spec.hint}.`);
  }
}

function rowLine(row: DirectoryRow, index: number): string {
  const head = [row.title, row.price, row.place].filter(Boolean).join(" — ");
  const facts = [...(row.facts ?? []), row.source ? `en ${row.source}` : ""].filter(Boolean).join(" · ");
  return [
    `${index + 1}. ${head}`,
    facts && `   ${facts}`,
    row.warning && `   Ojo: ${row.warning}`,
    row.siteUrl && `   ficha: ${row.siteUrl}`,
    row.url && `   ${row.siteUrl ? "original" : "aviso"}: ${row.url}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * A name that finds nothing: written another way ("cordon", "LG") or not an option at all
 * ("Atlántida", where there are Atlántida Sur and Norte). The first is rewritten in `params`; the
 * second is told, because beside other names ("Narnia,Aguada") it goes missing without a word.
 */
async function respell(site: SiteApi, directory: Directory, api: string, res: Raw, params: Record<string, QueryValue>, total: number): Promise<{ changed: boolean; missing: string[] }> {
  let changed = false;
  const missing: string[] = [];
  const ask = (query: Record<string, QueryValue>) => site.get<Raw>(api, { ...directory.fixed, ...query }, { ttlMs: TTL.search });
  for (const [key, spec] of Object.entries(directory.filters)) {
    if (typeof spec !== "object" || !("named" in spec) || !spec.named || params[key] === undefined) continue;
    const asked = String(params[key]).split(",").map((name) => name.trim()).filter(Boolean);
    if (total && asked.length === 1) continue;
    const { [key]: _names, ...others } = params;
    let options = countedOptions(directory, res.facets).get(key) ?? [];
    if (!asked.every((name) => options.some(({ value }) => value === name))) options = countedOptions(directory, (await ask(others))?.facets).get(key) ?? options;
    const names: string[] = [];
    for (const name of asked) {
      const hit = options.find(({ value }) => value === name) ?? options.find(({ value }) => slugify(value) === slugify(name));
      names.push(hit?.value ?? name);
      // The site may count only its commonest names: one it left out is asked for by itself.
      if (hit || (total && Number(at(await ask({ ...others, [key]: name }), directory.total!)))) continue;
      const near = options.filter(({ value }) => slugify(value).includes(slugify(name)));
      const shown = near.length ? near : options;
      missing.push(
        `"${name}" no tiene resultados en "${key}" con el resto de esta búsqueda. ` +
          (shown.length ? `${near.length ? "Parecidos" : "Opciones"}: ${optionList(shown, 20)}.` : `Se escribe así: ${spec.hint}.`) +
          (directory.text ? " Si no es ninguna, sacá el filtro y poné el nombre en text." : "")
      );
    }
    if (names.join(",") === params[key]) continue;
    params[key] = names.join(",");
    changed = true;
  }
  return { changed, missing };
}

/** The name as the site spells it, or the ones there are. */
function knownName(rows: Raw[], namesOf: (row: Raw) => readonly unknown[], key: string, asked: string): string {
  const names = [...new Set(rows.flatMap(namesOf).filter((name): name is string => typeof name === "string" && !!name))].sort();
  const hit = names.find((name) => slugify(name) === slugify(asked));
  if (!hit) throw new UserInputError(`"${asked}" no figura en "${key}". Opciones: ${names.slice(0, 80).join(", ")}.`);
  return hit;
}

const EARTH_KM = 6371;
/** Straight line, in km. */
function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const half = (degrees: number) => Math.sin((degrees * rad) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(half(b.lat - a.lat) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * half(b.lng - a.lng)));
}

/** The rows that say where they are, nearest first. */
async function nearestFirst(site: SiteApi, rows: Raw[], point: NonNullable<NonNullable<Directory["local"]>["point"]>, place: string, department?: string) {
  const found = await resolveNear(site, { near: place }, department);
  if (!found) throw new UserInputError('"cerca" necesita un lugar o una dirección.');
  const near = rows
    .flatMap((row) => {
      const { lat, lng } = point(row);
      return typeof lat === "number" && typeof lng === "number" ? [{ row, km: distanceKm(found, { lat, lng }) }] : [];
    })
    .sort((a, b) => a.km - b.km);
  return { rows: near.map(({ row }) => row), km: new Map(near.map(({ row, km }) => [row, km])), from: found.label || place };
}

/** "Maldonado" typed as words finds what says Maldonado (a street, a name), not what is there. */
function departmentAsText(directory: Directory, input: DirectorySearchInput): string | undefined {
  if (!directory.department || input.department || !input.text) return undefined;
  const name = DEPARTMENTS.find((department) => slugify(department) === slugify(input.text!));
  return name && `text busca la palabra "${name}" (una calle o un nombre también la dicen): si es el departamento, repetí la búsqueda con department="${name}" y sin text.`;
}

/**
 * The business types are collected one at a time, over weeks. One that was never collected answers the
 * same `unavailable` as a failed read, and "try again in a few minutes" is a false promise for it.
 */
async function refuseUnsweptBusiness(site: SiteApi, type: string): Promise<void> {
  const hub = await site.get<{ rubros?: { key: string; total: number }[]; unavailable?: boolean }>("/api/negocios", undefined, { ttlMs: TTL.search }).catch(() => undefined);
  const types = hub?.unavailable === true || !Array.isArray(hub?.rubros) ? [] : hub.rubros;
  const ready = types.filter((row) => row.total > 0).map((row) => row.key);
  if (!ready.length || types.find((row) => row.key === type)?.total !== 0) return;
  throw new UserInputError(
    `El sitio todavía no relevó ${type}: no hay lista para mostrar, y eso no quiere decir que no existan. No es una falla: reintentar no sirve. Rubros con datos hoy: ${ready.join(", ")}.`
  );
}

/** The filters that are part of the address, as a person names them. */
const PATH_NAMES: Record<string, string> = { rubro: "el rubro", marca: "la marca" };

export async function searchDirectory(site: SiteApi, input: DirectorySearchInput): Promise<ToolOutput> {
  if (input.directory === "descuentos") return searchDiscounts(site, input);
  const directory = directoryOf(input.directory);
  const params = directoryParams(directory, input);
  const { path } = directory;
  if (path && !params[path]) {
    const spec = directory.filters[path]!;
    throw new UserInputError(`Decí ${PATH_NAMES[path]}: filters=["${path}=${Array.isArray(spec) ? spec[0] : "…"}"]. ${describe(path, spec)}.`);
  }
  if (path && String(params[path]).includes(",")) throw new UserInputError(`Buscá de a uno (${PATH_NAMES[path]}): repetí la llamada con cada uno.`);
  let route = routeOf(input.directory, params);
  const limit = Math.max(1, Math.min(24, input.limit ?? 10));
  const page = Math.max(1, input.page ?? 1);

  const ask = () =>
    site.get<Raw>(route.api, directory.local ? directory.fixed : { ...directory.fixed, ...route.params }, { ttlMs: directory.local ? TTL.catalog : TTL.search });
  let res = await ask();
  if (input.directory === "negocios" && res?.unavailable === true) await refuseUnsweptBusiness(site, String(params.rubro));
  if (!res || typeof res !== "object" || res.unavailable === true || res.status === "unavailable" || res.status === "preparing")
    throw new UserInputError(`El directorio «${directory.label}» no está disponible en este momento; reintentá en unos minutos o abrí ${siteUrl(route.page)}.`);

  let missing: string[] = [];
  if (directory.total && page === 1) {
    const names = await respell(site, directory, route.api, res, params, Number(at(res, directory.total)) || 0);
    missing = names.missing;
    if (names.changed) {
      route = routeOf(input.directory, params);
      res = await ask();
    }
  }

  const all = at(res, directory.items);
  let rows: Raw[] = Array.isArray(all) ? all : [];
  let total = Number(directory.total ? at(res, directory.total) : rows.length) || 0;
  let shownParams = route.params;
  let km = new Map<Raw, number>();
  let from = "";
  const counted = countedOptions(directory, res.facets);
  refuseUnknownOptions(directory, counted, params, total);
  if (directory.local) {
    const { haystack, match = {}, link, point } = directory.local;
    const text = params[directory.text ?? "q"] as string | undefined;
    for (const [key, namesOf] of Object.entries(directory.local.names ?? {})) if (params[key] !== undefined) params[key] = knownName(rows, namesOf, key, String(params[key]));
    rows = rows.filter(
      (row) =>
        matchesWords(haystack(row), text) &&
        Object.entries(match).every(([key, test]) => params[key] === undefined || String(params[key]).split(",").some((value) => test(row, value)))
    );
    if (point && params.cerca) {
      const near = await nearestFirst(site, rows, point, String(params.cerca), input.department);
      ({ rows, km } = near);
      from = near.from;
    }
    total = rows.length;
    rows = rows.slice((page - 1) * limit, page * limit);
    shownParams = Object.fromEntries(Object.entries(params).filter(([key]) => link.includes(key)));
  }
  const items = rows.slice(0, limit).map((raw) => {
    const row = directory.row(input.directory === "negocios" ? { ...raw, rubro: params.rubro } : raw);
    const away = km.get(raw);
    return cleanRow(away === undefined ? row : { ...row, facts: [`a ${fmt(away, 1)} km`, ...(row.facts ?? [])] });
  });
  const url = siteUrl(route.page, shownParams);
  // A page that does not read every filter from its URL must not be offered as "the same search".
  const partial = Object.keys(params).some((key) => !(key in shownParams) && key !== path);

  // Some clients hand the model only `data`: what qualifies the list goes in both.
  const notes = [...missing];
  if (!items.length)
    notes.push(
      total > 0
        ? "Esa página ya no tiene resultados: pedí una anterior."
        : `Sin resultados con esos filtros: sacá uno, usá menos palabras en text o ampliá el precio. Filtros: ${filterHelp(directory)}.`
    );
  const department = departmentAsText(directory, input);
  if (department) notes.push(department);
  const more = refinements(counted, params);
  if (more.length && items.length) notes.push(`Para afinar (filters): ${more.join(" | ")}.`);
  if (from) notes.push(`Distancias en línea recta desde: ${from}. Si no es ese lugar, repetí con la dirección completa.`);
  // With its meaning: named alone, "minYield" was not recognised as the rent yield people ask for.
  const unused = Object.entries(directory.filters).filter(([key]) => params[key] === undefined);
  if (unused.length && total) notes.push(`Otros filtros: ${unused.map(([key, spec]) => (Array.isArray(spec) && !Object.hasOwn(FILTER_MEANING, key) ? key : describe(key, spec))).join("; ")}.`);
  // The site answers a page of 24: the ones not shown must not be skipped by asking for page 2.
  if (rows.length > items.length) notes.push(`Se muestran ${items.length} de los ${rows.length} de esta página (limit llega a 24).`);
  if (directory.note) notes.push(directory.note);
  const unsorted =
    cannotSortByPrice(directory, input) && items.length
      ? [
          items.some((item) => item.price)
            ? `Este directorio no se ordena por precio: compará los montos de todas las filas (${fmt(total)}; limit llega a 24) antes de decir cuál es el más barato.`
            : "Este directorio no se ordena por precio, y pocas filas publican uno: no digas cuál es el más barato si no los ves.",
        ]
      : [];
  const lines = [`${directory.label}: ${fmt(total)} ${total === 1 ? "resultado" : "resultados"}${page > 1 ? ` (página ${page})` : ""}.`, ...unsorted, ...items.map(rowLine), ...notes];
  lines.push(partial ? `El directorio en el sitio (sin estos filtros en el enlace): ${url}` : `Ver esta búsqueda en el sitio: ${url}`);
  return {
    text: lines.join("\n"),
    data: { directory: input.directory, label: directory.label, total, page, items, siteUrl: url, filtersInLink: !partial, notes: [...unsorted, ...notes] },
  };
}
