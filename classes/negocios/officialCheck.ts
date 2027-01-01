// Los services oficiales que carga a mano /services-oficiales-de-autos-uruguay: cada semana se mira si la marca
// sigue publicando la dirección de cada uno en su sitio.
//
// El registro vive en el app (app/server/data/servicesOficiales.json) y acá llega por `GET /api/services-oficiales/fuentes`:
// el backend no importa nada del app. Esta revisión no corrige ninguno: la página deja de mostrar el que faltó dos
// veces seguidas. De paso dice qué fichas de Google Maps tiene que traer el rubro de talleres aunque su nombre no diga
// que son un taller («Fidocar S.A.»).
import axios from "axios";
import { siteBaseUrl } from "../creatorreport/catalog";
import { publicUrl } from "../incubadoras/http";
import { fold } from "../residenciales/text";
import type { SiteFetch } from "../residenciales/website";
import { daysBetween } from "./build";
import { NEGOCIOS_UA } from "./site";
import { sourcePages, type SourcePages } from "./sourcePages";
import type { Store } from "./store";

/** El rubro donde entran. */
export const OFFICIAL_RUBRO = "talleres-mecanicos";
const EVERY_DAYS = 7;

interface OfficialPoint {
  id: string;
  brand: string;
  /** La página, o el archivo de datos que la arma, donde la marca lo nombra. */
  url: string;
  /** La dirección tal como la escribe esa página. */
  written: string;
}
export interface OfficialSources {
  /** Fichas de Google Maps. */
  places: string[];
  /** Los que se pueden volver a buscar sin un navegador. */
  points: OfficialPoint[];
  /** La lectura a mano más vieja entre las marcas que nadie vuelve a leer solo. */
  byHandAt: string | null;
}
export interface OfficialPointCheck {
  id: string;
  askedAt: string;
  /** El último día en que la marca lo nombraba. */
  okAt: string | null;
  /** Revisiones seguidas en que la página contestó sin nombrarlo. Sólo cuentan si alguna vez se lo leyó. */
  misses: number;
}
export interface OfficialCheckDoc {
  checkedAt: string;
  places: string[];
  points: OfficialPointCheck[];
  /** La vigila `currency-data-freshness`: esas marcas las relee una persona. */
  byHandAt: string | null;
}

const isText = (value: unknown): value is string => typeof value === "string" && !!value;
/** Una respuesta sin services es una ruta rota, no un registro vacío. */
export function parseOfficialSources(raw: unknown): OfficialSources {
  const data = (raw ?? {}) as Partial<Record<keyof OfficialSources, unknown>>;
  const rows = (name: "places" | "points"): any[] => (Array.isArray(data[name]) ? (data[name] as any[]) : []);
  const places = rows("places").filter(isText);
  const points = rows("points").filter(one => isText(one?.id) && isText(one.brand) && isText(one.written) && publicUrl(one.url));
  if (!places.length || !points.length) throw new Error("services oficiales: la respuesta no trae ninguno");
  return { places, points, byHandAt: isText(data.byHandAt) ? data.byHandAt : null };
}
export const fetchOfficialSources = async (): Promise<OfficialSources> =>
  parseOfficialSources((await axios.get(`${siteBaseUrl()}/api/services-oficiales/fuentes`, { timeout: 20_000, headers: { "User-Agent": NEGOCIOS_UA } })).data);

const ENTITIES: Record<string, string> = { aacute: "a", eacute: "e", iacute: "i", oacute: "o", uacute: "u", ntilde: "n", amp: "&", nbsp: " ", deg: " ", ordm: " " };
/** El archivo entero en una línea comparable: una dirección puede venir en un JSON, en un atributo o partida en etiquetas. */
const flat = (body: string): string =>
  ` ${fold(
    body
      .replace(/\\u([0-9a-f]{4})/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
      .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
      .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole)
      .replace(/\\[nrt]|<[^>]*>/g, " ")
  )} `;

/** ¿La página nombra esa dirección? */
export const namesAddress = (body: string, written: string): boolean => flat(body).includes(` ${fold(written)} `);

export interface OfficialCheckOptions {
  store: Pick<Store, "officialCheck" | "saveOfficialCheck">;
  sources: OfficialSources;
  day: string;
  now: Date;
  fetchPage?: SiteFetch["page"];
  wait?: number;
  /** Hora límite para pedir otra página: la marca que no se leyó entera sigue pendiente para mañana. */
  until?: number;
}

/** El cuerpo de cada página una vez; null si no prueba nada: no contestó, o es un desafío. */
function eachOnce(pages: SourcePages): (url: string) => Promise<string | null> {
  const known = new Map<string, Promise<string | null>>();
  return url => {
    if (!known.has(url)) known.set(url, pages.ask(url));
    return known.get(url)!;
  };
}

export async function checkOfficialServices({ store, sources, day, now, fetchPage, wait, until = Infinity }: OfficialCheckOptions): Promise<string> {
  const last = new Map((await store.officialCheck())?.points.map(point => [point.id, point]));
  const bodyOf = eachOnce(sourcePages(fetchPage, wait));
  const isDue = ({ id }: OfficialPoint): boolean => !last.has(id) || daysBetween(last.get(id)!.askedAt, day) >= EVERY_DAYS;
  // Por marca y no por página: una lista de a cuatro por página corre a todos cuando entra uno nuevo.
  const found = new Map<string, boolean | null>();
  brands: for (const brand of new Set(sources.points.filter(isDue).map(point => point.brand))) {
    const own = sources.points.filter(point => point.brand === brand);
    const bodies: (string | null)[] = [];
    for (const url of new Set(own.map(point => point.url))) {
      if (Date.now() >= until) break brands;
      bodies.push(await bodyOf(url));
    }
    const pages = bodies.flatMap(body => (body ? [flat(body)] : []));
    const named = new Map(own.map(point => [point.id, pages.some(page => page.includes(` ${fold(point.written)} `))]));
    // Faltar en una página que no contestó, o en un sitio que ya no nombra a ninguno porque cambió de forma, no prueba nada.
    const proves = bodies.every(body => body !== null) && [...named.values()].some(Boolean);
    for (const [id, is] of named) found.set(id, is || (proves ? false : null));
  }
  const points = sources.points.flatMap((point): OfficialPointCheck[] => {
    const before = last.get(point.id);
    if (!isDue(point) || !found.has(point.id)) return before ? [before] : [];
    const { okAt = null, misses = 0 } = before ?? {};
    const named = found.get(point.id);
    if (named) return [{ id: point.id, askedAt: day, okAt: day, misses: 0 }];
    return [{ id: point.id, askedAt: day, okAt, misses: named === null || !okAt ? misses : misses + 1 }];
  });
  await store.saveOfficialCheck({ checkedAt: now.toISOString(), places: sources.places, points, byHandAt: sources.byHandAt });
  const asked = points.filter(point => point.askedAt === day);
  return `services oficiales: ${asked.length} revisados, ${asked.filter(point => point.okAt === day).length} siguen, ${points.filter(point => point.misses).length} ya no están en la página de su marca`;
}
