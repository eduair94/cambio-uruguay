// De las listas unidas a las fichas que se publican.
import { createHash } from "crypto";
import { draftOf, listedOf, matchHomes, mergeLists, type Draft, type Listed } from "./merge";
import type { OfficialLists } from "./sources";
import { fold } from "./text";
import type { BarrioLookup, ResidencialEntry, ResidencialStatus, ResidencialesSnapshot } from "./types";

/**
 * Establecimientos que pidieron no aparecer; la baja llega por /contacto. Los datos de su ficha publicada: el
 * nombre y la dirección los dejan afuera cuando una lista nueva los escribe distinto, y el `id` a los que se
 * publican con otro nombre que el de la lista («Residencial sin nombre comercial»).
 */
export const RESIDENCIAL_OPT_OUT: ReadonlyArray<Listed & { id: string }> = [];

export const STATUS_ORDER: readonly ResidencialStatus[] = ["habilitado", "certificado-social", "estuvo-habilitado", "registro"];

const statusOf = (home: Draft): ResidencialStatus => {
  if (home.licensed) return "habilitado";
  if (home.lastLicensed) return "estuvo-habilitado";
  return home.socialCertificate ? "certificado-social" : "registro";
};

/**
 * Filas del registro que en «Nombre» traen a la persona que hizo el trámite, a veces con el del establecimiento entre paréntesis.
 * La planilla es de 2024 y no se actualiza, así que alcanza con los nombres de pila que aparecen.
 */
const UNNAMED = "Residencial sin nombre comercial";
const FILED_BY = new Set(["gines", "graciela", "iris", "jorge", "shirley", "solange", "wenceslao"]);
function shownName(home: Draft): string {
  const words = fold(home.name).split(" ");
  const trade = /\((.+)\)/.exec(home.name)?.[1];
  const unnamed = words.join(" ") === "sin nombre" || (statusOf(home) === "registro" && words.length > 1 && FILED_BY.has(words[0]));
  return unnamed ? (trade ?? UNNAMED) : home.name;
}

const idOf = (home: Draft): string =>
  createHash("sha256").update([home.department, fold(home.name), fold(home.address ?? "")].join("|")).digest("hex").slice(0, 12);

export function buildEntries(lists: OfficialLists, barrios: readonly BarrioLookup[], optOut = RESIDENCIAL_OPT_OUT): ResidencialEntry[] {
  // De la que se publica sin nombre alcanza con la puerta: otra lista la puede traer con el suyo.
  const left = optOut.map(home => ({ id: home.id, draft: draftOf(listedOf(home)), enough: home.name === UNNAMED ? ["same", "same-place"] : ["same"] }));
  const known = new Map(barrios.map(lookup => [lookup.address, lookup.barrio]));
  return mergeLists(lists)
    .filter(home => !left.some(gone => gone.id === idOf(home) || gone.enough.includes(matchHomes(gone.draft, home) ?? "")))
    .map(home => ({
      id: idOf(home),
      name: shownName(home),
      status: statusOf(home),
      department: home.department,
      locality: home.locality,
      area: home.department === "Montevideo" ? (known.get(home.address ?? "") ?? null) : home.area,
      address: home.address,
      phones: home.phones,
      places: home.licensed ? home.places : null,
      registeredIn: home.registeredIn,
      socialCertificate: home.socialCertificate,
      lastLicensed: home.lastLicensed,
    }))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.name.localeCompare(b.name, "es"));
}

/**
 * El `id` sale del nombre y la dirección, y una edición nueva los escribe distinto: «Cristal» pasa a
 * «Residencial Cristal». Si la casa es la misma con la regla que une las listas, conserva el que tenía, y con
 * él la dirección de su página, lo averiguado y, hasta que se ubique la dirección nueva, su barrio. Si hay dos
 * que podrían ser, ninguna lo hereda.
 */
export function keepIds(entries: readonly ResidencialEntry[], published: readonly ResidencialEntry[]): ResidencialEntry[] {
  const before = new Set(published.map(entry => entry.id));
  const now = new Set(entries.map(entry => entry.id));
  const draft = (entry: ResidencialEntry): Draft => draftOf(listedOf(entry));
  const gone = published.filter(entry => !now.has(entry.id)).map(entry => ({ id: entry.id, draft: draft(entry) }));
  const fresh = entries.filter(entry => !before.has(entry.id)).map(entry => {
    const own = draft(entry);
    return { id: entry.id, was: gone.filter(old => matchHomes(old.draft, own) === "same").map(old => old.id) };
  });
  const heirs = new Map(fresh.filter(({ was }) => was.length === 1 && fresh.filter(other => other.was.includes(was[0])).length === 1).map(({ id, was }) => [id, was[0]]));
  const areas = new Map(published.map(entry => [entry.id, entry.area]));
  return entries.map(entry => {
    const id = heirs.get(entry.id) ?? entry.id;
    return { ...entry, id, area: entry.area ?? areas.get(id) ?? null };
  });
}

type Published = Pick<ResidencialesSnapshot, "editions" | "entries">;
const socialByDepartment = (homes: ReadonlyArray<{ department: string }>): Map<string, number> => {
  const count = new Map<string, number>();
  for (const { department } of homes) count.set(department, (count.get(department) ?? 0) + 1);
  return count;
};

/**
 * Motivo para NO escribir. Una lista cortada diría de cada residencial que falta que perdió la
 * habilitación o el certificado. Las bajas chicas pasan: el MSP puede corregir una edición y el MIDES
 * cambia sus tablas sin cambiar la fecha, y un control que no las deja traba el directorio entero.
 */
export function listsAreThin(lists: OfficialLists, published: Published | null): string | null {
  const [current, before] = lists.licensed;
  const licensed = current.homes.length;
  if (licensed < 100) return `la lista de habilitados trae ${licensed} establecimientos`;
  if (before && licensed < before.homes.length * 0.9) return `la lista de ${current.month} trae ${licensed} habilitados y la de ${before.month}, ${before.homes.length}`;
  if (lists.social.length < 150) return `el MIDES lista ${lists.social.length} certificados sociales`;
  if (lists.registry.length < 800) return `la planilla del registro trae ${lists.registry.length} filas`;
  if (!published) return null;

  const { editions, entries } = published;
  if (current.month < editions.licensed) return `el MSP enlaza la lista de ${current.month} y la publicada es la de ${editions.licensed}`;
  const wasLicensed = entries.filter(entry => entry.status === "habilitado").length;
  if (licensed < (current.month === editions.licensed ? wasLicensed - 2 : wasLicensed * 0.9)) {
    return `la lista de ${current.month} trae ${licensed} habilitados y hay ${wasLicensed} publicados`;
  }
  if (lists.socialDate < editions.social) return `la página del MIDES es del ${lists.socialDate} y la publicada, del ${editions.social}`;
  const wasSocial = entries.filter(entry => entry.socialCertificate);
  if (lists.social.length < wasSocial.length * 0.8) return `el MIDES lista ${lists.social.length} certificados sociales y hay ${wasSocial.length} publicados`;
  // Cada departamento es una página aparte: la que se queda sin ninguno es una tabla que no se leyó.
  const social = socialByDepartment(lists.social);
  const emptied = [...socialByDepartment(wasSocial)].filter(([department]) => !social.has(department));
  return emptied.length > 1 || emptied.some(([, was]) => was > 2)
    ? `el MIDES no lista ningún certificado social en ${emptied.map(([department, was]) => `${department} (hay ${was})`).join(", ")}`
    : null;
}
