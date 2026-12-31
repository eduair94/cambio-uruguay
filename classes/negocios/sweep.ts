// El barrido de Google Maps de un rubro: todos los negocios de Uruguay, sin lista de ciudades.
//
// Places Nearby devuelve 60 negocios como mucho por círculo (tres páginas de 20). Se parte de cuadrados de
// 70 km que cubren el país y el que vuelve lleno se parte en cuatro, hasta que ninguno está lleno: el
// campo se resuelve en una consulta y Pocitos en muchas. Medido el 27/12/2026: 314 consultas para 860
// consultorios de dentistas y 356 para 978 ferreterías, preguntando por tipo; por palabra vuelve el doble.
//
// El estado del barrido se guarda después de cada cuadrado, así una corrida cortada sigue donde quedó y no
// pregunta dos veces lo mismo. Los cuadrados
// finales quedan de plan para la vez siguiente, que ya no vuelve a preguntar por los grandes.
import { departmentAt } from "./geo";

/** Un cuadrado: centro y medio lado en kilómetros. */
export interface Cell {
  lat: number;
  lng: number;
  half: number;
  /** Con cuál de las búsquedas del rubro se pregunta. */
  by?: number;
  /** Veces que Google no lo contestó en este barrido. */
  tries?: number;
}
export interface SweepState {
  /** Lo que falta preguntar. Vacío: el barrido terminó. */
  pending: Cell[];
  /** Los cuadrados que entraron enteros en una consulta: el plan de la próxima vez. */
  leaves: Cell[];
  /** Cuadrados chicos que Google no contestó ni al tercer intento. */
  failed: number;
}
/** Una página de Nearby; null si no contestó. */
export interface NearbyPage {
  results: unknown[];
  next: string | null;
}
export type AskNearby = (search: { lat: number; lng: number; radiusM: number; by: number } | { token: string; lat: number; lng: number }) => Promise<NearbyPage | null>;

const ROOT_HALF_KM = 35;
/**
 * Más chico no se parte. Con 350 m alcanzaba para dentistas y ferreterías; de restaurantes, medido el 31/12/2026, faltaban 15
 * de 57 en el Centro y 12 de 54 en la Ciudad Vieja.
 */
const MIN_HALF_KM = 0.1;
const TRIES = 3;
/** Pedidos seguidos sin respuesta con los que el barrido se corta: Google no está, y sigue otro día. */
const OUTAGE = 12;
/** Un cuadrado grande con segunda página se parte sin pedir las otras dos: iban a repetirse igual. */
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

let roots: readonly Cell[] | null = null;
/** El país entero. Se calcula una vez: cada rubro nuevo arranca de los mismos cuadrados. */
export const rootCells = (): readonly Cell[] => (roots ??= findRootCells());
function findRootCells(): Cell[] {
  const cells: Cell[] = [];
  for (let lat = SOUTH + ROOT_HALF_KM / KM_PER_DEGREE; lat - ROOT_HALF_KM / KM_PER_DEGREE < NORTH; lat += (2 * ROOT_HALF_KM) / KM_PER_DEGREE) {
    const dLng = lngDegrees(ROOT_HALF_KM, lat);
    for (let lng = WEST + dLng; lng - dLng < EAST; lng += 2 * dLng) cells.push({ lat: round(lat), lng: round(lng), half: ROOT_HALF_KM });
  }
  return cells.filter(touchesUruguay);
}

export function splitCell({ lat, lng, half, by = 0 }: Cell): Cell[] {
  const next = half / 2;
  const dLat = next / KM_PER_DEGREE;
  const dLng = lngDegrees(next, lat);
  return [-1, 1].flatMap(row => [-1, 1].map(column => ({ lat: round(lat + row * dLat), lng: round(lng + column * dLng), half: next, by }))).filter(touchesUruguay);
}

/** Desde el plan de la vez anterior o, si no hay, el país entero con cada una de las `searches` búsquedas del rubro. */
export const newSweep = (plan: readonly Cell[] = [], searches = 1): SweepState => ({
  pending: plan.length ? [...plan] : Array.from({ length: searches }, (_, by) => rootCells().map(cell => ({ ...cell, by }))).flat(),
  leaves: [],
  failed: 0,
});

async function readCell(cell: Cell, ask: AskNearby, wait: (ms: number) => Promise<void>): Promise<{ places: unknown[]; full: boolean; whole: boolean }> {
  let page = await ask({ lat: cell.lat, lng: cell.lng, radiusM: radiusOf(cell), by: cell.by ?? 0 });
  if (!page) return { places: [], full: false, whole: false };
  const places = [...page.results];
  for (let read = 1; page.next && read < PAGES; read++) {
    if (cell.half > SPLIT_EARLY_HALF_KM) return { places, full: true, whole: true };
    // El token tarda unos dos segundos en servir.
    await wait(2_200);
    page = await ask({ token: page.next, lat: cell.lat, lng: cell.lng });
    if (!page) return { places, full: false, whole: false };
    places.push(...page.results);
  }
  return { places, full: places.length >= FULL, whole: true };
}

/**
 * Sigue el barrido hasta terminarlo o hasta que `mayAsk` diga basta (la hora límite) o Google deje de
 * contestar. `onCell` guarda lo leído y el estado antes de seguir: lo ya contestado no se vuelve a preguntar.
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
): Promise<SweepState & { outage: boolean }> {
  const wait = options.wait ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const inFlight = new Set<Cell>();
  const queue = state.pending.map(({ lat, lng, half, by = 0 }): Cell => ({ lat, lng, half, by }));
  const leaves = [...state.leaves];
  let failed = state.failed;
  let silent = 0;
  const snapshot = (): SweepState => ({ pending: [...inFlight, ...queue], leaves: [...leaves], failed });
  let saving: Promise<void> = Promise.resolve();

  const ask: AskNearby = async search => {
    const page = await options.ask(search);
    if (page) silent = 0;
    else if (options.mayAsk()) silent++;
    return page;
  };
  const goesOn = (): boolean => options.mayAsk() && silent < OUTAGE;

  /** Qué pasa con un cuadrado después de preguntarlo. */
  const settle = (cell: Cell, { full, whole }: { full: boolean; whole: boolean }): void => {
    const { tries = 0, ...clean } = cell;
    if (whole) {
      const children = full && cell.half > MIN_HALF_KM ? splitCell(clean) : [];
      if (children.length) queue.push(...children);
      else leaves.push(clean);
      return;
    }
    // Se acabó el tiempo o Google no está: no falló, falta.
    if (!goesOn()) queue.unshift(cell);
    else if (tries + 1 < TRIES) queue.push({ ...clean, tries: tries + 1 });
    // Uno grande deja a una ciudad afuera: se pregunta por partes.
    else if (cell.half > SPLIT_EARLY_HALF_KM) queue.push(...splitCell(clean));
    else {
      failed++;
      leaves.push(clean);
    }
  };

  const worker = async (): Promise<void> => {
    while (goesOn()) {
      const cell = queue.shift();
      if (!cell) {
        if (!inFlight.size) return;
        // Otro cuadrado puede estar por partirse.
        await wait(300);
        continue;
      }
      inFlight.add(cell);
      if (cell.tries) await wait(3_000);
      const read = await readCell(cell, ask, wait);
      // Sigue «en vuelo» hasta que le toca guardarse: el estado nunca da por hecho un cuadrado sin guardar.
      saving = saving.then(async () => {
        inFlight.delete(cell);
        settle(cell, read);
        await options.onCell(read.places, snapshot());
      });
      await saving;
    }
  };
  await Promise.all(Array.from({ length: options.parallel ?? 4 }, worker));
  return { ...snapshot(), outage: silent >= OUTAGE };
}
