// La respuesta de `GET /bcu-registry`: el registro del BCU unido a lo que el sitio sabe de cada
// agente (si ya publica su cotización acá y la investigación curada de `research.json`).
import type { RegistryEvent, StoredBranch } from "./diff";
import { institutionUrl } from "./fetch";
import { normalizeWebsite } from "./parse";
import type { RegistryResearch } from "./research";
import type { RegistryMeta, StoredInstitutionDoc } from "./store";

/** Clave de Redis de `GET /bcu-registry`. El job la borra al guardar, para que la API no sirva media hora la lectura anterior. */
export const REGISTRY_CACHE_KEY = "bcu-registry:v1";

export interface RegistryBranchOut {
  n: string;
  name: string;
  address: string;
  locality: string;
  department: string;
  phone: string;
  hours: string;
  notes: string;
  status: "active" | "closed";
  firstSeenAt: string;
  closedSeenAt: string | null;
  lat: number | null;
  lng: number | null;
}

export interface RegistryInstitutionOut {
  nroinst: string;
  category: "casa" | "esf";
  name: string;
  razonSocial: string;
  nombreFantasia: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  status: "active" | "removed";
  firstSeenAt: string;
  removedAt: string | null;
  bcuUrl: string;
  /** Origen del sitio que la sigue (aunque su scraper esté apagado), o null. */
  origin: string | null;
  /** true si el sitio publica hoy su cotización (el origen está entre los scrapers activos). */
  hasRates: boolean;
  research: RegistryResearch | null;
  branches: RegistryBranchOut[];
}

export interface RegistryResponse {
  updatedAt: string | null;
  baselineAt: string | null;
  counts: { active: number; tracked: number; withRates: number; untracked: number; removed: number; branchesActive: number };
  institutions: RegistryInstitutionOut[];
  events: RegistryEvent[];
}

// El punto del registro manda; si no hay, el verificado a mano en research.json (`pins`).
const branchOut = (b: StoredBranch, pins: RegistryResearch["pins"]): RegistryBranchOut => ({
  n: b.n,
  name: b.name,
  address: b.address,
  locality: b.locality,
  department: b.department,
  phone: b.phone,
  hours: b.hours,
  notes: b.notes,
  status: b.status,
  firstSeenAt: b.firstSeenAt,
  closedSeenAt: b.closedSeenAt,
  lat: b.geo ? b.geo.lat : (pins?.[b.n]?.lat ?? null),
  lng: b.geo ? b.geo.lng : (pins?.[b.n]?.lng ?? null),
});

export function buildRegistryResponse(
  docs: StoredInstitutionDoc[],
  events: RegistryEvent[],
  meta: RegistryMeta | null,
  research: Record<string, RegistryResearch>,
  activeOrigins: ReadonlySet<string>
): RegistryResponse {
  const institutions = docs
    .map((d): RegistryInstitutionOut => {
      const r = research[d.nroinst] ?? null;
      const origin = d.origin || r?.origin || null;
      return {
        nroinst: d.nroinst,
        category: d.category,
        name: r?.brand || d.nombreFantasia || d.razonSocial,
        razonSocial: d.razonSocial,
        nombreFantasia: d.nombreFantasia,
        address: d.address,
        phone: d.phone,
        website: r?.website || normalizeWebsite(d.website),
        email: d.email,
        status: d.status,
        firstSeenAt: d.firstSeenAt,
        removedAt: d.removedAt,
        bcuUrl: institutionUrl(d.nroinst),
        origin,
        hasRates: !!origin && activeOrigins.has(origin),
        research: r,
        branches: (d.branches ?? []).map((b) => branchOut(b, r?.pins)).sort((a, b) => Number(a.n) - Number(b.n)),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const active = institutions.filter((i) => i.status === "active");
  return {
    updatedAt: meta?.updatedAt ?? null,
    baselineAt: meta?.baselineAt ?? null,
    counts: {
      active: active.length,
      tracked: active.filter((i) => i.origin).length,
      withRates: active.filter((i) => i.hasRates).length,
      untracked: active.filter((i) => !i.origin).length,
      removed: institutions.length - active.length,
      branchesActive: active.reduce((n, i) => n + i.branches.filter((b) => b.status === "active").length, 0),
    },
    institutions,
    events,
  };
}
