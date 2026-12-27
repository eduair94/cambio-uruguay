// El barrido de Google Maps de un rubro: todos los negocios de Uruguay, sin lista de ciudades.
//
// Places Nearby devuelve 60 negocios como mucho por círculo (tres páginas de 20). Se parte de cuadrados de
// 70 km que cubren el país y el que vuelve lleno se parte en cuatro, hasta que ninguno está lleno: el
// campo se resuelve en una consulta y Pocitos en muchas. Medido el 27/12/2026: 314 consultas para 860
// consultorios de dentistas y 356 para 978 ferreterías.
//
// Cada consulta se cobra (5.000 por mes son gratis, para toda la clave): el estado del barrido se guarda
// después de cada cuadrado, así una corrida cortada sigue donde quedó y no paga dos veces. Los cuadrados
// finales quedan de plan para la vez siguiente, que ya no vuelve a preguntar por los grandes.
import { departmentAt } from "./geo";

/** Un cuadrado: centro y medio lado en kilómetros. */
export interface Cell {
  lat: number;
  lng: number;
  half: number;
}
export interface SweepState {
  /** Lo que falta preguntar. Vacío: el barrido terminó. */
  pending: Cell[];
  /** Los cuadrados que entraron enteros en una consulta: el plan de la próxima vez. */
  leaves: Cell[];
  /** Cuadrados que Google no contestó: con uno solo, una ausencia no quiere decir nada. */
  failed: number;
}
/** Una página de Nearby; null si no contestó. */
export interface NearbyPage {
  results: unknown[];
  next: string | null;
}
export type AskNearby = (search: { lat: number; lng: number; radiusM: number } | { token: string; lat: number; lng: number }) => Promise<NearbyPage | null>;

const ROOT_HALF_KM = 35;
/** Más chico no se parte: 350 m con sesenta negocios es una galería, no un barrio. */
const MIN_HALF_KM = 0.35;
/** Un cuadrado grande con segunda página se parte sin pagar las otras dos: iban a repetirse igual. */
const SPLIT_EARLY_HALF_KM = 12;
const PAGES = 3;
const FULL = 58;
const KM_PER_DEGREE = 111;
const SOUTH = -35;
const NORTH = -30;
const WEST = -58.5;
const EAST = -53;

const lngDegrees = (km: number, lat: number): number => km / (KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180));
const round = (value: number): number => Math.round(value * 1e5) / 1e5;
/** El círculo que cubre el cuadrado. */
export const radiusOf = (cell: Cell): number => Math.min(50_000, Math.ceil(cell.half * Math.SQRT2 * 1000));

/** ¿El cuadrado pisa Uruguay? Con siete puntos por lado: uno de 70 km tiene un punto cada 12. */
export function touchesUruguay({ lat, lng, half }: Cell): boolean {
  const dLat = half / KM_PER_DEGREE;
  const dLng = lngDegrees(half, lat);
  for (let row = -3; row <= 3; row++) {
    for (let column = -3; column <= 3; column++) {
      if (departmentAt(lat + (row * dLat) / 3, lng + (column * dLng) / 3)) return true;
    }
  }
  return false;
}

export function rootCells(): Cell[] {
  const cells: Cell[] = [];
  for (let lat = SOUTH + ROOT_HALF_KM / KM_PER_DEGREE; lat - ROOT_HALF_KM / KM_PER_DEGREE < NORTH; lat += (2 * ROOT_HALF_KM) / KM_PER_DEGREE) {
    const dLng = lngDegrees(ROOT_HALF_KM, lat);
    for (let lng = WEST + dLng; lng - dLng < EAST; lng += 2 * dLng) cells.push({ lat: round(lat), lng: round(lng), half: ROOT_HALF_KM });
  }
  return cells.filter(touchesUruguay);
}

export function splitCell({ lat, lng, half }: Cell): Cell[] {
  const next = half / 2;
  const dLat = next / KM_PER_DEGREE;
  const dLng = lngDegrees(next, lat);
  return [-1, 1].flatMap(row => [-1, 1].map(column => ({ lat: round(lat + row * dLat), lng: round(lng + column * dLng), half: next }))).filter(touchesUruguay);
}

export const newSweep = (plan: readonly Cell[] = []): SweepState => ({ pending: plan.length ? [...plan] : rootCells(), leaves: [], failed: 0 });

async function readCell(cell: Cell, ask: AskNearby, wait: (ms: number) => Promise<void>): Promise<{ places: unknown[]; full: boolean } | null> {
  let page = await ask({ lat: cell.lat, lng: cell.lng, radiusM: radiusOf(cell) });
  if (!page) return null;
  const places = [...page.results];
  for (let read = 1; page.next && read < PAGES; read++) {
    if (cell.half > SPLIT_EARLY_HALF_KM) return { places, full: true };
    // El token tarda unos dos segundos en servir.
    await wait(2_200);
    page = await ask({ token: page.next, lat: cell.lat, lng: cell.lng });
    if (!page) return null;
    places.push(...page.results);
  }
  return { places, full: places.length >= FULL };
}

/**
 * Sigue el barrido hasta terminarlo o hasta que `mayAsk` diga basta (el tope del mes). `onCell` guarda lo
 * leído y el estado antes de seguir: lo que ya se pagó no se vuelve a preguntar.
 */
export async function runSweep(
  state: SweepState,
  options: {
    ask: AskNearby;
    mayAsk: () => boolean;
    onCell: (places: unknown[], state: SweepState) => Promise<void>;
    parallel?: number;
    wait?: (ms: number) => Promise<void>;
  }
): Promise<SweepState> {
  const wait = options.wait ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const inFlight = new Set<Cell>();
  const queue = [...state.pending];
  const leaves = [...state.leaves];
  let failed = state.failed;
  const snapshot = (): SweepState => ({ pending: [...inFlight, ...queue], leaves: [...leaves], failed });
  let saving: Promise<void> = Promise.resolve();

  const worker = async (): Promise<void> => {
    while (options.mayAsk()) {
      const cell = queue.shift();
      if (!cell) {
        if (!inFlight.size) return;
        // Otro cuadrado puede estar por partirse.
        await wait(300);
        continue;
      }
      inFlight.add(cell);
      const read = await readCell(cell, options.ask, wait);
      inFlight.delete(cell);
      if (!read && !options.mayAsk()) {
        // Se acabó el cupo a mitad del cuadrado: no falló, falta.
        queue.unshift(cell);
        saving = saving.then(() => options.onCell([], snapshot()));
        await saving;
        return;
      }
      if (!read) failed++;
      const children = read?.full && cell.half > MIN_HALF_KM ? splitCell(cell) : [];
      if (children.length) queue.push(...children);
      else leaves.push(cell);
      const places = read?.places ?? [];
      saving = saving.then(() => options.onCell(places, snapshot()));
      await saving;
    }
  };
  await Promise.all(Array.from({ length: options.parallel ?? 4 }, worker));
  return snapshot();
}
