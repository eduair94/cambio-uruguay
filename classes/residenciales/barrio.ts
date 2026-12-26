// El barrio (INE) de cada dirección de Montevideo: ninguna de las listas lo dice y es como se busca un
// residencial. Una dirección se pregunta una vez; las que no se pudieron ubicar se reintentan a los 90 días.
import { geocodeBranch } from "../bcuregistry/geocode";
import { areaLocator } from "../propertyzones/geo";
import { INE_DISPLAY_NAMES } from "../propertyzones/names";
import { loadOfficialPropertyZoneGeometry } from "../propertyzones/sources/geometry";
import type { BarrioLookup } from "./types";

export type Locate = (address: string) => Promise<string | null>;
const RETRY_DAYS = 90;
const LANES = 6;
/** Tantas seguidas sin ubicar no son direcciones raras: es el geocodificador caído, y no se anotan. */
const OUTAGE = 25;

/** El geocodificador puso «Soca 1588» en Peñarol, y Soca 1539 y 1595 en el Parque Batlle. */
const BY_HAND: Record<string, string> = { "Soca 1588": "Parque Batlle, Villa Dolores" };

export function barrioOf(): Locate {
  const zones = loadOfficialPropertyZoneGeometry().zones;
  const locate = areaLocator(zones.map(zone => ({ id: zone.officialCode, geometry: zone.geometry })));
  return async address => {
    if (BY_HAND[address]) return BY_HAND[address];
    const { point } = await geocodeBranch(address, "Montevideo", "Montevideo");
    return point ? (INE_DISPLAY_NAMES[locate(point.longitude, point.latitude) ?? ""] ?? null) : null;
  };
}

export async function lookUpBarrios(
  addresses: readonly string[], known: readonly BarrioLookup[], day: string, locate: Locate
): Promise<{ barrios: BarrioLookup[]; asked: number }> {
  const wanted = new Set(addresses);
  const byAddress = new Map(known.filter(lookup => wanted.has(lookup.address)).map(lookup => [lookup.address, lookup]));
  const queue = [...wanted].filter(address => {
    const before = byAddress.get(address);
    return !before || (!before.barrio && (Date.parse(day) - Date.parse(before.day)) / 86_400_000 >= RETRY_DAYS);
  });
  const asked = queue.length;
  let failing: BarrioLookup[] = [];
  const lane = async (): Promise<void> => {
    for (let address = queue.shift(); address !== undefined && failing.length < OUTAGE; address = queue.shift()) {
      const lookup = { address, barrio: await locate(address), day };
      if (!lookup.barrio) {
        failing.push(lookup);
        continue;
      }
      for (const done of [...failing, lookup]) byAddress.set(done.address, done);
      failing = [];
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
  if (failing.length < OUTAGE) for (const lookup of failing) byAddress.set(lookup.address, lookup);
  return { barrios: [...byAddress.values()], asked };
}
