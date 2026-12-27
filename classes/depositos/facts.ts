// What an advert says of a warehouse, read from its title and description. Calibrated on the 750 adverts
// InfoCasas had on 26/12/2026: 41 % speak of lorries, 40 % of height, 10 % of three-phase power.
import { measure, plain } from "../terrenos/text";
import type { DepositoFacts, DepositoKind } from "./types";

const PATTERNS: Readonly<Record<Exclude<keyof DepositoFacts, "heightM">, RegExp>> = {
  trucks: /\b(?:camion(?:es)?|semi ?remolques?|(?:entradas?|accesos?|ingresos?|descargas?|maniobras?|transito)\b[^.\n]{0,40}\bcontenedor(?:es)?|entra contenedor)\b/g,
  office: /\boficinas?\b/g,
  bathroom: /\b(?:banos?|ss\.?hh|gabinetes? higienicos?|servicios? higienicos?|bateria de banos|toilettes?)\b/g,
  changingRoom: /\b(?:vestuarios?|duchas?)\b/g,
  guard: /\b(?:vigilancia(?! remota)|seguridad (?:las )?24|guardia(?: de seguridad)?|serenos?|porteria 24|seguridad privada|control de acceso)\b/g,
  alarm: /\b(?:alarmas?(?! de incendio)|cctv|video ?vigilancia|camaras? de (?:seguridad|vigilancia|video)|camaras?(?= (?:en todo|internas|las 24|perimetrales))|alarma y camaras)\b/g,
  threePhase: /\b(?:trifasic[ao]s?|fuerza motriz|380 ?v(?:olts?)?|media tension)\b/g,
  dock: /\b(?:muelles? de (?:carga|descarga)|muelles?(?= (?:hidraulic|nivelador|para))|docks?(?: de carga)?|andenes? de (?:carga|descarga)|rampas? (?:de (?:carga|descarga)|hidraulicas?|niveladoras?))\b/g,
  yard: /\b(?:playas? de (?:maniobras?|carga|descarga|estacionamiento|camiones)|explanadas?|esplanadas?|patio de (?:maniobras?|carga|camiones))\b/g,
  mezzanine: /\b(?:entre ?pisos?|mezz?anin[ea]?)\b/g,
  hoist: /\b(?:monta ?cargas?|auto ?elevador(?:es)?|puentes? gruas?|ascensor de carga)\b/g,
  coldRoom: /\b(?:camaras? (?:de frio|frigorificas?|frias?|de congelado)|frigorific[ao]s?)\b/g,
  fire: /\b(?:bomberos|sprinklers?|rociadores|(?:red|sistema|instalacion) (?:central )?(?:de|contra|anti) ?incendios?)\b/g,
  parking: /\b(?:estacionamientos?|cocheras?|parking|garajes?|lugares? para (?:autos|vehiculos))\b/g,
  park: /\b(?:parques? (?:industrial|logistico|empresarial)|polos? (?:logistico|industrial)|centros? logisticos?|complejos? (?:industrial|logistico|de depositos)|zona franca|zonamerica)\b/g,
  brandNew: /\b(?:a estrenar(?! mejor)|estrenar?|estrena|recien construid[ao]s?|obra nueva|construccion nueva)\b/g,
  toRefurbish: /\b(?:(?:a|para) (?:reciclar|refaccionar|reformar|remodelar))\b/g,
  tenant: /\b(?:con (?:excelente |muy buena |buena )?renta|con inquilinos?|rent(?:a|abilidad) (?:actual|anual) (?:del?|de)|actualmente (?:alquilad[ao]|arrendad[ao]))\b/g,
};

/** "No entran camiones", "sin entrada para camiones", "no cuenta con corriente trifásica"; not "sin columnas con entrada para camiones". */
const DENIED = /\b(?:sin|no|ni|tampoco|nunca|falta(?:n|ria)?|carece)(?:\s+(?:el|la|los|las|un|una|es|son|esta|hay|se|tiene|posee|cuenta|dispone|incluye|admite|permite|acepta|entran?|ingresan?|pasan?|apt[oa]s?|con|de|para|por|a|en|entrada|acceso|ingreso|corriente|energia|instalacion|habilitacion|servicios?|red|tod[oa]s?|cualquier|grandes))*\s*$/;
/** "Trifásica: no", "camiones no ingresan". */
const DENIED_AFTER = /^[ \t]*[:\-]?[ \t]*no\b(?= ?(?:$|[.,;\n/|)]|tienen?|ingresan?|entran?|hay|posee|incluid|cuenta|dispone))/;
/** "Habilitación de bomberos en trámite", "oficinas a construir". */
const PENDING_AFTER = /^ (?:en tramite|a (?:construir|terminar|realizar|instalar)|proyectad)/;
/** "Posibilidad de trifásica", "ex planta del frigorífico", "no necesita bomberos": neither a yes nor a no. */
const UNSURE = /\b(?:posibilidad(?:es)?|posible|opcion|futur[ao]s?|eventual|proyecto)\b(?:\s+[a-z]+){0,7}\s*$|\bno (?:necesita|requiere|precisa)\b[^.\n]{0,40}$|\bex(?:\s+[a-z]+){0,3}\s*$/;
/** "A 8 km de Pando, Ruta 101 y Zona Franca", "ideal para centro logístico": it is not in one. */
const NEARBY = /\b(?:a \d[\d.,]* ?(?:km|kms|kilometros|m|mts|metros|min|minutos|cuadras) de|cerca(?:n[oa])? (?:del?|al?)|proxim[oa] al?|metros de|pasos de|frente al?|prox|entre|apt[oa]|ideal(?:es)?|potencial\w*|interesante|estrategic[oa]|desarrollar|aprovechamiento)\b[^.\n]{0,60}$/;

/** "Ideal para depósito, estacionamiento", "se le puede agregar oficinas", "lugar para montacargas". */
const SUGGESTED = /\b(?:apt[oa]s?|ideal(?:es)?|se (?:le |les )?pued[ea]n?|permit[ea]n?|podria|adaptables?|pued[ea]n? (?:ser|servir|usarse|utilizarse|adaptarse)|lugar para|espacio para|preparad[oa]s? para|previst[oa]s? para|agregar|construir|(?:para|de) (?:la )?instal\w+)\b([^.\n]{0,70})$/;
/** After it the advert is back to what there is: "ideal logística, con 3 oficinas". */
const STATED_AGAIN = /\b(?:con|cuenta|tiene|posee|dispone|incluye|ademas|hay|entradas?|accesos?|(?:\d{1,2}|dos|tres|cuatro|cinco|amplias?|amplios?))\b/;
/** "Baños a estrenar" is a new bathroom. */
const NEW_PART = /\b(?:banos?|cocinas?|techos?|pisos?|oficinas?|vestuarios?|instalacion(?:es)?|pintura|porton(?:es)?)(?: (?:nuev[oa]s?|electric[oa]s?))?\s*$/;

/** true = stated, false = the advert denies it, null = silence, a possibility or somebody else's. */
function claim(text: string, pattern: RegExp, name: string): boolean | null {
  let refused = false;
  for (const match of text.matchAll(pattern)) {
    const clause = text.slice(Math.max(0, match.index - 90), match.index).split(/[;\n]|\.\s/).pop()!;
    const suggested = SUGGESTED.exec(clause);
    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 30);
    if (UNSURE.test(clause) || PENDING_AFTER.test(after) || (name === "brandNew" && NEW_PART.test(clause))) continue;
    if (DENIED.test(clause) || DENIED_AFTER.test(after)) { refused = true; continue; }
    // "Apto para camiones" does say that lorries get in.
    if ((name !== "trucks" && suggested && !STATED_AGAIN.test(suggested[1]!)) || (name === "park" && NEARBY.test(clause))) continue;
    return true;
  }
  return refused ? false : null;
}

/**
 * Names of places that contain a feature's word. "Frente al Parque de las Ciencias" is an address and
 * "como para estrenar" describes a used building.
 */
const NOISE = /\b(?:frente al?|cerca del?|proxim[oa] al?|a (?:minutos|metros|pasos) de|linder[oa] (?:a|con)) (?:la |el |l )?(?:zona franca|zonamerica|parque (?:de las ciencias|industrial|logistico)|polo (?:logistico|industrial))\b|\b(?:como|mejor que)(?: para)?(?: a)? estrenar\b|\bruta\s+frigorific[oa]\b|\bex frigorifico\b|\b(?:frente|junto|metros|pasos|cuadras|lado|cerca|proximo) (?:al?|del?) frigorific[oa]\b|\bcuartel de bomberos\b|\bcomision[^.\n]{0,60}/g;

const N = "(\\d{1,2}(?:[.,]\\d{1,2})?)";
const METRE = "(?:m|mts?|mtrs?|metros)\\b\\.?(?!\\s*(?:2|cuadrados|de (?:frente|fondo|largo|ancho|la |ruta)))";

/**
 * "Altura máxima permitida: 16,5 m", "FOS 100 %, altura 12 m, retiro frontal 4 m": how high one may build
 * on the plot. A third of the heights over 12 m of the sample were this and not the building's.
 */
const ZONING = /\b(?:permit\w*|edificable\w*|normativa|admite|reglamentari[ao]|fos|fot|galibos?|retiros?)\b/;
const NOT_ZONING = 45;

/** "Muro perimetral de 2,5 m de altura", "portón de 3,70 m", "racks de 6 m": the height of a part. */
const PART_HEIGHT = /\b(?:muros?|muralla|cercos?|cercad[oa]s?|tejidos?|rejas?|porton(?:es)?|puertas?|cortinas?|entradas?|accesos?|racks?|estanterias?|entre ?pisos?|mezz?anin[ea]?)\b(?:[.,](?=\d)|[^.,;\n]){0,70}/g;
const HEIGHT_OF_PART = /\d[\d.,]*\s*(?:m|mts?|metros)\s*de (?:altura|alto) (?:de|en|del) (?:la |el |los |las )?(?:muros?|porton(?:es)?|puertas?|cortinas?|entradas?|accesos?|racks?|entre ?pisos?)\b/g;

/** Same length, so that what is around keeps its distance. */
const blank = (match: string): string => " ".repeat(match.length);

/** Free height. An advert with two ("4 m en el frente, 9 m al fondo") counts by the higher. */
function height(full: string): number | null {
  const whole = full.replace(HEIGHT_OF_PART, blank).replace(PART_HEIGHT, blank);
  const text = whole.replace(/\balturas?\b/g, (word, at: number) => (ZONING.test(whole.slice(Math.max(0, at - NOT_ZONING), at + NOT_ZONING)) ? "norma" : word));
  const one = measure(text, [
    new RegExp(`\\baltura\\s*(?:(?:libre|util|interior|maxima|minima|promedio|aprox\\.?|aproximada|total|de|:|es de|es|entre|hasta|unos)\\s*){0,4}${N}\\s*${METRE}`, "g"),
    new RegExp(`${N}\\s*${METRE}\\s*de\\s+(?:altura|alto)\\b`, "g"),
  ], 2.2, 25);
  if (one !== null) return one;
  const all = [...text.matchAll(new RegExp(`\\baltura[^.\\n]{0,25}?${N}\\s*${METRE}|${N}\\s*${METRE}\\s*de\\s+(?:altura|alto)\\b`, "g"))]
    .map((match) => Number((match[1] ?? match[2]!).replace(",", ".")))
    .filter((value) => value >= 2.2 && value <= 25);
  return all.length ? Math.max(...all) : null;
}

export function depositoFacts(title: string, description: string, bathrooms: number | null = null): DepositoFacts {
  const text = plain(`${title}\n${description}`).replace(NOISE, " ");
  const read = Object.fromEntries(Object.entries(PATTERNS).map(([name, pattern]) => [name, claim(text, pattern, name)])) as Omit<DepositoFacts, "heightM">;
  if (bathrooms !== null && bathrooms > 0) read.bathroom = true;
  return { ...read, heightM: height(text) };
}

/** A storage room or a parking box in a building of flats: another market, with another price. */
const STORAGE_ROOM = /^\W*(?:(?:venta|alquiler|vendo|alquilo|se (?:vende|alquila))(?: de)?\W+)?(?:bauleras?|box(?:es)?)\b|\b(?:baulera|box) en (?:venta|alquiler)\b/;

/** A box to keep furniture in, whatever else the title calls it: "Depósito Galpón Box 8 m²". */
const SELF_STORAGE = /\b(?:box(?:es)?|bauleras?|guarda ?muebles|guardar muebles)\b/;
const SELF_STORAGE_M2 = 40;

export function depositoKind(title: string, m2: number | null = null): DepositoKind {
  const text = plain(title);
  if (SELF_STORAGE.test(text) && m2 !== null && m2 <= SELF_STORAGE_M2) return "baulera";
  if (STORAGE_ROOM.test(text) && !/\b(?:galpon|industrial)/.test(text)) return "baulera";
  if (/\bgalpon(?:es)?\b|\btinglado\b/.test(text)) return "galpon";
  if (/\bdeposi?tos?\b|\bbodegas?\b|\blogistic[oa]\b/.test(text)) return "deposito";
  return "industrial";
}

/** "Alquiler 15 días": the price is not a month's. "Vigilancia los 7 días" says nothing about it. */
export const rentsByTheWeek = (title: string): boolean => /\balquiler (?:por |de )?(?:15|quince|7|siete) dias\b|\bpor (?:dia|semana|quincena)\b/.test(plain(title));

/** "+ IVA" on the price. The agency's fee also says it, in almost every advert. */
export function pricePlusVat(title: string, description: string): boolean {
  const text = plain(`${title}\n${description}`).replace(/\b(?:comision|honorarios)[^\n]{0,90}/g, " ").replace(/\bgastos comunes[^\n]{0,50}/g, " ");
  return /\b(?:precio|alquiler|valor|renta)\b[^\n]{0,30}(?:\+|mas)\s*iva\b|(?:u\$s|usd|us\$|\$)\s*[\d.,]+\s*(?:(?:por|el|x)\s*(?:mes|m2|metro)\s*)?(?:\+|mas)\s*iva\b/.test(text) &&
    !/\b(?:un )?mes (?:de alquiler )?(?:\+|mas) iva\b/.test(text);
}

const WAREHOUSE = /\b(?:galpon(?:es)?|deposi?tos?|industri\w*|naves?|logistic[oa]|bauleras?|box(?:es)?|taller(?:es)?|bodegas?|tinglados?)\b/;
/** What the advert sells first, when it names something else: "Casa con galpón", "Chacra en venta con 3 galpones". */
const HOME_OR_FARM = /(?<!\bcon (?:\d )?)\b(?:apartamentos?|aptos?)\b|\b(?:casas?|chacras?|campos?)\b/;
/** A plot and nothing on it. "1.200 m² en terreno de 4.339" sells the building. */
const PLOT = /(?<!\b(?:en|con|sobre|m2 de|mts? de|metros de) )\b(?:terrenos?|lotes?)\b/;

/** What gets filed among the warehouses and is something else, when nothing in the title says warehouse. */
const NOT_A_WAREHOUSE = /^(?:(?:venta|alquiler|vendo|alquilo) (?:o (?:venta|alquiler) )?(?:de )?)?oficina\b|\bmonoambientes?\b|\bsalon comercial\b|\bcontenedor(?:es)? maritimos?\b|\blocal comercial\b/;

/** Withdrawn, or not a place to keep things: a home or a farm that has a shed, a bare plot, a shop. */
export function depositoRejected(title: string): boolean {
  const text = plain(title).replace(/[^a-z0-9 ]+/g, " ").trim();
  if (/^(?:vendid|alquilad|reservad|no disponible)/.test(text) || /\b(?:vendid[oa]|alquilad[oa]|reservad[oa])$/.test(text)) return true;
  // "Terreno industrial", "lote en parque industrial": what may be built there, not a building.
  const named = PLOT.test(text) ? text.replace(/\b(terrenos?|lotes?)( \w+)? (?:industrial(?:es)?|logistic[oa]s?)\b/g, "$1").replace(/\b(?:parque|polo|zona|uso|centro) (?:industrial|logistic[oa])\b/g, " ") : text;
  const warehouse = named.search(WAREHOUSE), other = named.search(HOME_OR_FARM);
  // "Local depósito y apartamento" is a warehouse; "Local comercial" alone is a shop.
  if (warehouse === -1) return (PLOT.test(text) && !/\b(?:construid|edif)/.test(text)) || other !== -1 || NOT_A_WAREHOUSE.test(text);
  return other !== -1 && other < warehouse && !/\blocal\b/.test(named.slice(0, other));
}
