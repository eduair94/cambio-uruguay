// Dónde falta cada rubro. Junta el directorio de negocios, dónde vive la gente y los locales en alquiler, y publica por
// zona cuántos hay, cuántos sostienen las zonas parecidas y cuántos vecinos quedan lejos. Por qué así:
// docs/app/NICHOS_DE_NEGOCIOS.md.
import { buildShopMarket, type ShopRent } from "../../locales/offers";
import type { ShopSale } from "../../locales/types";
import type { NegocioEntry } from "../types";
import { incomeOf } from "./income";
import { expectations } from "./model";
import { kmBetween, nearby } from "./near";
import type { PopulationCell, PopulationUnit } from "./population";
import type { NicheCell, NicheRubro, NicheSpot, NicheVerdict, NicheZone, NichesSnapshot } from "./types";
import { isBarrio, zoneOf } from "./zones";

/** Un negocio más lejos que esto de donde vive alguien está en la ruta o tiene mal el punto: no es de ningún pueblo. */
const TOWN_KM = 0.6;
/** Hasta dónde se camina: con uno más cerca, un vecino no lo extraña. */
export const WALK_KM = 1;
/** Lo que se cuenta como «alrededor», también si es de otro barrio. */
export const AROUND_KM = 1.5;
/** Con menos comercio que esto alrededor, el punto es un descampado o un barrio sólo de casas. */
const SPOT_COMMERCE = 3;
const SPOTS_PER_RUBRO = 12;
const NAME_SHARE = 0.2;
const RATING_REVIEWS = 30;
/**
 * Decreto-ley 15.703, art. 6 (https://www.impo.com.uy/bases/decretos-ley/15703-1985/6): donde ya hay dos farmacias, una
 * nueva sólo se autoriza si hay más de 5.000 habitantes por cada una de las que existen.
 */
export const PHARMACY_PEOPLE = 5_000;

export type NicheBusiness = Pick<NegocioEntry, "placeId" | "lat" | "lng" | "barrio" | "department" | "address" | "rating" | "reviews" | "hours">;
export interface NicheDirectory {
  key: string;
  sweptAt: string;
  entries: readonly NicheBusiness[];
}

const round = (value: number, digits = 0): number => Math.round(value * 10 ** digits) / 10 ** digits;
const sum = <T>(items: readonly T[], of: (item: T) => number): number => items.reduce((total, item) => total + of(item), 0);

/** `around` cuenta los negocios de todas las zonas; `own`, sólo los de ésta. null es que no hay ninguno. */
export function verdictOf({ count, expected, score, around, own, typical }: { count: number; expected: number; score: number; around: number | null; own: number | null; typical: number }): NicheVerdict {
  if (score >= 1) return "lleno";
  if (score > -0.5 || expected - count < 1) return "parejo";
  if (around !== null && around < typical) {
    // Cubren los de al lado sólo si sin ellos no alcanza. En un pueblo aislado los que tiene ya son más por vecino que en el
    // promedio del país: que otros parecidos tengan más es un indicio, no un hueco.
    return own === null || own >= typical ? "vecinos" : "posible";
  }
  return score <= -1 ? "hueco" : "posible";
}

function ratingOf(entries: readonly NicheBusiness[]): number | null {
  const rated = entries.filter(entry => entry.rating !== null);
  const reviews = sum(rated, entry => entry.reviews);
  return reviews < RATING_REVIEWS ? null : round(sum(rated, entry => entry.rating! * entry.reviews) / reviews, 2);
}

/** Los que usa al menos uno de cada cinco: los demás son del barrio de al lado. Uno con coma no entra: en la dirección de la búsqueda la coma separa. */
function commonNames(rows: readonly ShopRent[]): string[] {
  const times = new Map<string, number>();
  for (const { name } of rows) if (name && !name.includes(",")) times.set(name, (times.get(name) ?? 0) + 1);
  return [...times]
    .filter(([, count]) => count >= rows.length * NAME_SHARE)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name]) => name);
}

/** «Av. Italia 2525, 11600 Montevideo, Departamento de Montevideo, Uruguay» → «Av. Italia 2525». */
export function streetOf(address: string | null): string | null {
  const street = address?.split(",")[0].trim() ?? "";
  // Un código «4VXH+8J» o el nombre de la ciudad no ubican a nadie.
  return /\p{L}{3}.*\s\d+|\p{L}{3}.*\s(?:y|esq\.?|&)\s/u.test(street) && !/^\w{4}\+/.test(street) ? street : null;
}

export function buildNiches({
  directories,
  population,
  premises,
  sales,
  usdUyu,
  now,
}: {
  directories: readonly NicheDirectory[];
  population: { units: readonly PopulationUnit[]; cells: readonly PopulationCell[] };
  /** Locales en alquiler. */
  premises: readonly ShopRent[];
  /** Locales en venta. */
  sales: readonly ShopSale[];
  usdUyu: number;
  now: Date;
}): NichesSnapshot {
  const { units, cells } = population;
  const zoneByUnit = units.map(zoneOf);
  const barrioUnit = new Map(units.flatMap((unit, i) => (isBarrio(unit.code) ? [[zoneByUnit[i]!.name, i] as const] : [])));
  const inland = nearby(cells.filter(cell => !isBarrio(units[cell.unit].code)));
  const everyone = nearby(cells.map((cell, index) => ({ ...cell, index })));
  const inlandUnit = (point: { lat: number; lng: number }): number => inland.nearest(point, TOWN_KM)?.item.unit ?? -1;

  const rubros = directories.map(({ key, sweptAt, entries }) => ({
    key,
    sweptAt,
    entries,
    unit: entries.map(entry => (entry.department === "Montevideo" ? barrioUnit.get(entry.barrio ?? "") ?? -1 : inlandUnit(entry))),
  }));

  const zoneUnits = units.map((_, i) => i).filter(i => zoneByUnit[i]);
  const cellsOf = new Map<number, { cell: PopulationCell; index: number }[]>(zoneUnits.map(unit => [unit, []]));
  cells.forEach((cell, index) => cellsOf.get(cell.unit)?.push({ cell, index }));

  const premisesOf = new Map<number, ShopRent[]>();
  for (const row of premises) {
    const barrio = /^mvd:(\d+)$/.exec(row.zone ?? "")?.[1];
    const unit = barrio
      ? units.findIndex(({ code }) => code === `b${barrio.padStart(2, "0")}`)
      : row.lat !== null && row.lng !== null
        ? inlandUnit({ lat: row.lat, lng: row.lng })
        : -1;
    const known = premisesOf.get(unit);
    if (known) known.push(row);
    else premisesOf.set(unit, [row]);
  }

  // Una pizzería que también es bar está en los dos rubros, y es un negocio solo.
  const shops = new Map<string, { lat: number; lng: number; keys: string[]; street: string | null; unit: number }>();
  for (const { key, entries, unit } of rubros)
    entries.forEach((entry, i) => {
      const known = shops.get(entry.placeId);
      if (known) known.keys.push(key);
      else shops.set(entry.placeId, { lat: entry.lat, lng: entry.lng, keys: [key], street: streetOf(entry.address), unit: unit[i] });
    });
  const total = units.map(() => 0);
  for (const { unit } of shops.values()) if (unit >= 0) total[unit]++;
  const places = zoneUnits.map((unit): Omit<NicheZone, "rent" | "sale"> => {
    const homes = cellsOf.get(unit)!;
    const people = sum(homes, ({ cell }) => cell.people);
    const offered = premisesOf.get(unit) ?? [];
    const { id, name, department, kind } = zoneByUnit[unit]!;
    return {
      id,
      name,
      department,
      kind,
      barrio: kind === "barrio" ? Number(units[unit].code.slice(1)) : null,
      population: units[unit].population,
      lat: round(sum(homes, ({ cell }) => cell.lat * cell.people) / people, 5),
      lng: round(sum(homes, ({ cell }) => cell.lng * cell.people) / people, 5),
      commerce: total[unit],
      premises: { count: offered.length, names: commonNames(offered) },
      income: incomeOf(id),
    };
  });
  const market = buildShopMarket({ rents: premises, sales, population, zones: places });
  const zones = places.map((zone): NicheZone => ({ ...zone, ...market.zones.get(zone.id)! }));

  // Los vecinos a 1,5 km de cada celda: es igual para todos los rubros.
  const peopleAround = new Float64Array(cells.length);
  for (const unit of zoneUnits) for (const { cell, index } of cellsOf.get(unit)!) peopleAround[index] = sum(everyone.within(cell, AROUND_KM), ({ item }) => item.people);

  const allBusinesses = nearby([...shops.values()]);
  const published: NicheRubro[] = [];
  const results: NicheCell[] = [];
  const spots: NicheSpot[] = [];

  for (const { key, sweptAt, entries, unit: unitOf } of rubros) {
    const inZone = new Map<number, NicheBusiness[]>(zoneUnits.map(unit => [unit, []]));
    entries.forEach((entry, i) => inZone.get(unitOf[i])?.push(entry));
    const here = zoneUnits.map(unit => inZone.get(unit)!.length);

    const businessesAround = new Float64Array(cells.length);
    const ownAround = new Float64Array(cells.length);
    const near = new Uint8Array(cells.length);
    entries.forEach((entry, i) => {
      for (const { item, km } of everyone.within(entry, AROUND_KM)) {
        businessesAround[item.index]++;
        if (item.unit === unitOf[i]) ownAround[item.index]++;
        if (km <= WALK_KM) near[item.index] = 1;
      }
    });
    const aroundOf = (homes: readonly { cell: PopulationCell; index: number }[], counted = businessesAround): number | null => {
      const businesses = sum(homes, ({ cell, index }) => cell.people * counted[index]);
      return businesses ? sum(homes, ({ cell, index }) => cell.people * peopleAround[index]) / businesses : null;
    };
    const typical = aroundOf(zoneUnits.flatMap(unit => cellsOf.get(unit)!)) ?? Infinity;
    const people = sum(zones, zone => zone.population);
    const count = sum(here, value => value);
    if (!count) throw new Error(`ningún negocio de ${key} cayó en una zona`);
    const perBusiness = people / count;

    const predicted = expectations(
      zones.map((zone, i) => [Math.log(zone.population / 10_000), Math.log(zone.commerce - here[i] + 1)]),
      here
    );
    const cityOf = zoneUnits.map(unit => zoneByUnit[unit]!.city);
    const closed = new Set<number>();
    zoneUnits.forEach((unit, i) => {
      const homes = cellsOf.get(unit)!;
      const own = inZone.get(unit)!;
      const around = aroundOf(homes);
      const { expected, score } = predicted[i];
      const hours = own.flatMap(entry => (entry.hours ? [entry.hours] : []));
      const inCity = zoneUnits.map((_, j) => j).filter(j => cityOf[j] === cityOf[i]);
      const cityCount = sum(inCity, j => here[j]);
      const blocked = key === "farmacias" && cityCount >= 2 && sum(inCity, j => zones[j].population) <= PHARMACY_PEOPLE * cityCount;
      if (blocked) closed.add(unit);
      results.push({
        rubro: key,
        zone: zones[i].id,
        count: here[i],
        expected: round(expected, 1),
        score: round(score, 2),
        around: around === null ? null : Math.round(around),
        far: Math.round((100 * sum(homes, ({ cell, index }) => (near[index] ? 0 : cell.people))) / sum(homes, ({ cell }) => cell.people)),
        verdict: verdictOf({ count: here[i], expected, score, around, own: aroundOf(homes, ownAround), typical }),
        ...(blocked ? { blocked: true as const } : {}),
        hours: { known: hours.length, saturday: hours.filter(one => one.saturday).length, sunday: hours.filter(one => one.sunday).length, late: hours.filter(one => one.late || one.open24).length },
        rating: ratingOf(own),
      });
    });

    const schedules = entries.flatMap(entry => (entry.hours ? [entry.hours] : []));
    published.push({
      rubro: key,
      count,
      perBusiness: Math.round(perBusiness),
      around: Math.round(typical),
      sundayShare: schedules.length ? Math.round((100 * schedules.filter(one => one.sunday).length) / schedules.length) : null,
      rating: ratingOf(entries),
      sweptAt,
    });
    spots.push(...findSpots(key, entries, near, perBusiness, closed));
  }

  /** Los puntos que dejan a más vecinos a un kilómetro, de a uno: los que ya cubre uno no cuentan para el siguiente. Ninguno en `closed`, donde la ley no deja abrir. */
  function findSpots(rubro: string, entries: readonly NicheBusiness[], near: Uint8Array, enough: number, closed: ReadonlySet<number>): NicheSpot[] {
    const waiting = new Map(cells.flatMap((cell, index) => (near[index] || !zoneByUnit[cell.unit] ? [] : [[index, cell] as const])));
    const reach = (cell: PopulationCell): number => sum(everyone.within(cell, WALK_KM), ({ item }) => (waiting.has(item.index) ? item.people : 0));
    const candidates = [...waiting.values()].filter(cell => !closed.has(cell.unit)).map(cell => ({ cell, people: reach(cell) })).filter(({ people }) => people >= enough).sort((a, b) => b.people - a.people);
    const found: NicheSpot[] = [];
    while (candidates.length && found.length < SPOTS_PER_RUBRO) {
      // Lo que alcanzaba un punto sólo puede bajar: si el primero sigue siendo el mayor después de recontar, es el mayor.
      const best = candidates.shift()!;
      best.people = reach(best.cell);
      if (best.people < enough) continue;
      if (candidates[0] && candidates[0].people > best.people) {
        // Vuelve a su lugar en la fila, buscándolo por la mitad.
        let low = 0, high = candidates.length;
        while (low < high) {
          const middle = (low + high) >> 1;
          if (candidates[middle].people > best.people) low = middle + 1;
          else high = middle;
        }
        candidates.splice(low, 0, best);
        continue;
      }
      const others = allBusinesses.within(best.cell, WALK_KM).filter(({ item }) => !item.keys.includes(rubro));
      for (const { item } of everyone.within(best.cell, WALK_KM)) waiting.delete(item.index);
      if (others.length < SPOT_COMMERCE) continue;
      const street = others.filter(({ item }) => item.street).sort((a, b) => a.km - b.km)[0]?.item.street ?? null;
      found.push({
        rubro,
        zone: zoneByUnit[best.cell.unit]!.id,
        lat: round(best.cell.lat, 5),
        lng: round(best.cell.lng, 5),
        people: Math.round(best.people / 100) * 100,
        nearestM: Math.round(Math.min(...entries.map(entry => kmBetween(best.cell, entry))) * 10) * 100,
        commerce: others.length,
        street,
      });
    }
    return found;
  }

  return { key: "uy", generatedAt: now.toISOString(), usdUyu, prices: { rent: market.rent, sale: market.sale }, offers: market.offers, rubros: published, zones, cells: results, spots };
}
