// La investigación curada de cada agente habilitado por el BCU (`research.json`): lo que el registro
// no dice. La escribe la tarea programada de casas de cambio, por PR, y la valida este módulo (y su
// test) para que un dato mal cargado no llegue a la página.
import data from "./research.json";

export const RATES_SOURCES = ["none", "web", "instagram", "facebook", "whatsapp", "phone", "app", "other"] as const;
export type RatesSource = (typeof RATES_SOURCES)[number];
export const OPERATING_STATES = ["operating", "closed", "unknown", "not_retail"] as const;
export type OperatingState = (typeof OPERATING_STATES)[number];

export interface RegistryResearch {
  /** Marca con la que atiende al público ("Cambio Galimir"), si difiere de la razón social. */
  brand?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  googleMaps?: string;
  /** Dónde publica su cotización; "none" si se buscó y no la publica en ningún lado. */
  ratesSource: RatesSource;
  ratesUrl?: string;
  /** `not_retail`: habilitada pero no atiende al público (sólo empresas, remesas, etc.). */
  status: OperatingState;
  /**
   * Origen del sitio que ya la sigue con otro número de institución, si es el caso; o el que la
   * siguió, cuando `status: "closed"` (ver `closedResearchOrigins`).
   */
  origin?: string;
  checkedAt: string;
  notes?: string;
  /**
   * Punto del mapa verificado a mano para una sucursal que el BCU no ubica (su "dirección" es
   * "Casa Central" o un hall de aeropuerto, y el geocodificador la rechaza con razón). La clave es
   * el número de sucursal del BCU (`n`); `source` es la ficha de Google Maps o la
   * página de la casa donde se vio el local.
   * Le gana al punto del registro (que puede ser el del local anterior, ver `branchPin`) y llega
   * también a `bcu_suc`, lo que dibuja `/mapa`.
   */
  pins?: Record<string, RegistryPin>;
}

export interface RegistryPin {
  lat: number;
  lng: number;
  source: string;
  checkedAt: string;
}

/**
 * El pin a mano de una sucursal, o null. Uno verificado antes de la última mudanza señala el local
 * que la casa dejó, así que no vale.
 */
export function branchPin(branch: { n: string; movedAt?: string | null }, pins: RegistryResearch["pins"]): RegistryPin | null {
  const pin = pins?.[branch.n];
  if (!pin) return null;
  return branch.movedAt && pin.checkedAt < branch.movedAt.slice(0, 10) ? null : pin;
}

// Uruguay con un margen: un punto afuera es un tipeo (lat/lng invertidos, signo perdido).
const inUruguay = (lat: unknown, lng: unknown) =>
  typeof lat === "number" && typeof lng === "number" && lat > -35.2 && lat < -30 && lng > -58.6 && lng < -53;

const URL_FIELDS = ["website", "instagram", "facebook", "googleMaps", "ratesUrl"] as const;

/** Errores de una entrada; vacío si es válida. */
export function researchErrors(nroinst: string, entry: unknown): string[] {
  const errors: string[] = [];
  const e = entry as Partial<RegistryResearch> | null;
  if (!/^\d{3,5}$/.test(nroinst)) errors.push(`${nroinst}: la clave tiene que ser el nroinst del BCU`);
  if (!e || typeof e !== "object") return [...errors, `${nroinst}: no es un objeto`];
  if (!RATES_SOURCES.includes(e.ratesSource as RatesSource)) errors.push(`${nroinst}: ratesSource inválido`);
  if (!OPERATING_STATES.includes(e.status as OperatingState)) errors.push(`${nroinst}: status inválido`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.checkedAt || ""))) errors.push(`${nroinst}: checkedAt tiene que ser AAAA-MM-DD`);
  for (const field of URL_FIELDS) {
    const value = e[field];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string" || !/^https:\/\/[^\s]+$/.test(value)) errors.push(`${nroinst}: ${field} tiene que ser una URL https`);
  }
  if (e.ratesSource !== "none" && e.ratesSource && !e.ratesUrl && e.ratesSource !== "phone") errors.push(`${nroinst}: falta ratesUrl`);
  if (e.notes && e.notes.length > 400) errors.push(`${nroinst}: notes pasa de 400 caracteres`);
  if (e.brand && e.brand.length > 80) errors.push(`${nroinst}: brand pasa de 80 caracteres`);
  if (e.pins !== undefined) {
    if (!e.pins || typeof e.pins !== "object") errors.push(`${nroinst}: pins tiene que ser un objeto`);
    else
      for (const [n, pin] of Object.entries(e.pins)) {
        const p = pin as Partial<RegistryPin> | null;
        if (!/^\d{1,4}$/.test(n)) errors.push(`${nroinst}: pins.${n}: la clave es el número de sucursal`);
        if (!p || !inUruguay(p.lat, p.lng)) errors.push(`${nroinst}: pins.${n}: punto fuera de Uruguay`);
        if (!p || typeof p.source !== "string" || !/^https:\/\/[^\s]+$/.test(p.source)) errors.push(`${nroinst}: pins.${n}: source tiene que ser una URL https`);
        if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.checkedAt || ""))) errors.push(`${nroinst}: pins.${n}: checkedAt tiene que ser AAAA-MM-DD`);
      }
  }
  return errors;
}

export function loadResearch(): Record<string, RegistryResearch> {
  const entries = (data as { entries?: Record<string, unknown> }).entries ?? {};
  const out: Record<string, RegistryResearch> = {};
  for (const [nroinst, entry] of Object.entries(entries)) {
    if (researchErrors(nroinst, entry).length === 0) out[nroinst] = entry as RegistryResearch;
  }
  return out;
}

/**
 * Negocios que la investigación dio por CERRADOS (con fuente en `notes`) y cuyo origen ya no tiene
 * scraper activo: el job del registro saca sus sucursales del mapa. Es la única vía para retirar una
 * casa que ya no figura en ninguna lista del BCU, porque la reconciliación sólo ve las listadas.
 * Regla del dueño (11/12/2026): faltar en el BCU no alcanza —puede estar con otro nombre—; se apaga
 * sólo si el negocio dejó de existir. Un origen con pizarra activa nunca se retira por acá.
 */
export function closedResearchOrigins(
  research: Record<string, RegistryResearch>,
  activeOrigins: ReadonlySet<string>
): Array<{ nroinst: string; origin: string }> {
  return Object.entries(research)
    .filter(([, r]) => r.status === "closed" && !!r.origin && !activeOrigins.has(r.origin))
    .map(([nroinst, r]) => ({ nroinst, origin: r.origin as string }));
}
