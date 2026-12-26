// What a container advert says about itself, from its title (and the description, when there is one).
//
// Every rule here comes from real titles read on 26/12/2026 (Mercado Libre and Marketplace); they are
// the fixtures of tests/contenedores/specs.test.ts. Two of them shape the file: the trade writes the
// size in feet OR in metres ("40 pies" and "12 mts" are the same box), and a title names what the box
// COULD be ("ideal para casa u oficina") as often as what it is.
import { norm } from "../equipar/classify";
import type { ContenedorFeet, ContenedorFicha, ContenedorKind, ContenedorOp, ContenedorUse } from "./types";

/** The word itself, with the misspellings sellers publish ("contendores", "conteiner"). */
export const CONTENEDOR = /\b(contenedor(?:es)?|contendor(?:es)?|container(?:s|es)?|conteiner(?:s|es)?|contaniers?)\b/;

/** "36m²" and "36 m2" have to read the same; `norm` alone would drop the superscript. */
export const flat = (text: string): string => norm(text.replace(/²/g, "2").replace(/[´’‘]/g, "'"));

/**
 * Things called "contenedor" that are not one, and properties that merely HAVE one. The second half is
 * what the property categories return for the word: a warehouse with room for containers, a farm with
 * a container on it, a house of isopanel "y 1 contenedor de 20".
 */
const NOT_A_CONTAINER = new RegExp(
  [
    /\b(basura|basurero|residuos|reciclaje|papelera|tacho|organizador(?:es)?|canasto|cesto|juguete|juguetes|lego|hermetico|hermeticos|tupper|tuppers|cosmetico|cosmeticos|macetero|macetas?|lentes|lentillas|silicona|bebe|mascotas?|comida|alimentos?|volqueta|volquetas|escala 1|miniatura|sticker|candado|candados|cerradura|patas|ruedas para|repuestos?)\b/,
    /\b(?:tipo|estilo|simil) (?:contenedor|container|conteiner)\b/,
    /\b(?:entrada|ingreso|acceso|carga|descarga|playa|maniobra|movimiento|deposito) (?:de |para |y descarga de )?(?:camiones y )?(?:contenedores|containers)\b/,
    /\b(?:para|camiones y|camiones con|recibe|permite) (?:contenedores|containers)\b/,
    /\b(?:casa|casas|chacra|campo|terreno|lote|galpon|local|apartamento|vivienda|cabana|deposito|parrillero|garage|garaje)\b[^+]*?(?: y| con| mas| e|,| \+) ?(?:un |una |1 |2 |dos |gran )?(?:contenedor|container|conteiner)(?:es|s)?\b(?! (?:vivienda|casa|habitable|reciclad))/,
    /\b(?:contenedor|container) (?:como )?(?:construccion )?anexa?\b/,
    /\b(?:por dia|por noche|por noches|x dia|x noche|temporada|turistico|turistica|airbnb|vacacional|fin de semana|huespedes)\b/,
    /\b(?:compro|busco|necesito|permuto|permuta)\b/,
  ]
    .map((part) => part.source)
    .join("|")
);

export const isContainerAdvert = (title: string): boolean => {
  const text = flat(title);
  return CONTENEDOR.test(text) && !NOT_A_CONTAINER.test(text);
};

/** What the box could become is not what it is: everything after "ideal para…" goes before reading the kind. */
const withoutPurpose = (text: string): string =>
  text
    .replace(/\b(?:ideal|ideales|apto|aptos|sirve|sirven|perfecto|excelente|especial|pronto) (?:para|p)\b.*$/, "")
    .replace(/\bpara (?:hacer|armar|construir|transformar|reciclar|convertir|modificar|tu|su|usar)\b.*$/, "")
    .trim();

const REFRIGERADO = /\b(refrigerad[oa]s?|reefers?|termic[oa]s?|frigorific[oa]s?|camaras? (?:de )?frio|isotermic[oa]s?)\b/;
const CASA =
  /\b(casas?|casitas?|viviendas?|cabanas?|monoambientes?|mono ambientes?|loft|hogar|habitables?|apartamentos?|apto|dormitorios?|dorm|dorms|tiny house|residencia|dos plantas)\b/;
const MODULO =
  /\b(oficinas?|modulos?|modular|obradore?s?|locale?s?|comercio|comercial|negocio|banos?|sanitarios?|vestuarios?|barbacoas?|parrillero|comedor|garitas?|casetas?|consultorio|barberia|peluqueria|cafeteria|kiosco|quiosco|food|stand|taller|gimnasio|reformad[oa]s?|modificad[oa]s?|adaptad[oa]s?|acondicionad[oa]s?|equipad[oa]s?|habitacional(?:es)?|piscinas?)\b/;

export function kindOf(title: string, bedrooms: number | null = null): ContenedorKind {
  const text = withoutPurpose(flat(title));
  if (CASA.test(text)) return "casa";
  if (REFRIGERADO.test(text)) return "refrigerado";
  if (MODULO.test(text)) return "modulo";
  return bedrooms !== null && bedrooms > 0 ? "casa" : "maritimo";
}

/**
 * Mercado Libre files a property advert under its operation, and that beats the title: "Oficinas En
 * Contendores 20 Y 40 Pies" at US$ 250 sits in "Otros inmuebles · Alquiler", so it is a monthly rent.
 * `null` = the category says it is not one of ours (holiday rentals).
 */
const ML_OPERATION: Readonly<Record<string, ContenedorOp | null>> = {
  MLU6396: "venta", MLU1468: "venta", MLU455468: "venta", MLU50635: "venta",
  MLU6395: "alquiler", MLU1467: "alquiler", MLU1473: "alquiler", MLU455467: "alquiler", MLU50634: "alquiler", MLU1482: "alquiler",
  MLU6394: null, MLU6393: null,
};

/** Under this many dollars a box is being rented by the month, not sold: the cheapest sale read was US$ 1.000. */
const RENT_LOOKS_LIKE_USD = 600;

/** `null` = drop the advert. `priceUsd` only breaks the tie of a title that offers both. */
export function operationOf(title: string, mlCategory: string | null, priceUsd: number): ContenedorOp | null {
  if (mlCategory && mlCategory in ML_OPERATION) return ML_OPERATION[mlCategory]!;
  const text = flat(title);
  const rent = /\b(alquil\w*|arriend\w*|arrendamiento|renta|por mes|mensual(?:es)?)\b/.test(text);
  const sale = /\b(vend\w*|venta|ventas|compra)\b/.test(text);
  if (rent && sale) return priceUsd < RENT_LOOKS_LIKE_USD ? "alquiler" : "venta";
  return rent ? "alquiler" : "venta";
}

const FEET_UNIT = `(?:pies?\\b|ft\\b|feet\\b|'|hc\\b|hq\\b|high ?cube\\b)`;
const FEET = new RegExp(`\\b(10|20|40|45) ?${FEET_UNIT}`, "g");
/** "20 y 40 pies": two sizes in one advert, so it has none of its own. */
const TWO_SIZES = new RegExp(`\\b(10|20|40|45) ?(?:pies? ?)?(?:y|o|u|e|-|,|a) ?(?:de )?(10|20|40|45) ?${FEET_UNIT}`);
/** "12 mts", "6 metros", "12x2,44": the length in metres. Never square metres. */
const METRES = /\b(3|6|12)(?:[.,]\d{1,2})? ?(?:(?:m|mt|mts|metros|metro)\b(?! ?(?:2\b|cuadrados))|x ?2[.,]\d)/;
const METRES_TO_FEET: Readonly<Record<string, ContenedorFeet>> = { "3": 10, "6": 20, "12": 40 };

export function feetOf(title: string): ContenedorFeet | null {
  const text = flat(title);
  const two = TWO_SIZES.exec(text);
  if (two && two[1] !== two[2]) return null;
  const sizes = new Set([...text.matchAll(FEET)].map((match) => Number(match[1]) as ContenedorFeet));
  if (sizes.size === 1) return [...sizes][0]!;
  if (sizes.size > 1) return null;
  const metres = METRES.exec(text);
  return metres ? METRES_TO_FEET[metres[1]!]! : null;
}

const NUMBER_WORDS: Readonly<Record<string, number>> = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4 };
const numberOf = (word: string): number => NUMBER_WORDS[word] ?? Number(word);
const COUNT = "(\\d|un|una|uno|dos|tres|cuatro)";

export function modulesOf(title: string): number | null {
  const text = flat(title);
  const match = new RegExp(`\\b${COUNT} (?:contenedores|containers|conteiners|conteineres|modulos)\\b`).exec(text);
  const count = match ? numberOf(match[1]!) : /\bdoble (?:contenedor|container|modulo)\b|\b(?:contenedor|container) doble\b/.test(text) ? 2 : null;
  return count && count >= 1 && count <= 9 ? count : null;
}

export function m2Of(title: string): number | null {
  const match = /\b(\d{1,3}(?:[.,]\d{1,2})?) ?(?:m2|mt2|mts2|mtrs2|(?:m|mts|metros) ?(?:2\b|cuadrados))/.exec(flat(title));
  const value = match ? Number(match[1]!.replace(",", ".")) : NaN;
  return value >= 6 && value <= 400 ? value : null;
}

export function bedroomsOf(title: string): number | null {
  const text = flat(title);
  const match = new RegExp(`\\b${COUNT} ?(?:dormitorios?|dorms?|dor|habitacion(?:es)?|cuartos?)\\b`).exec(text);
  if (match) return numberOf(match[1]!);
  return /\b(?:mono ?ambientes?|loft)\b/.test(text) ? 0 : null;
}

const USES: ReadonlyArray<readonly [ContenedorUse, RegExp]> = [
  ["oficina", /\boficinas?\b/],
  ["local", /\b(locale?s?|comercio|comercial|negocio|cafeteria|kiosco|quiosco|food|stand|barberia|peluqueria)\b/],
  ["bano", /\b(banos?|sanitarios?)\b/],
  ["vestuario", /\bvestuarios?\b/],
  ["barbacoa", /\b(barbacoas?|parrillero)\b/],
  ["deposito", /\b(depositos?|guardar|almacen(?:aje|amiento)?|herramientas)\b/],
  ["obrador", /\b(obradore?s?|obra|comedor|garitas?|casetas?)\b/],
];

const NO_LAND =
  /\b(sin terreno|no incluye (?:el )?terreno|en (?:tu|su) terreno|para (?:tu|su) terreno|a retirar|para (?:llevar|retirar|trasladar)|trasladables?|movil|entrega inmediata|llave en mano|puest[oa] en|flete|envio)\b/;
const WITH_LAND = /\b(terreno|terrenos|lote|solar|predio|padron|chacra|campo|hectareas?|ha|a (?:pasos|metros|cuadras) de(?:l)? (?:la )?(?:playa|mar|rambla))\b/;

export function landOf(title: string): boolean | null {
  const text = flat(title);
  if (NO_LAND.test(text)) return false;
  return WITH_LAND.test(text) ? true : null;
}

/** `description` only ever adds what the advert states; the kind and the operation never come from it. */
export function readFicha(title: string, description = ""): ContenedorFicha {
  const text = flat(title);
  const all = `${text} ${flat(description)}`;
  const land = landOf(title);
  const m2 = m2Of(title);
  const oneTrip = /\bone ?trip\b|\bun solo viaje\b/.test(all);
  const used = /\b(usad[oa]s?|de ocasion|segunda mano|reacondicionad[oa]s?)\b/.test(text);
  const isNew = oneTrip || /\b(nuev[oa]s?|a estrenar|0 ?km|cero kilometro|sin uso)\b/.test(text);
  return {
    feet: feetOf(title),
    modules: modulesOf(title),
    highCube: /\b(high ?cubes?|hc|hq|h ?c)\b/.test(all),
    // "Nuevos y usados" sells both: the advert has no state of its own.
    state: isNew === used ? null : isNew ? "nuevo" : "usado",
    oneTrip,
    // A plot's surface is not the home's ("Terreno de 515 m2 con casa contenedor").
    m2: land && m2 !== null && m2 > 200 ? null : m2,
    bedrooms: bedroomsOf(title),
    bathrooms: /\b(?:con|y|1|un) bano\b/.test(all) ? 1 : /\b(?:2|dos) banos\b/.test(all) ? 2 : null,
    uses: USES.filter(([, test]) => test.test(text)).map(([use]) => use),
    insulated: /\b(aislad[oa]s?|aislacion|aislamiento|poliuretano|isopanel|lana de (?:vidrio|roca))\b/.test(all),
    equipped: /\b(equipad[oa]s?|amueblad[oa]s?|amoblad[oa]s?|con (?:cocina|muebles|aire))\b/.test(all),
    financing: /\b(financi\w*|fianacia\w*|cuotas|prestamo bancario)\b/.test(all),
    delivery: /\b(flete incluido|envio (?:incluido|gratis)|entrega (?:incluida|en todo el pais)|con (?:flete|traslado|envio)|traslado incluido)\b/.test(all),
    unfinished: /\b(sin terminar|a terminar|para terminar|inconcluso|semi ?terminad[oa]|a reciclar|obra gris)\b/.test(all),
    land,
  };
}
