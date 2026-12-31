// Cuánto ayuda una ubicación a cada tipo de local de comida, aprendido de los locales que ya están.
//
// Nadie publica ventas por local. Lo que hay es cuántas opiniones juntó cada uno en Google, y eso cambia mucho según dónde
// está: la regresión explica ese número con la gente que vive cerca, los ómnibus, las oficinas, los comercios, la playa y el
// ingreso. El ingreso entra sólo para no atribuirle a lo demás lo que es de él: quien gana más también opina más, así que su
// parte no se publica y la pone la ficha del rubro. `check` dice cuánto acierta con cuadras que el modelo no vio.
// Por qué así y qué se midió: docs/app/DONDE_ABRIR_UN_RESTAURANTE.md.
import { solve } from "./model";
import data from "./movimiento.json";
import { nearby, type Nearby, type Point } from "./near";

export interface FoodPlace extends Point {
  rubro: string;
  reviews: number;
  /** Del ingreso de los hogares de la zona contra el promedio del país, que es 100. */
  income: number;
}
/** Lo que hay alrededor de un punto. */
export interface Surroundings {
  /** Vecinos a 1 km. */
  people: number;
  /** Quienes suben a un ómnibus a menos de 400 m en un día hábil. null donde no se publica: fuera de Montevideo y su zona. */
  boardings: number | null;
  /** Oficinas, bancos y centros de salud a 500 m. */
  offices: number;
  /** Comercios y servicios que no son de comida, a 400 m. */
  shops: number;
}
export interface LocationCheck {
  /** Con cuántos locales se aprendió. */
  places: number;
  /** Cuántas veces las opiniones de la peor quinta parte de las ubicaciones junta la mejor, en cuadras que el modelo no vio. */
  ratio: number;
  /** Qué parte de las diferencias explica, de 0 a 1. */
  r2: number;
}
export interface LocationModel {
  around(point: Point): Surroundings;
  /** Contra el local típico de ese tipo: 0 es igual, 1 junta 2,7 veces más opiniones. null si del tipo hay muy pocos. */
  demand(point: Point): (rubro: string) => number | null;
  /** Cuánto varían las opiniones entre locales del mismo tipo, en la misma escala que `demand`. */
  spread: number;
  check: { metro: LocationCheck; interior: LocationCheck };
}

type Weighted = Point & { weight: number };
const unpack = (flat: readonly number[], step: number, weight: number | null): Weighted[] =>
  Array.from({ length: flat.length / step }, (_, i) => ({ lat: flat[i * step] / 1e4, lng: flat[i * step + 1] / 1e4, weight: weight === null ? 1 : flat[i * step + weight] }));

/** Lo que pesa cada cosa cae de a poco y llega a cero a esta distancia. */
const REACH = { people: 1.2, afternoon: 0.55, offices: 0.75, shopping: 0.75, beaches: 1.2, shops: 0.6 } as const;
type Feature = keyof typeof REACH;
const FEATURES = Object.keys(REACH) as Feature[];
/** Para que contar uno más importe menos cuanto más hay. */
const UNIT: Record<Feature, number> = { people: 1000, afternoon: 100, offices: 1, shopping: 1, beaches: 1, shops: 1 };
/** Más lejos de una parada que esto no hay datos de ómnibus: es el interior. */
const METRO_KM = 3;

const FOLDS = 8;
/** De qué tamaño son las cuadras que se esconden al probar, en grados: unos 2 km. */
const BLOCK = 0.02;
const RIDGE = { constant: 1e-3, shared: 30, own: 120 } as const;
/** Con menos locales de un tipo no se aprende nada de él. */
const LEAST = 25;

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);
const mean = (values: readonly number[]): number => sum(values) / Math.max(1, values.length);
const median = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const deviation = (values: readonly number[]): number => {
  const middle = mean(values);
  return Math.sqrt(mean(values.map(value => (value - middle) ** 2)));
};

interface Fitted {
  demand(features: readonly number[], rubro: string): number | null;
  /** Las diferencias con el promedio de su tipo. */
  spread: number;
  check: LocationCheck;
}

/** Una fila es: qué tipo es, sus características y, otra vez, las mismas pero sólo para los de su tipo. */
function fitPlaces(places: readonly { rubro: string; features: readonly number[]; income: number; reviews: number; block: number }[]): Fitted {
  const rubros = [...new Set(places.map(({ rubro }) => rubro))].filter(rubro => places.filter(one => one.rubro === rubro).length >= LEAST);
  const rows = places.filter(({ rubro }) => rubros.includes(rubro));
  const target = rows.map(({ reviews }) => Math.log1p(reviews));
  const kind = rows.map(({ rubro }) => rubros.indexOf(rubro));
  const raw = rows.map(({ features, income }) => [...features, Math.log(income)]);
  const wide = FEATURES.length + 1;
  const center = Array.from({ length: wide }, (_, j) => mean(raw.map(row => row[j])));
  const scale = center.map((_, j) => deviation(raw.map(row => row[j])) || 1);
  const scaled = (row: readonly number[]): number[] => row.map((value, j) => (value - center[j]) / scale[j]);
  const x = raw.map(scaled);
  const size = rubros.length + wide + rubros.length * wide;
  /** Las columnas que no son cero. */
  const columns = (row: readonly number[], k: number): [number, number][] => [
    [k, 1],
    ...row.map((value, j): [number, number] => [rubros.length + j, value]),
    ...row.map((value, j): [number, number] => [rubros.length + wide + k * wide + j, value]),
  ];
  const penalty = Array.from({ length: size }, (_, i) => (i < rubros.length ? RIDGE.constant : i < rubros.length + wide ? RIDGE.shared : RIDGE.own));

  const train = (used: (i: number) => boolean): number[] => {
    const curve = penalty.map((value, i) => penalty.map((_, j) => (i === j ? value : 0)));
    const slope = penalty.map(() => 0);
    x.forEach((row, i) => {
      if (!used(i)) return;
      const cells = columns(row, kind[i]);
      for (const [a, value] of cells) {
        slope[a] += value * target[i];
        for (const [b, other] of cells) curve[a][b] += value * other;
      }
    });
    return solve(curve, slope);
  };
  const apply = (weights: readonly number[], row: readonly number[], k: number): number => sum(columns(row, k).map(([i, value]) => value * weights[i]));
  const perKind = (values: readonly number[]): number[] => {
    const means = rubros.map((_, k) => mean(values.filter((__, i) => kind[i] === k)));
    return values.map((value, i) => value - means[kind[i]]);
  };

  const guess = new Array<number>(rows.length).fill(0);
  for (let fold = 0; fold < FOLDS; fold++) {
    if (!rows.some(({ block }) => block % FOLDS === fold)) continue;
    const weights = train(i => rows[i].block % FOLDS !== fold);
    rows.forEach(({ block }, i) => {
      if (block % FOLDS === fold) guess[i] = apply(weights, x[i], kind[i]);
    });
  }
  const real = perKind(target), guessed = perKind(guess);
  const order = guessed.map((_, i) => i).sort((a, b) => guessed[a] - guessed[b]);
  const fifth = Math.floor(order.length / 5);
  const typical = (indexes: readonly number[]): number => median(indexes.map(i => real[i]));

  const weights = train(() => true);
  // Sin la última columna, el ingreso.
  const placeOnly = (features: readonly number[], k: number): number => {
    const row = scaled([...features, center[wide - 1]]);
    return apply(weights, row, k) - weights[k];
  };
  const usual = rubros.map((_, k) => mean(rows.filter((__, i) => kind[i] === k).map(({ features }) => placeOnly(features, k))));
  return {
    demand: (features, rubro) => {
      const k = rubros.indexOf(rubro);
      return k < 0 ? null : placeOnly(features, k) - usual[k];
    },
    spread: deviation(real),
    check: {
      places: rows.length,
      ratio: fifth ? Math.exp(typical(order.slice(-fifth)) - typical(order.slice(0, fifth))) : 1,
      r2: 1 - sum(real.map((value, i) => (value - guessed[i]) ** 2)) / (sum(real.map(value => value ** 2)) || 1),
    },
  };
}

export function buildLocationModel({
  places,
  shops,
  homes,
  movement = data,
}: {
  places: readonly FoodPlace[];
  /** Los comercios y servicios de los demás rubros del directorio. */
  shops: readonly Point[];
  homes: readonly (Point & { people: number })[];
  movement?: { stops: readonly number[]; offices: readonly number[]; shopping: readonly number[]; beaches: readonly number[] };
}): LocationModel {
  const stops = nearby(unpack(movement.stops, 4, 2));
  const layers: Record<Feature, Nearby<Weighted>> = {
    people: nearby(homes.map(({ lat, lng, people }) => ({ lat, lng, weight: people }))),
    afternoon: nearby(unpack(movement.stops, 4, 3)),
    offices: nearby(unpack(movement.offices, 2, null)),
    shopping: nearby(unpack(movement.shopping, 2, null)),
    beaches: nearby(unpack(movement.beaches, 2, null)),
    shops: nearby(shops.map(({ lat, lng }) => ({ lat, lng, weight: 1 }))),
  };
  const isMetro = (point: Point): boolean => stops.nearest(point, METRO_KM) !== null;
  const featuresOf = (point: Point): number[] =>
    FEATURES.map(name => {
      const reach = REACH[name];
      return Math.log(1 + sum(layers[name].within(point, reach).map(({ item, km }) => item.weight * (1 - (km / reach) ** 2))) / UNIT[name]);
    });
  const total = (layer: Nearby<Weighted>, point: Point, km: number): number => sum(layer.within(point, km).map(({ item }) => item.weight));

  const read = places.map(place => ({
    rubro: place.rubro,
    reviews: place.reviews,
    income: place.income,
    features: featuresOf(place),
    metro: isMetro(place),
    // Los de una misma cuadra se esconden juntos.
    block: Math.abs(Math.floor(place.lat / BLOCK) * 7919 + Math.floor(place.lng / BLOCK) * 104_729),
  }));
  const metro = fitPlaces(read.filter(one => one.metro)), interior = fitPlaces(read.filter(one => !one.metro));
  return {
    around: point => ({
      people: Math.round(total(layers.people, point, 1)),
      boardings: isMetro(point) ? Math.round(total(stops, point, 0.4)) : null,
      offices: layers.offices.within(point, 0.5).length,
      shops: layers.shops.within(point, 0.4).length,
    }),
    demand: point => {
      const fitted = isMetro(point) ? metro : interior, features = featuresOf(point);
      return rubro => fitted.demand(features, rubro);
    },
    spread: (metro.spread * metro.check.places + interior.spread * interior.check.places) / Math.max(1, metro.check.places + interior.check.places),
    check: { metro: metro.check, interior: interior.check },
  };
}
