// El tamaño de cada aviso: muy chico, chico, mediano, grande o muy grande.
//
// No existe una norma que lo defina. Los segmentos europeos (A, B, C, D, E, F) los nombra un
// expediente de la Comisión Europea de 1999 sin fijar límites, y todas las guías los traducen a
// LARGO: A hasta 3,70 m, B hasta 4,20, C hasta 4,60, D hasta 4,80–4,90 (en.wikipedia "Euro Car
// Segment"; RACE, "Medidas de coches"). El INMETRO de Brasil usa el área (subcompacto hasta 6,5 m²,
// compacto hasta 7, médio hasta 8), pero archiva un Corolla como "grande", que acá no diría nadie.
//
// Así que el tamaño es el largo contra los autos de su MISMO TIPO, porque un largo no dice lo mismo
// en todos: el baúl de un sedán suma ~30 cm al hatch del que sale (HB20 3,94 → HB20S 4,23) y una
// Strada de 4,48 m es una pick-up chica. Los cortes de sedán, SUV, pick-up y furgón van en los
// huecos del catálogo uruguayo (medido el 2026-12-03 sobre 21.113 avisos):
//   * sedán: 4,40 (Accent 4,37 | C-Elysée 4,42) y 4,70 (Sentra 4,64 | Audi A4 4,70);
//   * SUV: 4,36 (Kicks, Duster, Kona | Q3, CX-30) y 4,65 (Forester, Q5 | GLC, Captiva);
//   * pick-up: 4,60 (Strada, Saveiro | Montana, Oroch), 5,10 (Toro, Rampage | L200) y 5,50
//     (Hilux, Ranger | F-150, Ram);
//   * furgón: 4,50 (Kangoo, Fiorino | Partner K9), 4,90 y 5,50 (Expert | Master).
//
// Un aviso sin medidas no tiene tamaño y nunca cumple ese filtro, como pasa con los kilómetros.
import type { CarBodyType } from "./bodyType";
import type { CarDimensions } from "./dimensions";
import type { CarListing } from "./types";

export const CAR_SIZES = ["mini", "chico", "mediano", "grande", "muy_grande"] as const;
export type CarSizeType = (typeof CAR_SIZES)[number];

export interface CarSize {
  type: CarSizeType;
  /** "advert": las medidas y la carrocería son de este aviso; "model": alguna de las dos es del modelo. */
  basis: "advert" | "model";
}

/** Dónde termina cada tamaño, en milímetros de largo; desde el último, "muy_grande". */
type Bounds = readonly [number, number, number, number];
// 3,69 y no 3,70: el Swift mide 3,695 y es el segmento B de siempre; el Kwid (3,68) queda en A.
const CAR: Bounds = [3690, 4200, 4600, 4900];
const SEDAN: Bounds = [3690, 4400, 4700, 4950];
const SUV: Bounds = [3690, 4360, 4650, 4900];
/** Ni las pick-ups ni los furgones tienen un "muy chico": el primer corte repite el piso. */
const PICKUP: Bounds = [0, 4600, 5100, 5500];
const VAN: Bounds = [0, 4500, 4900, 5500];

export const CAR_SIZE_BOUNDS: Record<CarBodyType, Bounds> = {
  hatchback: CAR, rural: CAR, coupe: CAR, cabriolet: CAR, monovolumen: CAR,
  sedan: SEDAN, suv: SUV, pickup: PICKUP, furgon: VAN,
};

const within = (lengthMm: number, bounds: Bounds): CarSizeType => {
  const index = bounds.findIndex(limit => lengthMm < limit);
  return CAR_SIZES[index === -1 ? CAR_SIZES.length - 1 : index]!;
};

/** Sin carrocería conocida sólo vale si daría lo mismo como hatchback, como sedán y como SUV. */
export function carSizeOf(lengthMm: number, body: CarBodyType | null): CarSizeType | null {
  if (body) return within(lengthMm, CAR_SIZE_BOUNDS[body]);
  const options = new Set([CAR, SEDAN, SUV].map(bounds => within(lengthMm, bounds)));
  return options.size === 1 ? [...options][0]! : null;
}

/** Corre después de `attachDimensions`: el tamaño sale del largo y la carrocería ya resueltos. */
export function attachSize<T extends CarListing & { dimensions: CarDimensions | null }>(listings: readonly T[]): Array<T & { size: CarSize | null }> {
  return listings.map(listing => {
    const type = listing.dimensions && carSizeOf(listing.dimensions.lengthMm, listing.body?.type ?? null);
    const own = listing.dimensions?.basis === "advert" && listing.body?.basis === "advert";
    return { ...listing, size: type ? { type, basis: own ? ("advert" as const) : ("model" as const) } : null };
  });
}
