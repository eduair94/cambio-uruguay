export interface StoredLocation {
  id?: string;
  status?: number;
  closedSource?: string;
  closedAt?: unknown;
}

export interface LocationReconciliation {
  currentStatusById: Map<string, number>;
  idsToClose: string[];
}

/**
 * Preserve manually closed locations, while allowing a source-managed closure
 * to reopen if the same official source lists it again. `reopen` lists the ids a person verified
 * open after that manual closure (see `reopenedByPin`).
 */
export function reconcileLocationIds(
  existing: StoredLocation[],
  currentIds: Iterable<string>,
  source: string,
  managesId: (id: string) => boolean,
  reopen: ReadonlySet<string> = new Set()
): LocationReconciliation {
  const current = new Set(currentIds);
  const existingById = new Map(
    existing
      .filter((location) => typeof location.id === "string")
      .map((location) => [location.id as string, location])
  );
  const currentStatusById = new Map<string, number>();

  for (const id of current) {
    const stored = existingById.get(id);
    const manuallyClosed =
      stored?.status === 0 && stored.closedSource !== source && !reopen.has(id);
    currentStatusById.set(id, manuallyClosed ? 0 : 1);
  }

  const idsToClose = existing
    .filter(
      (location) =>
        typeof location.id === "string" &&
        managesId(location.id) &&
        location.status !== 0 &&
        !current.has(location.id)
    )
    .map((location) => location.id as string);

  return { currentStatusById, idsToClose };
}

const sameText = (value: unknown): string =>
  locationSlug(String(value ?? ""));

/** El BCU cambió la dirección de una sucursal ya guardada: su punto del mapa es el del local viejo. */
export function branchAddressChanged(storedAddress: unknown, currentAddress: unknown): boolean {
  const before = sameText(storedAddress);
  const now = sameText(currentAddress);
  return !!before && !!now && before !== now;
}

export interface BranchPoint {
  latitude: number;
  longitude: number;
  source: "google-geocode" | "research";
  /** Día (AAAA-MM-DD) en que se verificó un punto `research`. */
  checkedAt?: string;
}

/**
 * Un pin de `research.json` dice que alguien vio el local abierto ese día, así que levanta un cierre
 * cargado a mano ANTES. Los de 2023 no guardan fecha ni motivo y ninguna lectura del BCU los
 * reabría: siete sucursales que el BCU y la web de la casa listan faltaban del mapa (23/12/2026).
 * Un cierre del mismo día o posterior al pin se respeta.
 */
export function reopenedByPin(stored: StoredLocation | undefined, point?: BranchPoint | null): boolean {
  if (stored?.status !== 0 || point?.source !== "research" || !point.checkedAt) return false;
  if (!stored.closedAt) return true;
  const closed = new Date(stored.closedAt as string | Date);
  return !Number.isNaN(closed.getTime()) && closed.toISOString().slice(0, 10) < point.checkedAt;
}

/**
 * Qué coordenadas escribir en `bcu_suc`. Un punto verificado a mano (`research`) manda siempre; uno
 * geocodificado sólo completa lo que falta, para no pisar uno cargado a mano. Si la sucursal se
 * mudó, el punto guardado ya no vale: se reemplaza o se borra, porque un local dibujado en la
 * dirección que dejó es peor que uno sin dibujar. `point: null` es «se buscó y no hay»; sin `point`
 * (los bancos, que nadie geocodifica) no se borra nada.
 */
export function branchCoordsUpdate(
  stored: { Direccion?: unknown; latitude?: unknown; longitude?: unknown } | undefined,
  currentAddress: unknown,
  point?: BranchPoint | null
): Record<string, unknown> {
  const moved = branchAddressChanged(stored?.Direccion, currentAddress);
  const hasPoint = !!(Number(stored?.latitude) && Number(stored?.longitude));
  const stale = moved ? { map: null } : {};
  if (point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude)) {
    if (point.source === "research" || moved || !hasPoint) {
      return { ...stale, latitude: point.latitude, longitude: point.longitude, coordsSource: point.source };
    }
  }
  return moved && hasPoint && point === null ? { ...stale, latitude: null, longitude: null, coordsSource: null } : {};
}

export function locationSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
