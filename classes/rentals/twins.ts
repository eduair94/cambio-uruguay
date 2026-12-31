// ¿Dos avisos son la misma vivienda? La prueba que `dedupe.ts` no tiene: las fotos.
//
// `dedupe.ts` une sólo con dirección exacta y número de unidad en los dos avisos, y eso casi nunca
// está: medido el 2026-12-30, 2 viviendas con más de un aviso entre 71.045. Este módulo junta la
// evidencia que sí está. Trabaja EN SOMBRA: su resultado va a una colección privada y no cambia
// ninguna tarjeta, URL ni alerta (docs/app/RENTALS.md, "La misma vivienda por sus fotos").
//
// Lo medido ese día, y la regla que sale de cada medida:
//   * La foto sola NO alcanza. Dos unidades distintas de un edificio nuevo (Brusco 1202 y 1203,
//     mismo precio, m² y dormitorio) comparten hasta el 67 % de la galería, y a otro precio hasta el
//     100 %. Por eso hacen falta casi toda la galería, todos los datos iguales, precio exacto, y
//     ninguna contradicción de unidad.
//   * Una foto que aparece en dos unidades distintas es del edificio (o un render): no prueba nada
//     en ningún aviso (`twinPhotos`).
//   * Barrio, referencia interna y pin NO separan: la casa de Patria e Ibiray estaba publicada por la
//     misma inmobiliaria en dos barrios, con dos referencias y dos pines a 500 m, y con 21 de 21
//     fotos iguales.
//   * Entre portales distintos la copia es lo normal (33 de 45 pares con los mismos datos) y dentro
//     del mismo portal no (13 de 45): el mismo portal con el mismo anunciante pide más fotos y, si no
//     es una casa, el número de unidad. Así publica una inmobiliaria las unidades iguales de una torre.
//   * Un aviso no une a otros dos que no están probados entre sí (`twinGroups`).
// Ante la duda el par queda en `possible`: una repetida sin unir molesta, una unión falsa engaña.
import { conflictingUnitEvidence, matchText, rentalUnitEvidence, type RentalUnitEvidence } from "./matchEvidence";

export interface TwinAdvert {
  id: string;
  /** La vivienda (fila de `rentallistings`) que hoy lo muestra. */
  key: string;
  source: string;
  title: string;
  address: string;
  description: string;
  seller: string;
  department: string;
  neighborhood: string;
  propertyType: string;
  bedrooms: number | null;
  bathrooms: number | null;
  area: number | null;
  price: number;
  currency: string;
  latitude: number | null;
  longitude: number | null;
  firstSeen: string;
  lastSeen: string;
  /** Fotos únicas del aviso, portada primero. */
  images: string[];
}

/** Dos huellas dHash a esta distancia o menos son la misma foto en otro tamaño. */
export const TWIN_PHOTO_BITS = 4;
export const TWIN_AREA_RATIO = 0.95;
/** Fotos propias iguales que hacen falta, y qué parte de la galería más chica. */
export const TWIN_MIN_PHOTOS = 5;
export const TWIN_MIN_SHARE = 0.8;
/** Mismo portal y mismo anunciante: así publica un edificio sus unidades iguales. */
export const TWIN_SAME_SELLER_MIN_PHOTOS = 8;
export const TWIN_SAME_SELLER_MIN_SHARE = 0.9;
/** Con esto o menos fotos publicadas, un aviso "tiene sólo la portada" (la mitad de Mercado Libre). */
export const TWIN_COVER_ONLY = 2;
/** Con más de esta parte de las fotos ilegibles no se sabe qué muestra el aviso. */
const MAX_UNREADABLE = 0.2;
/** Una foto repetida en más avisos que esto es un logo o una placa, no una vivienda. */
const MAX_PHOTO_OWNERS = 25;
/** Un pin a menos de esto es una pista para mirar las fotos, nunca una prueba. */
const HINT_PIN_KM = 0.7;

const PLACEHOLDER_SELLERS = new Set(["", "mercado libre", "inmuebles el pais", "casasweb", "infocasas", "particular", "dueno directo", "propietario", "inmobiliaria"]);
/** Palabras que lleva cualquier aviso: un título hecho sólo de ellas no identifica una vivienda. */
const GENERIC_TITLE_WORDS = new Set(
  ("alquiler alquilo alquila alquilar anual se en de del la el los las con y o a al por para sin un una su muy " +
    "apartamento apartamentos apto casa casas ph monoambiente local oficina vivienda departamento " +
    "dormitorio dormitorios dorm dorms bano banos ambiente ambientes garaje garage cochera balcon terraza patio parrillero " +
    "gastos comunes gc bajos m2 mts metros montevideo uruguay zona barrio " +
    "lindo linda hermoso hermosa excelente impecable amplio amplia luminoso luminosa nuevo nueva moderno moderna oportunidad ubicacion").split(" "),
);
/** El aviso dice que ofrece más de una unidad: sus fotos pueden ser de otra. */
const SEVERAL_UNITS =
  /\b(?:varias|ultimas|otras|mas|diferentes|distintas|dos|tres|cuatro) unidades\b|\bunidades (?:disponibles|a estrenar|similares|iguales)\b|\b(?:apartamentos|monoambientes|locales|oficinas) disponibles\b|\bfotos? (?:de|son de) (?:otra|una) unidad\b|\bunidad(?:es)? (?:modelo|tipo|similar)\b/;

/** El título nombra una torre, un conjunto o una obra nueva: hay muchas viviendas iguales. */
const BUILDING_TITLE =
  /\b(?:torres?|towers?|edificios?|complejo|conjunto|cooperativa|housing|residencias?|residences?|condominio|barrio (?:privado|cerrado)|casas|duplex|a estrenar|estrena|estrene|en pozo)\b/;

const plain = (value: string): string => matchText(value).replace(/ñ/g, "n").replace(/[^a-z0-9]+/g, " ").trim();
const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];

/** Lo que se compara de un aviso, calculado una vez: hay bloques de cientos de avisos. */
interface Profile {
  advert: TwinAdvert;
  title: string;
  seller: string;
  streets: Set<string>;
  words: Set<string>;
  /** Perezosos: leen la descripción entera, y sólo los pares con pista los necesitan. */
  units?: RentalUnitEvidence[];
  labelled?: Set<string>;
  numbers?: Set<string>;
  doors?: Set<string>;
  severalUnits?: boolean;
}

const profiles = new WeakMap<TwinAdvert, Profile>();
const STREET_NOISE = new Set(["montevideo", "uruguay", "avenida", "calle", "esquina", "casi", "entre", "departamento", "canelones", "maldonado"]);

function profileOf(advert: TwinAdvert): Profile {
  const known = profiles.get(advert);
  if (known) return known;
  const seller = plain(advert.seller);
  const profile: Profile = {
    advert,
    title: plain(advert.title).slice(0, 80),
    seller: PLACEHOLDER_SELLERS.has(seller) ? "" : seller,
    streets: new Set(plain(advert.address).split(" ").filter(word => word.length > 3 && !STREET_NOISE.has(word))),
    words: new Set(plain(advert.title).split(" ").filter(word => word.length > 3)),
  };
  profiles.set(advert, profile);
  return profile;
}

function unitsOf(advert: TwinAdvert): RentalUnitEvidence[] {
  const profile = profileOf(advert);
  if (!profile.units) {
    profile.units = [rentalUnitEvidence({ title: advert.title, address: advert.address })];
    if (advert.description) profile.units.push(rentalUnitEvidence({ title: advert.description, address: "" }));
  }
  return profile.units;
}

function offersSeveralUnits(advert: TwinAdvert): boolean {
  const profile = profileOf(advert);
  return (profile.severalUnits ??= SEVERAL_UNITS.test(plain(`${advert.title} ${advert.description}`)));
}

/**
 * Lo que un número cuenta o mide no identifica nada: "2 dormitorios", "2 o 3 dormitorios", "73 m2",
 * "a 3 cuadras". El número de antes sólo es parte de la cantidad si algo los une: en "Brusco 1202,
 * 1 dormitorio" y en "Casa 3 a 2 cuadras" es la vivienda.
 */
const QUANTITY =
  /\b(?:\d{1,2}\s+(?:o|y|a)\s+(?=\d{1,2}\s*(?:d|do?r|dom|hab|cuarto|ban|amb)))?\d+\s*(?:d|do?r\w*|dom\w*|hab\w*|cuartos?|ban\w*|amb\w*|m2?|mts?2?|mt|metros|hectareas?|has?|plantas?|garages?|garajes?|cocheras?|autos?|vehiculos?|personas?|cuadras?|minutos?|min|anos?|meses|pesos|usd|uyu|dolares|x|por)\b|\b(?:usd|uyu|u s|us|gc|gastos comunes)\s*\d+/g;
const DATE_STREET = /\b\d{1,2} de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|se(?:p)?tiembre|octubre|noviembre|diciembre)\b/g;

/** Los números que quedan de un texto: puerta, unidad, torre, casa 3, PH 2. */
function ownNumbers(raw: string, advert: TwinAdvert): Set<string> {
  // El signo de pesos se pierde en `plain`: el precio se saca antes.
  const text = plain(raw.replace(/(\d)[.,](?=\d{3}\b)/g, "$1").replace(/(?:u\$s|us\$|\$)\s*\d+/gi, " ")).replace(DATE_STREET, " ").replace(QUANTITY, " ");
  const numbers = new Set<string>();
  for (const [value] of text.matchAll(/\b(?:\d{1,5}[a-z]?|[a-z]\d{1,4})\b/g)) {
    const amount = Number.parseInt(value, 10);
    if (amount !== advert.price && amount !== advert.area) numbers.add(value.replace(/^0+(?=\d)/, ""));
  }
  return numbers;
}

const titleNumbers = (advert: TwinAdvert): Set<string> => (profileOf(advert).numbers ??= ownNumbers(advert.title, advert));
const addressNumbers = (advert: TwinAdvert): Set<string> => (profileOf(advert).doors ??= ownNumbers(advert.address, advert));

/** Una altura redonda y sola ("Cooper 2200") es aproximada: no separa de "Cooper 2233". */
const approximateDoor = (numbers: ReadonlySet<string>): boolean => numbers.size === 1 && [...numbers].every(value => /^\d+00$/.test(value));

const UNIT_LABEL =
  /\b(?:ap|apt|apto|apartamento|depto|dpto|dto|departamento|unidad)\s+(?:n\s+|nro\s+|no\s+|numero\s+)?(\d{1,4}[a-z]?|[a-z]\d{1,3})\b(?!\s*(?:(?:o|y|a)\s+\d{1,2}\s*)?(?:d|do?r\w*|dom\w*|hab\w*|cuartos?|ban\w*|amb\w*|m2?|mts?2?|metros|pesos|usd|uyu|dolares|plantas?|pisos?)\b)/g;

/**
 * Unidades con cualquier rótulo ("ap 302", "depto 14"), también en la descripción. Es más amplio que
 * `rentalUnitEvidence` y sirve sólo para separar: leer de más cuesta una unión, nunca inventa una.
 */
function labelledUnits(advert: TwinAdvert): Set<string> {
  const profile = profileOf(advert);
  if (!profile.labelled) {
    profile.labelled = new Set();
    for (const text of [advert.title, advert.address, advert.description]) {
      for (const match of plain(text).matchAll(UNIT_LABEL)) if (!/^[1-6]d$/.test(match[1]!)) profile.labelled.add(match[1]!);
    }
  }
  return profile.labelled;
}

const lacks = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => [...a].some(value => !b.has(value));

/** Los avisos nombran unidades, pisos, torres, orientaciones o puertas que no pueden ser la misma. */
export function twinUnitConflict(a: TwinAdvert, b: TwinAdvert): boolean {
  // Cada uno trae un número que el otro no: "1234/501" y "1234/502" comparten la puerta y no la unidad.
  const [numbersA, numbersB] = [titleNumbers(a), titleNumbers(b)];
  if (lacks(numbersA, numbersB) && lacks(numbersB, numbersA)) return true;
  const [doorsA, doorsB] = [addressNumbers(a), addressNumbers(b)];
  const approximate = doorsA.size === 1 && doorsB.size === 1 && (approximateDoor(doorsA) || approximateDoor(doorsB));
  if (!approximate && lacks(doorsA, doorsB) && lacks(doorsB, doorsA)) return true;
  const [labelledA, labelledB] = [labelledUnits(a), labelledUnits(b)];
  if (lacks(labelledA, labelledB) && lacks(labelledB, labelledA)) return true;
  return unitsOf(a).some(x => unitsOf(b).some(y => conflictingUnitEvidence(x, y)));
}

/**
 * Los dos avisos dicen la misma unidad en el título o la dirección. Tienen que leerla los dos
 * lectores: el estricto toma "Apartamento 2 cuartos" por la unidad 2. Un dígito solo no prueba:
 * "apto 2/3 dormitorios" es una cantidad.
 */
const sameNamedUnit = (a: TwinAdvert, b: TwinAdvert): boolean =>
  unitsOf(a)[0]!.units.some(unit => unit.length > 1 && labelledUnits(a).has(unit) && labelledUnits(b).has(unit) && unitsOf(b)[0]!.units.includes(unit));

/** Sólo avisos con el mismo bloque se comparan: todo lo que tiene que coincidir exacto. */
export function twinBlockKey(advert: TwinAdvert): string | null {
  if (advert.bedrooms === null || !advert.area || !(advert.price > 0) || !advert.images.length) return null;
  return [plain(advert.department), advert.propertyType, advert.bedrooms, advert.currency, advert.price].join("|");
}

/** Mismos datos publicados. El precio es exacto a propósito: a ±3 % entraban dos pisos de Brusco. */
export function twinFactsAgree(a: TwinAdvert, b: TwinAdvert): boolean {
  if (twinBlockKey(a) !== twinBlockKey(b) || twinBlockKey(a) === null) return false;
  if (a.bathrooms !== null && b.bathrooms !== null && a.bathrooms !== b.bathrooms) return false;
  return Math.min(a.area!, b.area!) / Math.max(a.area!, b.area!) >= TWIN_AREA_RATIO;
}

/**
 * Una pista barata de que vale la pena bajar las fotos: título, anunciante, calle o punto. Sin esto
 * habría que mirar 303.000 fotos de avisos que sólo coinciden en ser "2 dormitorios a $ 30.000".
 */
export function twinHint(a: TwinAdvert, b: TwinAdvert): boolean {
  const x = profileOf(a);
  const y = profileOf(b);
  if (x.title && x.title === y.title) return true;
  if (x.seller && x.seller === y.seller) return true;
  for (const street of x.streets) if (y.streets.has(street)) return true;
  if (a.latitude !== null && a.longitude !== null && b.latitude !== null && b.longitude !== null) {
    const km = Math.hypot((a.latitude - b.latitude) * 111, (a.longitude - b.longitude) * 91);
    if (km <= HINT_PIN_KM) return true;
  }
  let shared = 0;
  for (const word of x.words) if (y.words.has(word)) shared++;
  return shared >= 3 && shared / (x.words.size + y.words.size - shared) >= 0.7;
}

/** Los pares que vale la pena mirar, sin una sola foto bajada. */
export function twinCandidates(adverts: readonly TwinAdvert[]): Array<[TwinAdvert, TwinAdvert]> {
  const blocks = new Map<string, TwinAdvert[]>();
  for (const advert of adverts) {
    const key = twinBlockKey(advert);
    if (!key) continue;
    const block = blocks.get(key);
    if (block) block.push(advert);
    else blocks.set(key, [advert]);
  }
  const pairs: Array<[TwinAdvert, TwinAdvert]> = [];
  for (const block of blocks.values()) {
    block.sort((a, b) => a.area! - b.area! || a.id.localeCompare(b.id));
    for (let i = 0; i < block.length; i++) {
      for (let j = i + 1; j < block.length && block[i]!.area! / block[j]!.area! >= TWIN_AREA_RATIO; j++) {
        const a = block[i]!;
        const b = block[j]!;
        if (a.key !== b.key && twinFactsAgree(a, b) && twinHint(a, b) && !twinUnitConflict(a, b)) pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

type Print = readonly [high: number, low: number];
const parsePrint = (print: string): Print => [Number.parseInt(print.slice(0, 8), 16) | 0, Number.parseInt(print.slice(8), 16) | 0];
const bitCount = (value: number): number => {
  let x = value - ((value >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
};
/** Bits distintos. Con enteros y no con `hamming`: acá se comparan millones de pares por corrida. */
const distance = (a: Print, b: Print): number => bitCount(a[0] ^ b[0]) + bitCount(a[1] ^ b[1]);
const near = (a: Print, b: Print): boolean => distance(a, b) <= TWIN_PHOTO_BITS;

/** Huella por URL de foto: vacía = ilegible para siempre; sin entrada = todavía no se bajó. */
export type PhotoPrints = ReadonlyMap<string, string>;

/** Una pared blanca o una placa lisa da casi todo ceros: esa huella coincide con cualquier otra. */
export const usablePrint = (print: string): boolean => {
  if (print.length !== 16) return false;
  const bits = distance(parsePrint(print), [0, 0]);
  return bits >= 8 && bits <= 56;
};

/**
 * Los avisos que muestran cada foto, buscables por parecido. Dos huellas a 4 bits o menos comparten
 * entera al menos una de cinco franjas de 12 a 13 bits: sólo se comparan las que coinciden en alguna.
 * Cada huella se guarda una vez y con dueños acotados, o un logo repetido en miles de avisos haría
 * que cada búsqueda los recorriera todos.
 */
class PhotoOwners {
  private readonly known = new Map<string, number>();
  private readonly owners: TwinAdvert[][] = [];
  /** Por franja, tres números por huella (posición y sus dos mitades): se recorren millones. */
  private readonly bands = new Map<number, number[]>();
  private static keys([high, low]: Print): number[] {
    const middle = ((high & 0x7f) << 6) | (low >>> 26);
    return [(high >>> 19) & 0x1fff, (high >>> 7) & 0xfff, middle, (low >>> 13) & 0x1fff, low & 0x1fff].map((value, band) => band * 0x2000 + value);
  }
  add(print: Print, advert: TwinAdvert): void {
    const id = `${print[0]}:${print[1]}`;
    const seen = this.known.get(id);
    if (seen !== undefined) {
      if (this.owners[seen]!.length <= MAX_PHOTO_OWNERS) this.owners[seen]!.push(advert);
      return;
    }
    const position = this.owners.push([advert]) - 1;
    this.known.set(id, position);
    for (const key of PhotoOwners.keys(print)) {
      const list = this.bands.get(key);
      if (list) list.push(position, print[0], print[1]);
      else this.bands.set(key, [position, print[0], print[1]]);
    }
  }
  /** Los avisos que muestran esta foto; deja de buscar al pasar `MAX_PHOTO_OWNERS`. */
  of(print: Print): TwinAdvert[] {
    const [high, low] = print;
    const found = new Set<TwinAdvert>();
    for (const key of PhotoOwners.keys(print)) {
      const list = this.bands.get(key) ?? [];
      for (let i = 0; i < list.length; i += 3) {
        if (bitCount(high ^ list[i + 1]!) + bitCount(low ^ list[i + 2]!) > TWIN_PHOTO_BITS) continue;
        for (const owner of this.owners[list[i]!]!) found.add(owner);
        if (found.size > MAX_PHOTO_OWNERS) return [...found];
      }
    }
    return [...found];
  }
}

/** Las fotos de un aviso ya leídas: todas, y las que son sólo suyas (sin las del edificio). */
interface AdvertPhotos {
  all: Print[];
  own: Print[];
  complete: boolean;
  /** Parte de las fotos publicadas que no se pudo leer. */
  unreadable: number;
}
export type TwinPhotos = ReadonlyMap<string, AdvertPhotos>;

/**
 * Las fotos de cada aviso, sin las del edificio: las que aparecen en dos avisos que no pueden ser la
 * misma unidad, porque nombran unidades distintas o publican otra cantidad de dormitorios. Recibe
 * TODOS los avisos y no sólo los que forman par: el que delata una foto del edificio suele ser el
 * que ya se descartó.
 */
export function twinPhotos(adverts: readonly TwinAdvert[], prints: PhotoPrints): Map<string, AdvertPhotos> {
  const photos = new Map<string, AdvertPhotos>();
  const index = new PhotoOwners();
  for (const advert of adverts) {
    const all: Print[] = [];
    let unreadable = 0;
    for (const url of advert.images) {
      const text = prints.get(url);
      if (text === "") unreadable++;
      if (!text || !usablePrint(text)) continue;
      const print = parsePrint(text);
      if (!all.some(other => near(other, print))) all.push(print);
    }
    for (const print of all) index.add(print, advert);
    photos.set(advert.id, { all, own: all, complete: advert.images.every(url => prints.has(url)), unreadable: unreadable / Math.max(1, advert.images.length) });
  }
  const verdicts = new Map<string, boolean>();
  const ofBuilding = (print: Print): boolean => {
    const key = `${print[0]}:${print[1]}`;
    const known = verdicts.get(key);
    if (known !== undefined) return known;
    const owners = index.of(print);
    const result = owners.length > MAX_PHOTO_OWNERS || owners.some((a, i) =>
      owners.slice(i + 1).some(b => (a.bedrooms !== null && b.bedrooms !== null && a.bedrooms !== b.bedrooms) || twinUnitConflict(a, b)),
    );
    verdicts.set(key, result);
    return result;
  };
  for (const entry of photos.values()) entry.own = entry.all.filter(print => !ofBuilding(print));
  return photos;
}

/** La puerta o la esquina, sin la unidad: "Rivera 3051 apto 501" es "rivera 3051". */
function buildingAddress(address: string): string | null {
  const text = plain(address).replace(/\b(?:av|avda|avenida|bv|bvar|bulevar|boulevard|calle|dr|doctor|gral|general)\b/g, " ").replace(/\s+/g, " ").trim();
  const door = /^(.*?[a-z]{3}.*?)\s(\d{3,5})\b/.exec(text);
  if (door) return Number(door[2]) % 100 === 0 ? null : `${door[1]} ${door[2]}`;
  const corner = text.split(/\s(?:y|e|esq|esquina|casi)\s/).filter(Boolean);
  return corner.length > 1 ? corner.slice(0, 2).sort().join(" y ") : null;
}

/**
 * Avisos de un edificio donde se publican varias viviendas parecidas: en la misma puerta, esquina o
 * pin hay otra con otro número de unidad, y si no son casas también con otro precio o cantidad de
 * dormitorios. Ahí la galería repetida no dice cuál es cuál. No necesita ninguna foto, así que vale
 * desde la primera corrida, cuando todavía no se bajaron las que delatarían la foto del edificio.
 */
export function twinSharedBuildings(adverts: readonly TwinAdvert[]): Set<string> {
  const places = new Map<string, TwinAdvert[]>();
  for (const advert of adverts) {
    const keys: string[] = [];
    const address = buildingAddress(advert.address);
    if (address) keys.push(`a|${address}`);
    if (advert.latitude !== null && advert.longitude !== null) keys.push(`p|${advert.latitude.toFixed(4)}|${advert.longitude.toFixed(4)}`);
    for (const key of keys) {
      const place = `${plain(advert.department)}|${advert.propertyType}|${key}`;
      const list = places.get(place);
      if (list) list.push(advert);
      else places.set(place, [advert]);
    }
  }
  const shared = new Set<string>();
  for (const [place, list] of places) {
    if (list.length < 2) continue;
    const several = (value: (advert: TwinAdvert) => unknown) => new Set(list.map(value)).size > 1;
    const mixed = !place.includes("|casa|") && (several(a => a.bedrooms) || several(a => `${a.currency} ${a.price}`));
    if (mixed || list.some((a, i) => list.slice(i + 1).some(b => twinUnitConflict(a, b)))) for (const advert of list) shared.add(advert.id);
  }
  return shared;
}

/** `same`: prueba suficiente. `possible`: se parecen, y no alcanza para afirmarlo. */
export interface TwinVerdict {
  level: "same" | "possible" | "different" | "pending";
  reason: string;
  matched: number;
  /** Parte de la galería más chica que coincide, 0 a 1. */
  share: number;
}

const specificTitle = (title: string, place: string): boolean => {
  const own = new Set(plain(place).split(" "));
  return title.split(" ").some(word => word.length > 2 && !GENERIC_TITLE_WORDS.has(word) && !own.has(word) && !/^\d/.test(word));
};

/** El único "possible" que se decide sin mirar fotos y que igual vale la pena medir (`twinGroups`). */
const FEW_PHOTOS = "pocas fotos publicadas para probarlo";

const verdict = (level: TwinVerdict["level"], reason: string, matched = 0, share = 0): TwinVerdict => ({ level, reason, matched, share });

/** Sin ser una casa suelta, puede haber otra unidad igual que ningún aviso nombra. */
const isOneOfMany = (advert: TwinAdvert): boolean => advert.propertyType !== "casa" || BUILDING_TITLE.test(profileOf(advert).title);

/** Los dos caminos que prueban un par, según lo que publica. Sin ninguno no hay foto que alcance. */
interface Proof { gallery: { photos: number; share: number } | null; cover: "portada y título en otro portal" | "republicado" | null }

function proofFor(a: TwinAdvert, b: TwinAdvert, sharedBuildings: ReadonlySet<string>): Proof | TwinVerdict {
  if (!twinFactsAgree(a, b)) return verdict("different", "los datos no coinciden");
  if (twinUnitConflict(a, b)) return verdict("different", "nombran unidades distintas");
  if (offersSeveralUnits(a) || offersSeveralUnits(b)) return verdict("possible", "un aviso ofrece varias unidades");
  const named = sameNamedUnit(a, b);
  if (!named && (sharedBuildings.has(a.id) || sharedBuildings.has(b.id))) return verdict("possible", "el edificio publica otras unidades");

  const x = profileOf(a);
  const y = profileOf(b);
  const oneOfMany = isOneOfMany(a) || isOneOfMany(b);
  const strict = a.source === b.source && (!x.seller || !y.seller || x.seller === y.seller);
  if (strict && oneOfMany && !named) return verdict("possible", "mismo anunciante, sin número de unidad");

  // La unidad siguiente, publicada en otro portal cuando ya se alquiló la anterior.
  if (oneOfMany && !named && (a.lastSeen < b.firstSeen || b.lastSeen < a.firstSeen)) return verdict("possible", "nunca se publicaron a la vez");

  const wanted = strict ? { photos: TWIN_SAME_SELLER_MIN_PHOTOS, share: TWIN_SAME_SELLER_MIN_SHARE } : { photos: TWIN_MIN_PHOTOS, share: TWIN_MIN_SHARE };
  const gallery = Math.min(a.images.length, b.images.length) >= wanted.photos ? wanted : null;

  // Con una sola foto, sólo casas: la portada de un apartamento suele ser la fachada, y la inmobiliaria
  // publica con ella la unidad siguiente cuando alquila la anterior.
  let cover: Proof["cover"] = null;
  if (!oneOfMany && x.title === y.title && specificTitle(x.title, `${a.neighborhood} ${a.department} ${b.neighborhood}`)) {
    const [older, newer] = a.firstSeen <= b.firstSeen ? [a, b] : [b, a];
    // La mitad de Mercado Libre tiene sólo la portada. En otro portal, esa portada dentro de la
    // galería, el mismo título propio y todos los datos iguales son la misma publicación.
    if (a.source !== b.source) cover = isCoverOnly(a) !== isCoverOnly(b) && Math.max(a.images.length, b.images.length) >= TWIN_MIN_PHOTOS ? "portada y título en otro portal" : null;
    // Republicado en el mismo portal: uno dejó de verse cuando apareció el otro.
    else if ((isCoverOnly(a) || isCoverOnly(b)) && older.lastSeen <= newer.firstSeen && older.firstSeen < newer.firstSeen) cover = "republicado";
  }
  return gallery || cover ? { gallery, cover } : verdict("possible", FEW_PHOTOS);
}

/** El par se puede llegar a probar con sus fotos: sólo esas vale la pena bajar. */
export const twinProvable = (a: TwinAdvert, b: TwinAdvert, sharedBuildings: ReadonlySet<string>): boolean => !("level" in proofFor(a, b, sharedBuildings));

export function twinVerdict(a: TwinAdvert, b: TwinAdvert, photos: TwinPhotos, sharedBuildings: ReadonlySet<string>): TwinVerdict {
  const proof = proofFor(a, b, sharedBuildings);
  const few = "level" in proof && proof.reason === FEW_PHOTOS;
  if ("level" in proof && !few) return proof;
  const photosA = photos.get(a.id);
  const photosB = photos.get(b.id);
  if (!photosA?.complete || !photosB?.complete) return "level" in proof ? proof : verdict("pending", "faltan fotos por mirar");
  const [small, large] = photosA.own.length <= photosB.own.length ? [photosA.own, photosB.own] : [photosB.own, photosA.own];
  if (!small.length && !("level" in proof)) return verdict(photosA.all.length && photosB.all.length ? "possible" : "different", "sólo fotos del edificio o sin fotos legibles");
  const matched = small.filter(print => large.some(other => near(print, other))).length;
  const share = small.length ? matched / small.length : 0;
  if ("level" in proof) return { ...proof, matched, share };
  if (!matched) return verdict("different", "ninguna foto en común");
  if (Math.max(photosA.unreadable, photosB.unreadable) > MAX_UNREADABLE) return verdict("possible", "demasiadas fotos ilegibles", matched, share);
  if (proof.gallery && matched >= proof.gallery.photos && share >= proof.gallery.share) return verdict("same", "galería", matched, share);
  if (proof.cover && share === 1 && (proof.cover === "republicado" || large.length >= TWIN_MIN_PHOTOS)) return verdict("same", proof.cover, matched, share);
  return verdict("possible", share >= 0.5 ? "fotos en común, sin prueba suficiente" : "alguna foto en común", matched, share);
}

/** Por fotos PUBLICADAS y no por leídas: una galería que no se pudo leer no es una portada. */
const isCoverOnly = (advert: TwinAdvert): boolean => advert.images.length <= TWIN_COVER_ONLY;

export interface TwinEdge { a: string; b: string; verdict: TwinVerdict }
export interface TwinGroup { ids: string[]; keys: string[]; reasons: string[] }

/**
 * Los grupos: unión por pares probados, con dos frenos para que un aviso no haga de puente.
 *   * Nadie entra si contradice en datos o unidad a ALGUNO del grupo, ni si los dos tienen galería y
 *     entre ellos no está probado que sean la misma. Dos galerías iguales y cortas (Mercado Libre
 *     con sus cinco fotos) no llegan a probarse solas, y tampoco se contradicen: no separan.
 *   * El aviso que coincide con dos que no están probados entre sí no se une a ninguno: es a lo sumo
 *     uno de los dos, y no se sabe cuál.
 */
export function twinGroups(adverts: ReadonlyMap<string, TwinAdvert>, edges: readonly TwinEdge[]): TwinGroup[] {
  const strength = (edge: TwinEdge) => (edge.verdict.reason === "galería" ? 100 : 0) + edge.verdict.matched;
  const all = edges.filter(edge => edge.verdict.level === "same");
  const partners = new Map<string, Set<string>>();
  for (const { a, b } of all) for (const [from, to] of [[a, b], [b, a]] as const) partners.set(from, (partners.get(from) ?? new Set()).add(to));
  const alike = new Set<string>();
  for (const { a, b, verdict } of edges)
    if (verdict.reason === FEW_PHOTOS && verdict.matched > TWIN_COVER_ONLY && verdict.share >= TWIN_SAME_SELLER_MIN_SHARE) alike.add(`${a}|${b}`).add(`${b}|${a}`);
  const apart = (i: string, j: string): boolean => {
    const a = adverts.get(i)!;
    const b = adverts.get(j)!;
    if (!twinFactsAgree(a, b) || twinUnitConflict(a, b)) return true;
    return !isCoverOnly(a) && !isCoverOnly(b) && !partners.get(i)?.has(j) && !alike.has(`${i}|${j}`);
  };
  const bridges = new Set<string>();
  for (const [id, set] of partners) {
    const list = [...set];
    if (list.some((i, n) => list.slice(n + 1).some(j => apart(i, j)))) bridges.add(id);
  }
  const proven = all
    .filter(edge => !bridges.has(edge.a) && !bridges.has(edge.b))
    .sort((x, y) => strength(y) - strength(x) || x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
  const groupOf = new Map<string, Set<string>>();
  const reasons = new Map<Set<string>, Set<string>>();
  for (const edge of proven) {
    const left = groupOf.get(edge.a) ?? new Set([edge.a]);
    const right = groupOf.get(edge.b) ?? new Set([edge.b]);
    if (left !== right && [...left].some(i => [...right].some(j => apart(i, j)))) continue;
    const merged = left === right ? left : new Set([...left, ...right]);
    const why = new Set([...(reasons.get(left) ?? []), ...(reasons.get(right) ?? []), edge.verdict.reason]);
    reasons.set(merged, why);
    for (const id of merged) groupOf.set(id, merged);
  }
  return unique([...groupOf.values()])
    .map(group => {
      const ids = [...group].sort();
      return { ids, keys: unique(ids.map(id => adverts.get(id)!.key)).sort(), reasons: [...(reasons.get(group) ?? [])].sort() };
    })
    .sort((x, y) => y.ids.length - x.ids.length || x.ids[0]!.localeCompare(y.ids[0]!));
}

/**
 * Las fotos que faltan, en el orden que decide más pares antes: primero las de los pares a los que
 * les faltan menos. Un par con una foto que falló y espera su reintento (`waiting`) no se puede
 * terminar hoy, así que no ocupa lugar; los reintentos (`retrying`) van al final.
 */
export function photoQueue(
  pairs: ReadonlyArray<readonly [TwinAdvert, TwinAdvert]>,
  prints: PhotoPrints,
  waiting: ReadonlySet<string> = new Set(),
  retrying: ReadonlySet<string> = new Set(),
): string[] {
  const missing = pairs
    .map(pair => unique(pair.flatMap(advert => advert.images)).filter(url => !prints.has(url)))
    .filter(list => list.length && !list.some(url => waiting.has(url)))
    .map(list => ({ list, retry: list.some(url => retrying.has(url)) }))
    .sort((a, b) => Number(a.retry) - Number(b.retry) || a.list.length - b.list.length);
  return unique(missing.flatMap(({ list }) => list));
}

/** Avisos parecidos que se miran por cada par probado antes de darlo por bueno. */
const MAX_WITNESSES = 10;
/** Una palabra en más avisos que esto es una avenida o un barrio, no un edificio. */
const MAX_WORD_ADVERTS = 150;

/**
 * Los avisos que podrían desmentir un par ya probado: comparten nombre propio o calle, y no forman par
 * porque nombran una unidad o tienen otro precio o cantidad de dormitorios. Si muestran las mismas
 * fotos, esas fotos son del edificio. Sin mirarlos, "ninguno lo desmiente" no querría decir nada. Una
 * casa suelta no los necesita.
 */
export function twinWitnesses(all: ReadonlyArray<readonly [TwinAdvert, TwinAdvert]>, adverts: readonly TwinAdvert[]): TwinAdvert[] {
  const proven = all.filter(([a, b]) => isOneOfMany(a) || isOneOfMany(b));
  const words = (advert: TwinAdvert): string[] => {
    const place = new Set(plain(`${advert.neighborhood} ${advert.department}`).split(" "));
    const { words: title, streets } = profileOf(advert);
    return unique([...title, ...streets]).filter(word => !/^\d/.test(word) && !GENERIC_TITLE_WORDS.has(word) && !place.has(word));
  };
  const kind = (advert: TwinAdvert) => `${plain(advert.department)}|${advert.propertyType}`;
  const wanted = new Set(proven.flatMap(pair => pair.flatMap(advert => words(advert).map(word => `${kind(advert)}|${word}`))));
  const byWord = new Map<string, TwinAdvert[]>();
  for (const advert of adverts) {
    for (const word of words(advert)) {
      const key = `${kind(advert)}|${word}`;
      if (!wanted.has(key)) continue;
      const list = byWord.get(key);
      if (list) list.push(advert);
      else byWord.set(key, [advert]);
    }
  }
  const witnesses = new Set<TwinAdvert>();
  for (const [a, b] of proven) {
    const own = unique([...words(a), ...words(b)]);
    const score = new Map<TwinAdvert, number>();
    // Una palabra rara ("nostrum") señala mejor el edificio que una calle con cientos de avisos.
    for (const word of own) {
      const list = byWord.get(`${kind(a)}|${word}`) ?? [];
      if (list.length > MAX_WORD_ADVERTS) continue;
      for (const other of list) if (other !== a && other !== b) score.set(other, (score.get(other) ?? 0) + 1 / list.length);
    }
    [...score]
      .filter(([other]) => other.bedrooms !== a.bedrooms || other.price !== a.price || labelledUnits(other).size > 0 || titleNumbers(other).size > 0)
      .sort((x, y) => y[1] - x[1] || x[0].id.localeCompare(y[0].id))
      .slice(0, MAX_WITNESSES)
      .forEach(([other]) => witnesses.add(other));
  }
  return [...witnesses];
}
