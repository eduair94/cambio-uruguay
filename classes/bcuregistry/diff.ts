// La memoria del registro: compara lo guardado con lo que el BCU publica hoy y escribe el
// historial (altas y bajas de instituciones, aperturas, cierres y mudanzas de sucursales).
// Puro, sin red ni base.
//
// La ausencia NO es un veredicto salvo cuando la lectura fue completa:
// - una institución que falta en la lista sólo se da de baja si esa lista se leyó entera (todas
//   sus páginas y no menos del 60 % de las activas guardadas de esa categoría);
// - una sucursal que falta sólo se cierra si la ficha y TODAS sus sucursales se leyeron, y una
//   ficha que vuelve sin ninguna sucursal cuando antes tenía alguna no cierra nada (el BCU a veces
//   dibuja la ficha sin la tabla).
// La primera corrida es la línea de base: guarda todo sin escribir eventos.
import type { BranchDetail, InstitutionPage, RegistryCategory } from "./parse";

export interface BranchGeo {
  lat: number;
  lng: number;
  source: "google-geocode" | "bcu_suc";
  query: string;
  formatted: string;
  at: string;
}

export interface StoredBranch extends BranchDetail {
  status: "active" | "closed";
  firstSeenAt: string;
  lastSeenAt: string;
  closedSeenAt: string | null;
  geo: BranchGeo | null;
  /** Último intento de geocodificar sin éxito, para no reintentar todos los días. */
  geoFailedAt?: string | null;
  /** Última vez que el BCU le cambió la dirección: un pin a mano anterior a esto ya no vale. */
  movedAt?: string | null;
}

export interface StoredInstitution {
  nroinst: string;
  category: RegistryCategory;
  razonSocial: string;
  nombreFantasia: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  estado: string;
  status: "active" | "removed";
  firstSeenAt: string;
  lastSeenAt: string;
  removedAt: string | null;
  branchesCheckedAt: string | null;
  branches: StoredBranch[];
}

export interface FetchedInstitution {
  nroinst: string;
  category: RegistryCategory;
  razonSocial: string;
  /** null = la ficha no se pudo leer: se conservan los datos y sucursales guardados. */
  page: InstitutionPage | null;
  /** null = alguna sucursal no se pudo leer: no se abre ni se cierra ninguna. */
  branches: BranchDetail[] | null;
}

export type RegistryEventType =
  | "institution_added"
  | "institution_removed"
  | "institution_returned"
  | "institution_changed"
  | "branch_opened"
  | "branch_closed"
  | "branch_reopened"
  | "branch_moved";

export interface RegistryEvent {
  at: string;
  nroinst: string;
  category: RegistryCategory;
  name: string;
  type: RegistryEventType;
  branch?: { n: string; name: string; address: string; locality: string; department: string };
  field?: string;
  from?: string;
  to?: string;
}

export interface DiffInput {
  prev: StoredInstitution[];
  fetched: FetchedInstitution[];
  /** Si la lista de cada categoría se leyó completa (ver `isListComplete`). */
  listsComplete: Partial<Record<RegistryCategory, boolean>>;
  now: string;
}

export interface DiffResult {
  institutions: StoredInstitution[];
  events: RegistryEvent[];
  baseline: boolean;
}

const norm = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Una lista vale para dar bajas si trajo todas sus páginas y al menos el 60 % de lo activo guardado. */
export function isListComplete(rows: number, allPagesRead: boolean, storedActive: number): boolean {
  if (!allPagesRead || rows === 0) return false;
  return storedActive === 0 || rows >= Math.ceil(storedActive * 0.6);
}

const nameOf = (i: Pick<StoredInstitution, "nombreFantasia" | "razonSocial">): string => i.nombreFantasia || i.razonSocial;

const branchRef = (b: BranchDetail) => ({ n: b.n, name: b.name, address: b.address, locality: b.locality, department: b.department });

const TRACKED_FIELDS = ["nombreFantasia", "website", "address", "phone"] as const;

export function diffRegistry({ prev, fetched, listsComplete, now }: DiffInput): DiffResult {
  const baseline = prev.length === 0;
  const events: RegistryEvent[] = [];
  const prevById = new Map(prev.map((i) => [i.nroinst, i]));
  const out: StoredInstitution[] = [];
  const seen = new Set<string>();

  for (const f of fetched) {
    if (seen.has(f.nroinst)) continue;
    seen.add(f.nroinst);
    const old = prevById.get(f.nroinst);
    const page = f.page;
    const base: StoredInstitution = old
      ? { ...old, branches: old.branches.map((b) => ({ ...b })) }
      : {
          nroinst: f.nroinst,
          category: f.category,
          razonSocial: f.razonSocial,
          nombreFantasia: "",
          address: "",
          phone: "",
          website: "",
          email: "",
          estado: "",
          status: "active",
          firstSeenAt: now,
          lastSeenAt: now,
          removedAt: null,
          branchesCheckedAt: null,
          branches: [],
        };
    const emit = (e: Omit<RegistryEvent, "at" | "nroinst" | "category" | "name">) => {
      if (!baseline) events.push({ at: now, nroinst: f.nroinst, category: f.category, name: nameOf(base), ...e });
    };

    if (!old) emit({ type: "institution_added" });
    else if (old.status === "removed") emit({ type: "institution_returned" });

    if (old && old.category !== f.category) emit({ type: "institution_changed", field: "category", from: old.category, to: f.category });
    base.category = f.category;
    base.razonSocial = f.razonSocial || page?.razonSocial || base.razonSocial;
    base.status = "active";
    base.removedAt = null;
    base.lastSeenAt = now;

    if (page) {
      for (const field of TRACKED_FIELDS) {
        const next = page[field];
        if (!next) continue; // un campo vacío en la ficha no borra lo que se sabía
        if (old && old[field] && norm(old[field]) !== norm(next)) emit({ type: "institution_changed", field, from: old[field], to: next });
        base[field] = next;
      }
      if (page.email) base.email = page.email;
      if (page.estado) base.estado = page.estado;
    }

    if (f.branches && !(f.branches.length === 0 && base.branches.some((b) => b.status === "active"))) {
      const isNew = !old;
      const oldByN = new Map(base.branches.map((b) => [b.n, b]));
      const nextBranches: StoredBranch[] = [];
      for (const detail of f.branches) {
        const was = oldByN.get(detail.n);
        oldByN.delete(detail.n);
        if (!was) {
          if (!isNew) emit({ type: "branch_opened", branch: branchRef(detail) });
          nextBranches.push({ ...detail, status: "active", firstSeenAt: now, lastSeenAt: now, closedSeenAt: null, geo: null, geoFailedAt: null });
          continue;
        }
        const moved = !!was.address && !!detail.address && norm(was.address) !== norm(detail.address);
        if (was.status === "closed") emit({ type: "branch_reopened", branch: branchRef(detail) });
        if (moved) emit({ type: "branch_moved", branch: branchRef(detail), from: was.address, to: detail.address });
        nextBranches.push({
          ...was,
          ...detail,
          status: "active",
          lastSeenAt: now,
          closedSeenAt: null,
          // Una mudanza invalida el punto del mapa: se vuelve a geocodificar.
          geo: moved ? null : was.geo,
          geoFailedAt: moved ? null : was.geoFailedAt ?? null,
          ...(moved ? { movedAt: now } : {}),
        });
      }
      for (const gone of oldByN.values()) {
        if (gone.status === "active") {
          emit({ type: "branch_closed", branch: branchRef(gone) });
          nextBranches.push({ ...gone, status: "closed", closedSeenAt: now });
        } else nextBranches.push(gone);
      }
      base.branches = nextBranches;
      base.branchesCheckedAt = now;
    }
    out.push(base);
  }

  for (const old of prev) {
    if (seen.has(old.nroinst)) continue;
    if (old.status === "active" && listsComplete[old.category]) {
      if (!baseline) events.push({ at: now, nroinst: old.nroinst, category: old.category, name: nameOf(old), type: "institution_removed" });
      out.push({ ...old, status: "removed", removedAt: now });
    } else out.push(old);
  }
  return { institutions: out, events, baseline };
}
