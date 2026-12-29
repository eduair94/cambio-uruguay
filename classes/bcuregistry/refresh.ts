// Una corrida del registro del BCU (pm2 `currency-bcu-registry`):
//  1. lee las dos listas de agentes que pueden cambiar moneda (casas de cambio y empresas de
//     servicios financieros), cada ficha y cada sucursal;
//  2. compara con lo guardado y escribe el historial (`diff.ts`);
//  3. geocodifica las sucursales nuevas o mudadas (reusa el punto de `bcu_suc` si ya lo tenía);
//  4. mantiene `bcu_suc` —lo que dibuja /mapa— para las casas que el sitio ya sigue, con la misma
//     reconciliación de `npm run get_locations`, que hasta hoy sólo corría a mano;
//  5. y para las instituciones seguidas que no están en esas dos listas (los bancos), corre la
//     lectura de siempre (`getLocations`).
import type { Cambio } from "../cambio";
import { branchAddressChanged, type BranchPoint } from "../location_sync";
import { locationOrigins, origins } from "../origins";
import { diffRegistry, isListComplete, type FetchedInstitution, type StoredBranch } from "./diff";
import { bcuRegistryClient, fetchBranches, fetchInstitution, fetchRegistryList, institutionUrl, REGISTRY_LISTS, sleep } from "./fetch";
import { askGeocoder } from "../rentals/facebookGeocode";
import { geocodeBranch } from "./geocode";
import { branchPin, closedResearchOrigins, loadResearch } from "./research";
import type { BranchDetail, RegistryCategory } from "./parse";
import { appendEvents, loadInstitutions, loadRegistryMeta, saveInstitutions, saveRegistryMeta, type RegistryMeta, type StoredInstitutionDoc } from "./store";

const GEO_RETRY_DAYS = 30;
/** Pedidos seguidos sin respuesta con los que se deja de preguntar en esta corrida. */
const GEO_OUTAGE = 5;

export interface RefreshOptions {
  dryRun?: boolean;
  /** Sincronizar `bcu_suc` de las casas seguidas (por defecto sí). */
  syncTracked?: boolean;
  log?: (line: string) => void;
}

/** nroinst → orígenes del sitio, los activos primero. Lee el campo `bcu` de cada scraper. */
export function originsByInstitution(): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const all = { ...locationOrigins } as Record<string, new (key: string) => Cambio>;
  const keys = Object.keys(all).sort((a, b) => Number(b in origins) - Number(a in origins));
  for (const key of keys) {
    let bcu = "";
    try {
      bcu = String((new all[key](key) as any).bcu || "");
    } catch {
      continue;
    }
    const nroinst = /nroinst=(\d+)/i.exec(bcu)?.[1];
    if (!nroinst) continue;
    map.set(nroinst, [...(map.get(nroinst) ?? []), key]);
  }
  return map;
}

/** El objeto `sucursal` crudo del BCU que espera `Cambio.applyBcuBranches`. */
export function rawSucursal(nroinst: string, b: BranchDetail): Record<string, unknown> {
  return {
    NroInsitucion: Number(nroinst),
    NroSucursal: Number(b.n),
    Nombre: b.name,
    Localidad: b.locality,
    Direccion: b.address,
    Telefono: b.phone,
    CorreoElectronico: b.email,
    Horarios: b.hours,
    Observaciones: b.notes,
    Departamento: b.department,
    Pais: "URUGUAY",
  };
}

export async function refreshRegistry(opts: RefreshOptions = {}): Promise<RegistryMeta> {
  const log = opts.log ?? ((line: string) => console.log(`[bcu-registry] ${line}`));
  const now = new Date().toISOString();
  const prev = await loadInstitutions();
  const http = bcuRegistryClient();
  const fetched: FetchedInstitution[] = [];
  const lists: RegistryMeta["lists"] = {};
  const listsComplete: Partial<Record<RegistryCategory, boolean>> = {};
  const fichasFailed: string[] = [];

  for (const category of Object.keys(REGISTRY_LISTS) as RegistryCategory[]) {
    try {
      const list = await fetchRegistryList(REGISTRY_LISTS[category], http);
      const storedActive = prev.filter((i) => i.category === category && i.status === "active").length;
      const complete = isListComplete(list.rows.length, list.allPagesRead, storedActive);
      lists[category] = { rows: list.rows.length, complete };
      listsComplete[category] = complete;
      log(`${category}: ${list.rows.length} instituciones (${complete ? "completa" : "INCOMPLETA"})`);
      for (const row of list.rows) {
        let page = null;
        let branches: BranchDetail[] | null = null;
        try {
          page = await fetchInstitution(row.nroinst, http);
          branches = await fetchBranches(row.nroinst, page.branchNumbers, 150, http);
          if (!branches) fichasFailed.push(`${row.nroinst}:sucursales`);
        } catch (e) {
          fichasFailed.push(row.nroinst);
          log(`ficha ${row.nroinst} falló: ${(e as Error).message}`);
        }
        fetched.push({ nroinst: row.nroinst, category, razonSocial: row.razonSocial, page, branches });
        await sleep(250);
      }
    } catch (e) {
      lists[category] = { rows: 0, complete: false, error: (e as Error).message };
      log(`lista ${category} falló: ${(e as Error).message}`);
    }
  }
  if (fetched.length === 0) throw new Error("el BCU no devolvió ninguna lista: no se escribe nada");

  const { institutions, events, baseline } = diffRegistry({ prev, fetched, listsComplete, now });
  const byInst = originsByInstitution();
  const docs: StoredInstitutionDoc[] = institutions.map((i) => {
    const list = byInst.get(i.nroinst) ?? [];
    return { ...i, origin: list[0] ?? null, origins: list };
  });

  // Puntos del mapa: el pin a mano, si no el que `bcu_suc` ya tenía (salvo que sea de la dirección
  // anterior: `bcu_suc` se escribe recién más abajo), y después Google.
  const research = loadResearch();
  const { cambio_info } = await import("../cambioInfo");
  const sucs: any[] = await cambio_info.getAllMarkets();
  const sucById = new Map(sucs.map((s) => [String(s.id), s]));
  let geocoded = 0;
  let silent = 0;
  const retryBefore = Date.now() - GEO_RETRY_DAYS * 86400e3;
  for (const inst of docs) {
    for (const b of inst.branches as StoredBranch[]) {
      if (b.status !== "active" || b.geo || branchPin(b, research[inst.nroinst]?.pins)) continue;
      const suc = sucById.get(`${inst.nroinst}-${b.n}`);
      const lat = Number(suc?.latitude);
      const lng = Number(suc?.longitude);
      if (lat && lng && Number.isFinite(lat) && Number.isFinite(lng) && !branchAddressChanged(suc?.Direccion, b.address)) {
        b.geo = { lat, lng, source: "bcu_suc", query: "", formatted: String(suc?.Direccion || ""), at: now };
        continue;
      }
      if (b.geoFailedAt && Date.parse(b.geoFailedAt) > retryBefore) continue;
      if (silent >= GEO_OUTAGE) continue;
      // Sin respuesta no es «no se encontró»: se vuelve a preguntar mañana.
      const answer = await geocodeBranch(b.address, b.locality, b.department, askGeocoder).catch(() => null);
      silent = answer ? 0 : silent + 1;
      if (!answer) continue;
      const { point, query } = answer;
      if (point) {
        b.geo = { lat: point.latitude, lng: point.longitude, source: "google-geocode", query, formatted: point.address, at: now };
        b.geoFailedAt = null;
        geocoded++;
      } else b.geoFailedAt = now;
    }
  }

  const trackedSynced: RegistryMeta["trackedSynced"] = [];
  if (!opts.dryRun) {
    await saveInstitutions(docs);
    await appendEvents(events);
  }

  if (opts.syncTracked !== false && !opts.dryRun) {
    const all = locationOrigins as Record<string, new (key: string) => Cambio>;
    const fetchedById = new Map(fetched.map((f) => [f.nroinst, f]));
    const docById = new Map(docs.map((d) => [d.nroinst, d]));
    for (const [nroinst, keys] of byInst) {
      for (const origin of keys) {
        const exchange = new all[origin](origin);
        try {
          const f = fetchedById.get(nroinst);
          if (f) {
            // Ya leída en esta corrida: se escribe sin volver a pedir nada al BCU.
            if (!f.branches || f.branches.length === 0) continue;
            const stored = docById.get(nroinst);
            const storedByN = new Map((stored?.branches ?? []).map((b) => [b.n, b]));
            const pins = research[nroinst]?.pins;
            await exchange.applyBcuBranches(
              nroinst,
              f.branches.map((b) => {
                const geo = storedByN.get(b.n)?.geo;
                const pin = branchPin(storedByN.get(b.n) ?? b, pins);
                const point: BranchPoint | null = pin
                  ? { latitude: pin.lat, longitude: pin.lng, source: "research", checkedAt: pin.checkedAt }
                  : geo?.source === "google-geocode"
                    ? { latitude: geo.lat, longitude: geo.lng, source: "google-geocode" }
                    : null;
                return { n: b.n, sucursal: rawSucursal(nroinst, b), point };
              }),
              institutionUrl(nroinst)
            );
          } else if (!docById.has(nroinst)) {
            // Fuera de las dos listas (los bancos): la lectura de siempre.
            await exchange.getLocations();
          } else continue; // dada de baja en el BCU: no se toca lo que dibuja el mapa
          const after = await cambio_info.getMarkets({ origin });
          trackedSynced.push({ origin, active: after.filter((s: any) => s.status !== 0).length, closed: after.filter((s: any) => s.status === 0).length });
        } catch (e) {
          trackedSynced.push({ origin, active: 0, closed: 0, error: (e as Error).message });
        }
      }
    }
  }

  // Negocios que la investigación dio por cerrados (sin scraper activo): fuera del mapa.
  if (opts.syncTracked !== false && !opts.dryRun) {
    const { cambio_info } = await import("../cambioInfo");
    for (const { nroinst, origin } of closedResearchOrigins(research, new Set(Object.keys(origins)))) {
      try {
        const closed = await cambio_info.retireOriginBranches(origin, "research", institutionUrl(nroinst));
        if (closed > 0) log(`${origin}: ${closed} sucursal(es) fuera del mapa (negocio cerrado según research.json)`);
        trackedSynced.push({ origin, active: 0, closed });
      } catch (e) {
        trackedSynced.push({ origin, active: 0, closed: 0, error: (e as Error).message });
      }
    }
  }

  const previousMeta = await loadRegistryMeta();
  const meta: RegistryMeta = {
    updatedAt: now,
    baselineAt: baseline ? now : previousMeta?.baselineAt ?? null,
    lists,
    fichasFailed,
    eventsWritten: events.length,
    geocoded,
    trackedSynced,
  };
  if (!opts.dryRun) await saveRegistryMeta(meta);
  log(`${docs.length} instituciones, ${events.length} eventos, ${geocoded} geocodificadas, ${fichasFailed.length} fichas con falla`);
  for (const e of events) log(`evento ${e.type} ${e.nroinst} ${e.name}${e.branch ? ` · ${e.branch.name} (${e.branch.address})` : ""}`);
  return meta;
}
