// What a container advert says about itself, from its title (and the description, when there is one).
//
// Every rule here comes from real titles read on 26/12/2026 (Mercado Libre and Marketplace); they are
// the fixtures of tests/contenedores/specs.test.ts. Two of them shape the file: the trade writes the
// size in feet OR in metres ("40 pies" and "12 mts" are the same box), and a title names what the box
// COULD be ("ideal para casa u oficina") as often as what it is.
import { norm } from "../equipar/classify";
import { neighborhoodsListedIn } from "../rentals/neighborhoods";
import { DEPARTMENTS } from "../rentals/normalize";
import { takenStatus } from "../rentals/sources/social/caption";
import localities from "../terrenos/localities.json";
import type { ContenedorFeet, ContenedorFicha, ContenedorKind, ContenedorOp, ContenedorUse } from "./types";

/** The word itself, with the misspellings sellers publish ("contendores", "conteiner"). */
export const CONTENEDOR = /\b(contenedor(?:es)?|contendor(?:es)?|container(?:s|es)?|conteiner(?:s|es)?|contaniers?)\b/;

/** "36m²" and "36 m2" have to read the same, and "20/40 pies" is two sizes: `norm` alone would drop both signs. */
export const flat = (text: string): string =>
  norm(text.replace(/²/g, "2").replace(/[´’‘]/g, "'").replace(/×/g, "x").replace(/(\d)\s*\/\s*(?=\d)/g, "$1 o "));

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
    // What carries a box or goes on one: "Semirremolque porta contenedor", "Escalera para contenedor".
    /\bporta[ -]?(?:contenedor|container)|^(?:(?!contenedor|contendor|container|conteiner).)*\b(?:semi ?r?remolque|remolque|chasis|trailer|zorra)\b/,
    /^(?:(?!contenedor|contendor|container|conteiner).)*\bpara (?:un )?(?:contenedor|container|conteiner)\b/,
    /\b(?:casa|casas|chacra|campo|terreno|lote|galpon|local|apartamento|vivienda|cabana|deposito|parrillero|garage|garaje)\b(?:(?!contenedor|container|conteiner).)*?(?: y| con| mas| e|,| \+) ?(?:un |una |1 |2 |dos |gran )?(?!(?<=\b(?:casa|vivienda|cabana)s? con )(?:contenedores|containers))(?<!\b(?:hech|construid|armad)[oa]s? con (?:un |una |1 |2 |dos |gran )?)(?:contenedor|container|conteiner)(?:es|s)?\b(?! (?:vivienda|casa|habitable|reciclad))/,
    /\b(?:contenedor|container) (?:como )?(?:construccion )?anexa?\b/,
    /\b(?:por dia|por noche|por noches|x dia|x noche|temporada|turistico|turistica|airbnb|vacacional|fin de semana|huespedes)\b/,
    /\b(?:compro|busco|necesito)\b|\bpermut\w* .*\bpor (?:un )?(?:contenedor|container)/,
  ]
    .map((part) => part.source)
    .join("|")
);

/** "Campo de invernada 72 has… Contenedor, pozo": land is what is sold, unless a home made of one stands on it. */
const IS_LAND = /^(?:vendo |venta de |venta |en venta )?(?:campo|chacra|estancia|terreno|lote|fraccion)\b|\b\d+ ?(?:has?|hectareas?)\b/;
const HOME_OF_ONE = /\b(?:casas?|casitas?|viviendas?|cabanas?|monoambiente) (?:(?:de|en|con|hecha con|hecha en) )?(?:un |2 |dos )?(?:contenedor|contendor|container|conteiner)/;

export const isContainerAdvert = (title: string): boolean => {
  const text = flat(title);
  return CONTENEDOR.test(text) && !NOT_A_CONTAINER.test(text) && (!IS_LAND.test(text) || HOME_OF_ONE.test(text));
};

/** The title itself says it is gone: "VENDIDO", "alquilada". Not "más de 100 vendidas", nor a sale with a tenant inside. */
export const isTaken = (title: string): boolean => {
  const text = flat(title);
  if (/(?<!\d )\bvendid[oa]s?\b/.test(text)) return true;
  return !/\d vendid[oa]s\b|\b(?:con renta|renta asegurada)\b/.test(text) && takenStatus(title) !== null;
};

/**
 * What the box could become is not what it is: everything after "ideal para…" goes before reading the
 * kind. A title that OPENS with it ("Ideal para playa! Casa contenedor") keeps all its words.
 */
const withoutPurpose = (text: string): string => {
  const cut = text
    .replace(/\bideal(?:es)?\b.*$/, "")
    .replace(/\b(?:apto|aptos|sirve|sirven|perfecto|excelente|especial|pronto) (?:para|p)\b.*$/, "")
    .replace(/\bpara (?:hacer|armar|construir|transformar|reciclar|convertir|modificar|tu|su|usar)\b.*$/, "")
    .trim();
  return CONTENEDOR.test(cut) ? cut : text;
};

// "Oficina con aislación térmica" is insulation, not a cold box.
const REFRIGERADO = /\b(refrigerad[oa]s?|reefers?|(?<!\b(?:aislacion|aislamiento|aislante|proteccion|panel|paneles|confort) )termic[oa]s?|frigorific[oa]s?|camaras? (?:de )?frio|isotermic[oa]s?)\b/;
const CASA =
  /\b(casas?|casitas?|viviendas?|cabanas?|monoambientes?|mono ambientes?|loft|hogar|habitables?|apartamentos?|apto(?! (?:para|p|expo\w*|carga|marit\w*|transporte|uso|viaj\w*)\b)|dormito\w*|dorm|dorms|tiny house|residencia|dos plantas)\b/;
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
/** Houses and apartments for rent: "Alquiler de contenedor a pasos de Giannattasio" is a home, whatever it is called. */
export const ML_HOME_RENTALS: ReadonlySet<string> = new Set(["MLU1467", "MLU1473"]);

/** Under this many dollars a box is being rented by the month, not sold: the cheapest sale read was US$ 1.000. */
const RENT_LOOKS_LIKE_USD = 600;

/** `null` = drop the advert. `priceUsd` only breaks the tie of a title that offers both. */
export function operationOf(title: string, mlCategory: string | null, priceUsd: number): ContenedorOp | null {
  if (mlCategory && mlCategory in ML_OPERATION) return ML_OPERATION[mlCategory]!;
  // "Cuotas mensuales" is how a sale is paid, and "ideal para renta" what the buyer could do with it.
  const text = flat(title).replace(/\b(?:cuotas?|financiacion|pagos?)(?: \w+)? mensual(?:es)?\b/g, "cuotas")
    // "Dejá de pagar alquiler" sells a home.
    .replace(/\b(?:dej\w+ de|no|basta de|chau|adios) (?:pag\w+ )?(?:mas )?(?:al |el )?alquiler(?:es)?\b/g, " ");
  const rent = /\b(alquilo|alquila|alquilamos|en alquiler)\b/.test(text) || /\b(alquil\w*|arriend\w*|arrendamiento|renta|por mes|mensual(?:es)?)\b/.test(withoutPurpose(text));
  const sale = /\b(vend\w*|venta|ventas|compra)\b/.test(text);
  if (rent && sale) return priceUsd < RENT_LOOKS_LIKE_USD ? "alquiler" : "venta";
  return rent ? "alquiler" : "venta";
}

const FEET_UNIT = `(?:pies?\\b|ft\\b|feet\\b|'|hc\\b|hq\\b|high ?cube\\b)`;
const FEET = new RegExp(`\\b(10|20|40|45) ?${FEET_UNIT}`, "g");
/** "20 y 40 pies": two sizes in one advert, so it has none of its own. */
const TWO_SIZES = new RegExp(`\\b(10|20|40|45) ?(?:pies? ?)?(?:y|o|u|e|-|,|a|\\+) ?(?:de )?(10|20|40|45) ?${FEET_UNIT}`);
/** The "2" of "36 m 2", which in "12 mts 2 dormitorios" counts bedrooms instead. */
const SQUARED = "2\\b(?! ?(?:dor|ban|habitac|ambiente|cuarto|ventana|puerta|contenedor|modulo|planta|piso|aire))";
/** "12 mts", "6 metros", "12x2,44": the length in metres. Never square metres. */
const METRES = new RegExp(`\\b(3|6|12)(?:[.,]\\d{1,2})? ?(?:(?:m|mt|mts|metros|metro)\\b(?! ?(?:${SQUARED}|cuadrados))|x ?2[.,]\\d)`);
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
  const match =
    new RegExp(`\\b${COUNT} (?:contenedores|containers|conteiners|conteineres|modulos)\\b`).exec(text) ??
    /\b(?:20|40|45) ?(?:pies?|ft|') ?x ?(\d)\b(?! ?(?:[.,\dx']|pies?\b|ft\b|mt?s?\b|metros?\b))/.exec(text);
  const count = match ? numberOf(match[1]!) : /\bdoble (?:contenedor|container|modulo)\b|\b(?:contenedor|container) doble\b/.test(text) ? 2 : null;
  return count && count >= 1 && count <= 9 ? count : null;
}

const M2 = `(\\d{1,3}(?:\\.\\d{3})+|\\d+(?:[.,]\\d{1,2})?) ?(?:m2|mt2|mts2|mtrs2|(?:m|mts|metros) ?(?:${SQUARED}|cuadrados))`;
const PLOT = "(?:terrenos?|lote|solar|predio|padron)";
/** "Terreno de 1.200 m2", "1.200 m2 de terreno": the plot's surface, never the home's. */
const PLOT_M2 = new RegExp(`\\b${PLOT}\\b[^\\d]{0,12}\\b${M2}|\\b${M2} (?:de )?${PLOT}\\b`, "g");

export function m2Of(title: string): number | null {
  const match = new RegExp(`\\b${M2}`).exec(flat(title).replace(PLOT_M2, " "));
  if (!match) return null;
  const raw = match[1]!;
  const value = /^\d{1,3}(?:\.\d{3})+$/.test(raw) ? Number(raw.replace(/\./g, "")) : Number(raw.replace(",", "."));
  return value >= 6 && value <= 400 ? value : null;
}

const BEDROOM = "(?:dormito\\w*|dorms?|dor|habitacion(?:es)?|cuartos?)";
/** "1 o 2 dormitorios", "hasta 3 dorm": a range of models, so the advert has no number of its own. */
export const severalBedrooms = (title: string): boolean =>
  new RegExp(`\\b(?:hasta|desde|${COUNT} ?(?:dor\\w* )?(?:o|u|y|a|e|,|-)) ?${COUNT} ?${BEDROOM}\\b`).test(flat(title));

export function bedroomsOf(title: string): number | null {
  const text = flat(title);
  if (severalBedrooms(title)) return null;
  const match = new RegExp(`\\b${COUNT} ?${BEDROOM}\\b`).exec(text);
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

const SAYS_NO_LAND = /\b(?:(?:sin|no) (?:inclu\w+ )?(?:el |ni )?(?:terreno|lote)|(?:terreno|lote) no incluido)\b/;
const SAYS_LAND = /\b(?:con|incluye|mas|y) (?:el |su |gran |amplio )?(?:terreno|lote|solar|predio)\b|(?<!\bpara (?:un |cualquier )?)\bterreno (?:de|con|propio|incluido|\d+)\b/;
/** The buyer brings the plot, or takes the thing away. "Flete" and "llave en mano" prove neither. */
const GOES_TO_YOU = /\b((?:a|en|para|sobre) (?:tu|su) (?:terreno|lote|campo|chacra)|si (?:ya )?ten\w+ (?:tu |un |el )?terreno|a retirar|para (?:llevar|retirar|trasladar)|trasladables?)\b/;
const WITH_LAND = /\b(terrenos?|lote|(?<!\b(?:panel|paneles|energia|calefon|termotanque|equipos?|sistemas?|kits?|luz|luces|bomba) )solar|predio|padron|chacra|campo|hectareas?|\d ?has?)\b/;

/** Whether the PRICE includes a plot: said, denied, or not said (null, which is most adverts). */
export function landOf(title: string): boolean | null {
  const text = flat(title);
  if (SAYS_NO_LAND.test(text)) return false;
  // "Ideal para descanso, con terreno propio" states a plot: only the loose words need the purpose cut.
  if (SAYS_LAND.test(text.replace(GOES_TO_YOU, " "))) return true;
  if (GOES_TO_YOU.test(text)) return false;
  return WITH_LAND.test(withoutPurpose(text).replace(/\bpara (?:el |la |un |una )?(?:campo|chacra|terreno|lote)\b/g, " ")) ? true : null;
}

/** Towns and beaches of the census, for "en San Luis": a department says where the seller is, not the home. */
const TOWNS: ReadonlySet<string> = new Set(
  (localities.rows as ReadonlyArray<{ name: string }>).map(row => norm(row.name)).filter(name => name.length > 3 && !DEPARTMENTS.some(department => norm(department) === name))
);
const BY_THE_SEA = /\b(?:a )?(?:\d+|pasos|metros|cuadras?)(?: (?:m|mt|mts|metros|cuadras?|pasos))? de(?:l)? (?:la )?(?:playa|mar|rambla|costa)\b/;

/** "Fábrica en Pando", "retiro en Sayago": where the seller is. */
const THE_SHOP = /\b(?:fabrica|fabricad[oa]s?|fabricamos|taller|showroom|deposito|retira\w*|retiro|entregas?) en (?:el |la |los |las )?\S+/g;

/**
 * The title says where the home STANDS ("En San Luis", "a 3 cuadras de playa"): a factory does not. It
 * is not "with its plot" — nobody said so — but its price is not the price of the home alone either.
 */
export function namesItsPlace(title: string): boolean {
  const stated = withoutPurpose(flat(title)).replace(THE_SHOP, " ");
  if (BY_THE_SEA.test(stated) || neighborhoodsListedIn(stated).length > 0) return true;
  return [...stated.matchAll(/\ben (?:el |la |los |las )?/g)].some(({ index, 0: cue }) => {
    const words = stated.slice(index + cue.length).split(" ");
    return [1, 2, 3, 4].some(count => TOWNS.has(words.slice(0, count).join(" ").replace(/[.,;:!]+$/, "")));
  });
}

/** `description` only ever adds what the advert states; the kind and the operation never come from it. */
export function readFicha(title: string, description = ""): ContenedorFicha {
  const text = flat(title);
  const all = `${text} ${flat(description)}`;
  const land = landOf(title);
  const m2 = m2Of(title);
  const oneTrip = /\bone ?trip\b|\bun solo viaje\b/.test(all);
  const used = /\b(usad[oa]s?|semi ?nuev[oa]s?|de ocasion|segunda mano|reacondicionad[oa]s?)\b/.test(text);
  const isNew = oneTrip || /\b((?<!semi )nuev[oa]s?|a estrenar|0 ?km|cero kilometro|sin uso)\b/.test(text);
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
