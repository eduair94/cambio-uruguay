// Lo que el aviso no dice y los demás avisos de su modelo dicen todos igual: puertas, caja, motor,
// plazas y tracción.
//
// Va en un campo APARTE (`modelFacts`) y nunca sobre `doors`, `transmission` o `engine`: las cohortes
// de precio y las oportunidades comparan por esos campos, y un dato deducido no puede decidir contra
// qué se mide un precio. Tampoco cumple un filtro: es un dato para leer en la ficha, con su "≈".
//
// La regla es la del combustible (./modelFuel.ts), por vendedor: ocho vendedores distintos y el 95 %
// de acuerdo, primero en la misma versión y año, después en el modelo y año, al final en el modelo.
// Sólo votan los datos estructurados de Mercado Libre, nunca lo que dedujimos antes.
//
// Medido el 2026-12-03 tapando cada dato conocido y prediciéndolo con los OTROS vendedores: plazas
// 99,6 % de acierto, motor 98,0 %, tracción 97,9 %, caja 97,8 %, puertas 95,2 % (los vendedores
// cuentan el portón o no). La potencia quedó afuera: 95,1 %, y cambia con la versión.
import { carSpecsOf } from "./specs";
import type { PublicCarDrivetrain } from "./publicTypes";
import type { CarListing, CarTransmission } from "./types";

export interface CarModelFact<T> {
  value: T;
  basis: "version" | "model_year" | "model";
  /** Vendedores distintos que declaran el dato. */
  sellers: number;
}
export interface CarModelFacts {
  doors: CarModelFact<number> | null;
  transmission: CarModelFact<CarTransmission> | null;
  engine: CarModelFact<string> | null;
  seats: CarModelFact<number> | null;
  drivetrain: CarModelFact<PublicCarDrivetrain> | null;
}

export const MODEL_FACT_MIN_SELLERS = 8;
export const MODEL_FACT_MIN_SHARE = 0.95;

type Basis = CarModelFact<unknown>["basis"];
type Field = keyof CarModelFacts;
type Stated = Partial<Record<Field, string | number>>;

function statedFacts(listing: CarListing): Stated {
  const specs = carSpecsOf(listing.detail);
  return {
    doors: listing.doors ?? undefined,
    seats: specs?.seats ?? undefined,
    drivetrain: specs?.drivetrain ?? undefined,
    transmission: listing.transmission ?? undefined,
    engine: listing.engine ?? undefined,
  };
}

/** La familia del aviso, de la más parecida a la más amplia; el hatch y el sedán nunca se mezclan. */
function familiesOf(listing: CarListing): Array<[Basis, string]> {
  const model = `${listing.marketSlug}|${listing.body?.type ?? ""}`;
  return [
    ...(listing.trim ? [["version", `${model}|${listing.year}|${listing.trim}`] as [Basis, string]] : []),
    ["model_year", `${model}|${listing.year}`],
    ["model", model],
  ];
}

const mostCommon = <T>(values: Iterable<T>): [T, number] => {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]!;
};

/** Corre después de `attachBodyType`, que resuelve la carrocería y las puertas. */
export function attachModelFacts<T extends CarListing>(listings: readonly T[]): Array<T & { modelFacts: CarModelFacts | null }> {
  const stated = listings.map(statedFacts);
  // campo|familia → vendedor → lo que declara en cada aviso
  const votes = new Map<string, Map<string, Array<string | number>>>();
  listings.forEach((listing, index) => {
    if (listing.source !== "mercadolibre") return;
    const seller = listing.sellerId ?? listing.key;
    for (const [field, value] of Object.entries(stated[index]!)) {
      if (value === undefined) continue;
      for (const [, family] of familiesOf(listing)) {
        const bySeller = votes.get(`${field}|${family}`) ?? new Map<string, Array<string | number>>();
        bySeller.set(seller, [...(bySeller.get(seller) ?? []), value]);
        votes.set(`${field}|${family}`, bySeller);
      }
    }
  });
  const agreed = new Map<string, { value: string | number; sellers: number }>();
  for (const [family, bySeller] of votes) {
    if (bySeller.size < MODEL_FACT_MIN_SELLERS) continue;
    // Un vendedor, un voto: una automotora carga la misma ficha en todos sus autos de un modelo.
    const [value, count] = mostCommon([...bySeller.values()].map(values => mostCommon(values)[0]));
    if (count / bySeller.size >= MODEL_FACT_MIN_SHARE) agreed.set(family, { value, sellers: bySeller.size });
  }
  return listings.map((listing, index) => {
    const families = familiesOf(listing);
    const infer = <V>(field: Field): CarModelFact<V> | null => {
      if (stated[index]![field] !== undefined) return null;
      for (const [basis, family] of families) {
        const found = agreed.get(`${field}|${family}`);
        if (found) return { value: found.value as V, basis, sellers: found.sellers };
      }
      return null;
    };
    const modelFacts: CarModelFacts = {
      doors: infer("doors"), transmission: infer("transmission"), engine: infer("engine"),
      seats: infer("seats"), drivetrain: infer("drivetrain"),
    };
    return { ...listing, modelFacts: Object.values(modelFacts).some(Boolean) ? modelFacts : null };
  });
}
