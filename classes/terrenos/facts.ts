import type { LandCondition, LandFacts, LandSeaBand } from "./types";
import { denied, plain, readNumber } from "./text";

/** True only when the text states it at least once without denying it. Silence stays `null`. */
function states(text: string, pattern: RegExp): true | null {
  for (const match of text.matchAll(pattern)) if (!denied(text, match.index ?? 0)) return true;
  return null;
}

/** true = stated, false = the advert says it does not have it, null = it does not say. */
function service(text: string, pattern: RegExp): boolean | null {
  let refused = false;
  for (const match of text.matchAll(pattern)) {
    if (!denied(text, match.index ?? 0)) return true;
    refused = true;
  }
  return refused ? false : null;
}

/** A single measure the text gives for one thing; two different ones say nothing. */
function measure(text: string, patterns: readonly RegExp[], min: number, max: number): number | null {
  const values = new Set<number>();
  for (const pattern of patterns) for (const match of text.matchAll(pattern)) {
    const value = readNumber(match[1]!);
    if (value !== null && value >= min && value <= max) values.add(value);
  }
  const all = [...values];
  if (!all.length) return null;
  return all.every(value => Math.abs(value - all[0]!) <= 1) ? all[0]! : null;
}

const N = "(\\d{1,4}(?:[.,]\\d{1,2})?)";
const METRE = "(?:m|mts?|mtrs?|metros)\\b\\.?";

function frontage(text: string): number | null {
  // "frente a 200 m del mar" and "50 metros frente al mar" are distances, not a frontage.
  return measure(text, [
    new RegExp(`\\bfrente\\s*(?:(?:de|:|es de|total|aprox\\.?|aproximado|son|con)\\s*){0,3}${N}\\s*${METRE}(?!\\s*(?:2|cuadrados|del?\\b\\s*(?:la|el|mar)))`, "g"),
    new RegExp(`${N}\\s*${METRE}\\s*(?:lineales\\s*)?(?:de|al?|sobre)?\\s*frente\\b(?!\\s*(?:al?\\s+(?:la\\s+)?(?:mar|playa|laguna|rambla)|a\\s+\\d))`, "g"),
  ], 4, 2_000);
}

function depth(text: string): number | null {
  return measure(text, [
    new RegExp(`\\bfondo\\s*(?:(?:de|:|es de|total|aprox\\.?|con)\\s*){0,3}${N}\\s*${METRE}(?!\\s*(?:2|cuadrados))`, "g"),
    new RegExp(`${N}\\s*${METRE}\\s*de\\s+(?:fondo|profundidad)\\b`, "g"),
  ], 5, 5_000);
}

function percent(text: string, label: string): number | null {
  return measure(text, [new RegExp(`\\b${label}\\b[^\\d%\\n]{0,45}?${N}\\s*%`, "g")], 1, label === "fos" ? 100 : 1_500);
}

function height(text: string): number | null {
  return measure(text, [
    new RegExp(`\\baltura\\s*(?:(?:maxima|max\\.?|permitida|reglamentaria|edificable|autorizada|de|:|es de|hasta|normativa)\\s*){0,4}${N}\\s*${METRE}`, "g"),
    new RegExp(`${N}\\s*${METRE}\\s*de\\s+altura\\b(?!\\s*(?:sobre|snm|s\\.n))`, "g"),
  ], 3, 120);
}

function floors(text: string): number | null {
  return measure(text, [
    /\b(?:hasta|permite|construir|edificar|altura(?: maxima)?(?: de)?|de)\s+(\d{1,2})\s*(?:pisos|plantas|niveles)\b/g,
    /\b(?:pb|planta baja)\s*(?:\+|mas|y)\s*(\d{1,2})\b/g,
  ], 1, 40);
}

const SEA = "(?:mar|playa|oceano|costa|rambla costanera|agua)";
/** Distance to the sea or river beach, only when the advert puts a figure or says "frente al mar". */
export function seaBand(text: string): LandSeaBand | null {
  const own = plain(text);
  if (/\b(?:frente al? (?:mar|oceano)|(?:primera|1ra|1era|1a) (?:linea|fila)(?: (?:de|al|frente al?|del))? (?:mar|oceano|playa)|sobre la playa|con (?:bajada|salida|acceso) (?:directa|directo|privada|privado) a(?: la)? (?:playa|mar))\b/.test(own) &&
    !/\bvista(?:s)? (?:al )?frente al mar\b/.test(own)) return "front";
  const metres: number[] = [];
  for (const match of own.matchAll(new RegExp(`\\ba\\s+(?:(?:solo|tan solo|solamente|unos|escasos|menos de|aprox\\.?|aproximadamente|apenas)\\s+){0,2}(\\d[\\d.]*)\\s*(?:m|mts?|metros|mtrs?)\\b\\.?\\s*(?:aprox(?:imadamente|\\.)?\\s*)?(?:de|del|a)?\\s*(?:la|el)?\\s*${SEA}\\b`, "g"))) {
    const value = readNumber(match[1]!);
    if (value !== null) metres.push(value);
  }
  for (const match of own.matchAll(new RegExp(`\\ba\\s+(?:(?:solo|tan solo|unas|escasas|menos de|pocas)\\s+){0,2}(\\d{1,2}|una|dos|tres|cuatro|cinco|seis)\\s*cuadras?\\s*(?:de|del)?\\s*(?:la|el)?\\s*${SEA}\\b`, "g"))) {
    const words: Record<string, number> = { una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
    metres.push((words[match[1]!] ?? Number(match[1])) * 100);
  }
  const nearest = metres.filter(value => value > 0 && value <= 5_000).sort((a, b) => a - b)[0];
  if (nearest === undefined) return null;
  return nearest <= 200 ? "200" : nearest <= 500 ? "500" : nearest <= 1_000 ? "1000" : null;
}

const GATED = /\b(?:barrio|condominio|club|urbanizacion|predio|desarrollo|complejo)\s+(?:privado|cerrado|semi ?privado|semi ?cerrado|de campo)\b|\bbarrio jardin privado\b|\bcountry club\b|\bseguridad (?:las )?24\s*(?:hs?|horas)\b|\bacceso controlado\b|\bclub de campo\b/g;

/** Facts the seller writes about the land. Each one is the advert's claim, never our finding. */
export function landFacts(title: string, description: string): LandFacts {
  const text = plain(`${title}\n${description}`);
  const water = service(text, /\b(?:ose|agua corriente|agua potable|agua de ose|red de agua)\b/g);
  const category = /\b(?:suelo|categoria|padron|zona|area)\s+(?:sub ?urban[oa])\b|\bsub ?urban[oa]\b/.test(text) ? "suburbano"
    : /\b(?:suelo|padron|categoria|terreno|lote)\s+urban[oa]s?\b/.test(text) ? "urbano"
      : /\b(?:suelo|padron|categoria|inmueble)\s+rural(?:es)?\b/.test(text) ? "rural" : null;
  const coneat = measure(text, [/\bconeat\s*(?:(?:promedio|de|:|es|indice|ip|aprox\.?|=)\s*){0,3}(\d{1,3}(?:[.,]\d{1,2})?)\b/g, /\bi\.?\s?c\.?\s*:?\s*(\d{2,3})\b/g], 5, 300);
  return {
    frontM: frontage(text),
    depthM: depth(text),
    corner: states(text, /\b(?:en esquina|esquina\b(?! de la cocina)|doble frente|dos frentes)/g),
    water,
    well: states(text, /\b(?:pozo (?:de agua|semi ?surgente|surgente|perforado|artesiano)|perforacion(?: de agua)?|semi ?surgente|agua de pozo|cachimba)\b/g),
    power: service(text, /\b(?:ute|luz electrica|energia electrica|electricidad|red electrica|servicios? de luz|luz de ute|(?:agua(?: potable| corriente)?|saneamiento|con|tiene|hay|posee)(?:,| y| e)? luz|luz(?:,| y| e) (?:agua|saneamiento|internet|fibra|pozo|gas))\b(?! (?:natural|solar|del sol))/g),
    sewer: service(text, /\b(?:saneamiento|red cloacal|cloacas)\b/g),
    paved: states(text, /\b(?:calles? (?:asfaltad|pavimentad|bituminiz|hormigonad)[oa]s?|sobre (?:asfalto|bitumen)|caminos? asfaltados?)\b/g),
    fenced: states(text, /\b(?:cercad[oa]|alambrad[oa]|perimetro cerrado|totalmente cerrado|tejido perimetral)\b/g),
    gated: states(text, GATED),
    category,
    fos: percent(text, "fos"),
    fot: percent(text, "fot"),
    heightM: height(text),
    floors: floors(text),
    sea: seaBand(text),
    seaView: states(text, /\bvistas? (?:\w+ ){0,3}(?:al|del) (?:mar|oceano)\b/g),
    financing: states(text, /\b(?:financiacion|financiad[oa]s?|financiamiento|financiable|se financia|en cuotas|cuotas (?:de|fijas|mensuales|hasta|en)|hasta \d+ cuotas|saldo en \d+)\b/g),
    swap: states(text, /\b(?:permutas?|se permuta|acepta (?:auto|vehiculo|apartamento|propiedad))\b/g),
    subdividable: states(text, /\b(?:fraccionable|se puede fraccionar|permite fraccionar|para fraccionar|apto (?:para )?fraccion(?:amiento|ar)|posibilidad de fraccionar|ideal fraccionamiento)\b/g),
    coneat,
  };
}

const FLOODED = /\binundables?\b|\bse inunda\b|\bpuede inundarse\b/g;
/** Any "no" earlier in the same clause: the ways of denying it are endless, and to say of a plot that it floods is worse than not to. */
const NOT_FLOODED = /\b(?:no|sin|ni|nunca|jamas|tampoco|nada|ningun[oa]?s?|cero|lejos|alejad[oa]s?|libre|fuera|exent[oa]|encima|a (?:mas de |unos |unas )?\d+ ?(?:m|mts?|metros|cuadras|km) de)\b[^.,;:()\n]*$/;
/** «¿Inundable? No». */
const FLOODED_NO = /^\s*[?:]\s*no\b/;
const POSSESSION = /\bderechos? (?:posesorios?|de posesion)\b|(?<!\bentrega (?:de )?(?:la )?)\bposesion (?:de|con|por) (?:mas de )?\d+ anos\b|\b(?:vend[eo]|venta de|solo|unicamente) (?:la )?posesion\b|\bsin titulos?\b(?! (?:pendientes?|observad))|\b(?:prescripcion|usucapion)\b/g;
const RIGHTS = /\b(?:derechos? (?:hereditarios?|sucesorios?)|cesion de derechos|nuda propiedad|usufructo|(?:cuota|parte|fraccion|porcentaje) indivis[ao]|padron en (?:condominio|copropiedad)|remate judicial|promesa de compraventa inscripta|cesion de promesa)\b/g;
/** "En pozo" is a project sold before it exists, and also where the water comes from. */
const PRESALE = /\bpre ?venta\b|\b(?:venta|lotes?|terrenos?|precios?|proyecto|inversion|oportunidad) (?:en|de) pozo\b(?! (?:de agua|semi|surg|perfor|artes))|\b(?:etapa de lanzamiento|proximo lanzamiento|en proceso de fraccionamiento|fraccionamiento en tramite|padron en tramite)\b/g;

/**
 * What a buyer has to know before the price, in the advert's own words. "Entrega inmediata de la
 * posesión" is a date, not a kind of right, and "no es zona inundable" is good news.
 */
export function landConditions(title: string, description: string): LandCondition[] {
  const text = plain(`${title}\n${description}`), found: LandCondition[] = [];
  if (states(text, POSSESSION)) found.push("possession");
  if (states(text, RIGHTS)) found.push("rights");
  // An advert that denies it once is not marked for naming it again: "la zona inundable queda a 200 m".
  const flooded = [...text.matchAll(FLOODED)];
  const saysNot = (match: RegExpMatchArray) => {
    const at = match.index ?? 0;
    return NOT_FLOODED.test(text.slice(Math.max(0, at - 80), at)) || FLOODED_NO.test(text.slice(at + match[0].length));
  };
  if (flooded.length && !flooded.some(saysNot)) found.push("floodable");
  if (states(text, PRESALE)) found.push("presale");
  return found;
}

/** The advert says the land is gone or spoken for. */
export function landUnavailable(title: string, description: string): boolean {
  const heading = plain(title).replace(/[^a-z0-9 ]+/g, " ").trim();
  if (/^(?:vendid[oa]s?|reservad[oa]s?|no disponible)\b/.test(heading) || /(?<!\b(?:zona|area|entorno|playa|lugar|fauna|naturaleza)\s)\b(?:vendid[oa]|reservad[oa])$/.test(heading)) return true;
  return /^\s*(?:\W*\s*)?(?:vendid[oa]|reservad[oa])\W*(?:\n|$)/.test(plain(description));
}
