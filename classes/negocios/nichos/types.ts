// Lo que publica `currency-negocios-nichos` (`businessniches`, un documento) y lee /donde-abrir-un-negocio-uruguay.
// Espejo de los tipos: app/utils/negocioNichos.ts.

/**
 * `hueco`: tiene bastantes menos que las zonas parecidas, y alrededor tampoco sobran. `posible`: lo mismo, con menos
 * diferencia, o en un lugar que ya tiene más por vecino que el promedio. `vecinos`: tiene menos, pero los de al lado cubren. `parejo`: los que corresponden. `lleno`: tiene de más.
 */
export type NicheVerdict = "hueco" | "posible" | "vecinos" | "parejo" | "lleno";

/** Un rubro en una zona. */
export interface NicheCell {
  rubro: string;
  zone: string;
  /** Cuántos hay hoy adentro de la zona. */
  count: number;
  /** Cuántos tienen, en promedio, las zonas con la misma gente y el mismo comercio. Un decimal. */
  expected: number;
  /** Qué tan raro es el faltante: menos de −1 ya no es casualidad. Dos decimales. */
  score: number;
  /** Vecinos por negocio contando los que están a 1,5 km de donde viven, también afuera de la zona. null si no hay ninguno. */
  around: number | null;
  /** Qué parte de los vecinos no tiene ninguno a menos de 1 km de su casa, de 0 a 100. */
  far: number;
  verdict: NicheVerdict;
  /** Farmacias: la ley no deja abrir otra en esa ciudad con las que ya hay. */
  blocked?: true;
  /** De los que publican su horario: cuántos son y cuántos abren sábado, domingo y hasta tarde. */
  hours: { known: number; saturday: number; sunday: number; late: number };
  /** El puntaje de Google de los de la zona, pesado por opiniones. null con menos de 30 opiniones en total. */
  rating: number | null;
}

/** Locales comerciales en alquiler publicados en la zona. */
export interface NichePremises {
  count: number;
  /** El alquiler del medio, en pesos, de los que tienen entre 15 y 100 m². null con menos de 5. */
  medianUyu: number | null;
  sample: number;
  /** Cómo escriben la zona esos avisos, para abrirlos en /alquileres-uruguay. */
  names: string[];
}

export interface NicheZone {
  id: string;
  name: string;
  department: string;
  kind: "barrio" | "ciudad";
  /** Número del barrio en el mapa del INE. null en el interior. */
  barrio: number | null;
  population: number;
  lat: number;
  lng: number;
  /** Negocios de todos los rubros que miramos. */
  commerce: number;
  premises: NichePremises;
}

/** Un punto con mucha gente que no tiene ninguno del rubro a menos de 1 km. */
export interface NicheSpot {
  rubro: string;
  zone: string;
  lat: number;
  lng: number;
  /** Cuántos vecinos sin ninguno cerca viven a menos de 1 km del punto. */
  people: number;
  /** A cuántos metros queda el más cercano. */
  nearestM: number;
  /** Negocios de los otros rubros a menos de 1 km: si ya hay comercio, hay movimiento. */
  commerce: number;
  /** La calle más cercana, para ubicarse. */
  street: string | null;
}

export interface NicheRubro {
  rubro: string;
  /** En las zonas que se comparan. */
  count: number;
  /** Habitantes por negocio en las zonas que se comparan. */
  perBusiness: number;
  /** Lo mismo que `NicheCell.around`, en todas las zonas. */
  around: number;
  /** De 100 que publican su horario, cuántos abren el domingo. null si de ninguno se sabe. */
  sundayShare: number | null;
  rating: number | null;
  /** Día del barrido de Google Maps. */
  sweptAt: string;
}

export interface NichesSnapshot {
  key: string;
  generatedAt: string;
  rubros: NicheRubro[];
  zones: NicheZone[];
  cells: NicheCell[];
  spots: NicheSpot[];
}
