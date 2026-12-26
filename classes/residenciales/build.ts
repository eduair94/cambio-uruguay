// De las listas unidas a las fichas que se publican.
import { createHash } from "crypto";
import { mergeLists, type Draft } from "./merge";
import type { OfficialLists } from "./sources";
import { fold } from "./text";
import type { BarrioLookup, ResidencialEntry, ResidencialStatus } from "./types";

/** Establecimientos que pidieron no aparecer (id de la ficha). La baja llega por /contacto y se anota acá. */
export const RESIDENCIAL_OPT_OUT: ReadonlySet<string> = new Set();

export const STATUS_ORDER: readonly ResidencialStatus[] = ["habilitado", "certificado-social", "estuvo-habilitado", "registro"];

const statusOf = (home: Draft): ResidencialStatus => {
  if (home.licensed) return "habilitado";
  if (home.lastLicensed) return "estuvo-habilitado";
  return home.socialCertificate ? "certificado-social" : "registro";
};

const idOf = (home: Draft): string =>
  createHash("sha256").update([home.department, fold(home.name), fold(home.address ?? "")].join("|")).digest("hex").slice(0, 12);

export function buildEntries(lists: OfficialLists, barrios: readonly BarrioLookup[]): ResidencialEntry[] {
  const known = new Map(barrios.map(lookup => [lookup.address, lookup.barrio]));
  return mergeLists(lists)
    .map(home => ({
      id: idOf(home),
      name: home.name,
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

/**
 * Motivo para NO escribir. Una lista cortada diría de cada residencial que falta que perdió la
 * habilitación: por eso la vigente se compara con la edición anterior del propio comunicado, además de
 * con lo publicado, y ninguna edición real bajó un 15 %.
 */
export function listsAreThin(lists: OfficialLists, published: readonly ResidencialEntry[]): string | null {
  const [current, before] = lists.licensed;
  if (current.homes.length < 100) return `la lista de habilitados trae ${current.homes.length} establecimientos`;
  if (before && current.homes.length < before.homes.length * 0.85) {
    return `la lista de ${current.month} trae ${current.homes.length} habilitados y la de ${before.month}, ${before.homes.length}`;
  }
  const social = published.filter(entry => entry.socialCertificate).length;
  if (lists.social.length < Math.max(150, social * 0.7)) return `el MIDES lista ${lists.social.length} certificados sociales contra ${social} publicados`;
  if (lists.registry.length < 600) return `la planilla del registro trae ${lists.registry.length} filas`;
  return null;
}
