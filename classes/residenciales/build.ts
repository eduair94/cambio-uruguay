// De las listas unidas a las fichas que se publican.
import { createHash } from "crypto";
import { mergeLists, type Draft } from "./merge";
import type { OfficialLists } from "./sources";
import { fold } from "./text";
import type { BarrioLookup, ResidencialEntry, ResidencialStatus, ResidencialesSnapshot } from "./types";

/** Establecimientos que pidieron no aparecer (id de la ficha). La baja llega por /contacto y se anota acá. */
export const RESIDENCIAL_OPT_OUT: ReadonlySet<string> = new Set();

export const STATUS_ORDER: readonly ResidencialStatus[] = ["habilitado", "certificado-social", "estuvo-habilitado", "registro"];

const statusOf = (home: Draft): ResidencialStatus => {
  if (home.licensed) return "habilitado";
  if (home.lastLicensed) return "estuvo-habilitado";
  return home.socialCertificate ? "certificado-social" : "registro";
};

/**
 * Filas del registro que en «Nombre» traen a la persona que hizo el trámite y no el del establecimiento.
 * La planilla es de 2024 y no se actualiza, así que alcanza con los nombres de pila que aparecen.
 */
const FILED_BY = new Set(["gines", "graciela", "iris", "jorge", "shirley", "solange", "wenceslao"]);
function shownName(home: Draft): string {
  const words = fold(home.name).split(" ");
  const unnamed = words.join(" ") === "sin nombre" || (statusOf(home) === "registro" && words.length > 1 && FILED_BY.has(words[0]));
  return unnamed ? "Residencial sin nombre comercial" : home.name;
}

const idOf = (home: Draft): string =>
  createHash("sha256").update([home.department, fold(home.name), fold(home.address ?? "")].join("|")).digest("hex").slice(0, 12);

export function buildEntries(lists: OfficialLists, barrios: readonly BarrioLookup[]): ResidencialEntry[] {
  const known = new Map(barrios.map(lookup => [lookup.address, lookup.barrio]));
  return mergeLists(lists)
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
    .filter(entry => !RESIDENCIAL_OPT_OUT.has(entry.id))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.name.localeCompare(b.name, "es"));
}

type Published = Pick<ResidencialesSnapshot, "editions" | "entries">;
const socialByDepartment = (homes: ReadonlyArray<{ department: string }>): Map<string, number> => {
  const count = new Map<string, number>();
  for (const { department } of homes) count.set(department, (count.get(department) ?? 0) + 1);
  return count;
};

/**
 * Motivo para NO escribir. Una lista cortada diría de cada residencial que falta que perdió la
 * habilitación o el certificado. La misma edición no puede traer menos que lo publicado; una nueva puede,
 * pero ninguna edición real bajó un 10 %.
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
  if (licensed < wasLicensed * (current.month === editions.licensed ? 1 : 0.9)) {
    return `la lista de ${current.month} trae ${licensed} habilitados y hay ${wasLicensed} publicados`;
  }
  if (lists.socialDate < editions.social) return `la página del MIDES es del ${lists.socialDate} y la publicada, del ${editions.social}`;
  const social = socialByDepartment(lists.social);
  for (const [department, was] of socialByDepartment(entries.filter(entry => entry.socialCertificate))) {
    const now = social.get(department) ?? 0;
    // Con fecha nueva un departamento puede perder alguno; quedarse sin ninguno es una tabla que no se leyó.
    if (now < was && (lists.socialDate === editions.social || (was > 2 && now < was / 2))) {
      return `el MIDES lista ${now} certificados sociales en ${department} y hay ${was} publicados`;
    }
  }
  return null;
}
