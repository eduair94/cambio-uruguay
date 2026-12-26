// El barrio (INE) de cada dirección de Montevideo: ninguna de las listas lo dice y es como se busca un
// residencial. Una dirección se pregunta una vez; las que no se pudieron ubicar se reintentan a los 90 días.
import { geocodeBranch } from "../bcuregistry/geocode";
import { areaLocator } from "../propertyzones/geo";
import { INE_DISPLAY_NAMES } from "../propertyzones/names";
import { loadOfficialPropertyZoneGeometry } from "../propertyzones/sources/geometry";
import { askEach } from "./askEach";
import type { BarrioLookup } from "./types";

export type Locate = (address: string) => Promise<string | null>;

/** ¿Contesta el geocodificador? Con la puerta de la Intendencia, que siempre ubica. */
export const geocoderWorks = async (): Promise<boolean> => !!(await geocodeBranch("18 de Julio 1360", "Montevideo", "Montevideo")).point;

const RETRY_DAYS = 90;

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
  addresses: readonly string[], known: readonly BarrioLookup[], day: string, locate: Locate, works = geocoderWorks
): Promise<{ barrios: BarrioLookup[]; asked: number; answered: boolean }> {
  const wanted = new Set(addresses);
  const byAddress = new Map(known.filter(lookup => wanted.has(lookup.address)).map(lookup => [lookup.address, lookup]));
  const queue = [...wanted].filter(address => {
    const before = byAddress.get(address);
    return !before || (!before.barrio && (Date.parse(day) - Date.parse(before.day)) / 86_400_000 >= RETRY_DAYS);
  });
  const answered = await askEach(queue, locate, (address, barrio) => {
    byAddress.set(address, { address, barrio, day });
  }, works);
  return { barrios: [...byAddress.values()], asked: queue.length, answered };
}
