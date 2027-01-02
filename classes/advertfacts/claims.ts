// What else the seller writes that a buyer or a tenant looks for. Same rule as financing.ts: a
// sentence that says it, never a guess from what is missing.
import { plain } from "../terrenos/text";
import { denied, states } from "./denied";
import type { AdvertClaim } from "./types";

type Reader = readonly [claim: AdvertClaim, pattern: RegExp];

/** The seller wants or takes something else as part of the price. */
const SWAP = /\b(?:permut(?:o|a|as|amos|aria|ar|e|arlo|arla)|tom(?:o|a|amos) (?:tu |su |tus |sus |un |auto |en parte |como parte )?(?:de pago )?(?:\w+ )?(?:usad[oa]s?|vehiculos?|autos?|motos?|unidad(?:es)?|menor valor)|(?:recib(?:o|imos)|acept(?:o|a|amos)) (?:tu |su |un |todo tipo de )?(?:usad[oa]s?|vehiculos?|autos?|motos?|unidades)|(?:como|en) parte de pago)\b/g;
/** "No permuto", "sólo vendo", "no me ofrezcan permutas". */
const NO_SWAP = /\bno (?:se )?(?:\w+ ){0,4}permut\w+|\b(?:sin|ni) permut\w*|\bno permut\w+|\bpermutas? ?[:=\-–]? ?no(?= ?(?:$|[\n.,;!)/]))|\bsolo (?:vendo|venta)\b|\bno (?:tomo|recibo|acepto) (?:\w+ ){0,3}(?:autos?|vehiculos?|motos?|usados?)\b/;
const NEGOTIABLE = /(?<!\b(?:mobiliario|muebles|entrega|fecha|plazo|garantia) (?:es |son )?)\b(?:conversable|negociable|charlable)s?\b|\bprecio a conversar\b|\b(?:escucho|escuchamos|se escuchan?|acepto|recibo) (?:ofertas?|propuestas?)\b/g;
const FIXED_PRICE = /\b(?:no (?:es )?(?:negociable|conversable|charlable)|precio (?:fijo|final|no negociable)|no (?:escucho|acepto) ofertas)\b/;

const trade = (text: string): AdvertClaim[] => {
  const no = text.match(NO_SWAP);
  const yes = [...text.matchAll(SWAP)].some(match => !/^ ?[:=\-–]? ?no ?(?:$|[\n.,;!)/])/.test(text.slice(match.index! + match[0].length)) && !denied(text, match.index!) && !/\bno (?:\w+ ){0,4}$/.test(text.slice(Math.max(0, match.index! - 40), match.index!)));
  // «No permuto por moto, sí por camioneta» says both: nothing to promise.
  return yes && !no ? ["permuta"] : no && !yes ? ["no_permuta"] : [];
};
const negotiable = (text: string): AdvertClaim[] => !FIXED_PRICE.test(text) && states(text, NEGOTIABLE) ? ["negociable"] : [];
const read = (text: string, readers: readonly Reader[]): AdvertClaim[] => readers.filter(([, pattern]) => states(text, pattern)).map(([claim]) => claim);

const VEHICLE: readonly Reader[] = [
  ["unico_dueno", /(?<!\b(?:practicamente|casi|como|segundo|no (?:soy|es|fue|somos)(?: el| la| de)?) )\b(?:unic[oa]s? duen[oa]s?|un solo duen[oa]|unica mano|de un duen[oa]|1 (?:solo |unico )?duen[oa])\b/g],
  ["service_oficial", /\bficha oficial\b|\b(?:ficha|historial|atendid[oa]|mantenid[oa]|todos los|services?|servicios|siempre|ultimo|unico dueno y)\b[^.\n]{0,40}\b(?:services?|servicios?|taller(?:es)?|concesionari[oa]s?|representante|casa) oficial(?:es)?\b|^(?:\W*)(?:con )?(?:services?|servicios?) oficial(?:es)?\b(?! (?:de )?(?:kia|great|hyundai|chery|byd|[a-z]+ (?:y|en))\b)|\b(?:services?|servicios) oficiales\b/gm],
  ["service_al_dia", /\b(?:services?|servicios?|mantenimientos?)(?: \w+){0,3} (?:al dia|en fecha|en tiempo y forma|hechos|realizados|recien (?:hecho|realizado)s?)\b|\b(?:recien|con) (?:el )?services? (?:hecho|realizado|completo)s?\b/g],
  ["garantia_fabrica", /\bgarantia (?:\w+ ){0,2}(?:de fabrica|oficial|de la marca|del fabricante)\b|\b(?:aun |sigue |todavia |vehiculo |auto |moto )?en garantia\b(?! (?:mecanica))|\bgarantia (?:vigente|restante)\b/g],
  ["garantia", /\bgarantia (?:\w+ ){0,3}(?:\d{1,2}|seis|tres|doce|un) (?:mes(?:es)?|anos?)\b|\bgarantia (?:mecanica|escrita|de (?:motor|caja))\b|\b\d{1,2} (?:meses|anos?) de garantia\b/g],
  ["descuenta_iva", /\b(?:descuenta|dta\.?|dto\.?|discrimina|con|deduce|deducible de|descontar|desc\.?) (?:el )?iva\b|\biva (?:descontable|deducible)\b/g],
  ["listo_transferir", /\b(?:list[oa]s?|pront[oa]s?) (?:y )?(?:para|a) (?:transferir|transferencia|escriturar)\b|\btitulos? (?:\w+ ){0,2}(?:al dia|pront[oa]s?|en regla|listos?|en mano|a mi nombre|impecables)\b|\b(?:papeles|documentacion)(?: \w+){0,2} (?:al dia|en regla|en orden)\b/g],
];
/** A part with its own warranty: "batería en garantía", "cubiertas nuevas en garantía". */
const PART_WARRANTY = /\b(?:bateria|cubiertas?|neumaticos?|alternador|caja|motor|embrague|bomba|turbo|radio|pantalla|bujes|vidrios|antirrobo|alarma|trabajos?|reparacion|arreglos?|service|moura)\b[^.\n]{0,90}$/;
/** "Garantía vigente hasta diciembre 2025", read after that year. */
const ends = (text: string, match: RegExpMatchArray): number => Number(text.slice(match.index!, match.index! + match[0].length + 40).match(/\bhasta\b[^.\n]{0,24}\b(20\d\d)\b/)?.[1] ?? Infinity);

export function vehicleClaims(title: string, description: string, year = new Date().getFullYear()): AdvertClaim[] {
  // "Recibimos tu usado siempre que tenga la documentación en regla" is about another car.
  const text = plain(`${title}\n${description}`).replace(/\bsiempre que (?:tenga|cuente)[^.\n]*/g, " ");
  const claims = new Set<AdvertClaim>([...trade(text), ...negotiable(text), ...read(text, VEHICLE)]);
  for (const claim of ["garantia_fabrica", "garantia"] as const) {
    const pattern = VEHICLE.find(([name]) => name === claim)![1];
    const own = [...text.matchAll(pattern)].some(match =>
      !denied(text, match.index!) && !/^[\w ]{0,12}\b(?:vencid|vencio|termin|expir|caduc)/.test(text.slice(match.index! + match[0].length)) && ends(text, match) >= year && !PART_WARRANTY.test(text.slice(Math.max(0, match.index! - 90), match.index!)));
    if (!own) claims.delete(claim);
  }
  // The wider claim goes with the narrower one, so a search for "con garantía" finds the factory's too.
  if (claims.has("garantia_fabrica")) claims.add("garantia");
  if (claims.has("service_oficial")) claims.add("service_al_dia");
  return [...claims];
}

const HOME: readonly Reader[] = [
  ["a_estrenar", /(?<!\b(?:como|casi|practicamente|impecable|proxim[oa]|proximos|cocina|bano) )\ba estrenar\b(?! en (?:20|el ano))/g],
  ["a_reciclar", /(?<!\b(?:cocina|banos?|garage|galpon|apartamento al fondo) )\b(?:a|para|ideal|necesita) (?:reciclar|refaccionar|reformar|restaurar)\b(?! (?:la|el|los|las|con posib))/g],
  ["vista_mar", /(?<!\b(?:rooftop|azotea|piscina|solarium|sum|barbacoa|amenities|gimnasio)\b[^.\n]{0,40})\bvistas? (?:\w+ ){0,3}(?:al|del|hacia el) (?:mar|oceano)\b/g],
];
const ONE_FLOOR = /\ben una (?:sola |unica )?planta\b|\btod[oa] en planta baja\b|\bsin escaleras\b/;
const GROUND = /\b(?:apartamento|apto\.?|unidad(?: \w+)?|ubicad[oa]|ph|monoambiente)\b[^.\n]{0,25}\b(?:en|,) planta baja\b(?! (?:y|e|con (?:entrepiso|altillo)))/;
const TWO_FLOORS = /\bplanta alta\b|\bduplex\b|\btriplex\b|\bdos (?:plantas|niveles)\b|\bsegunda planta\b/;
const FRONT = /(?<!\bvista )\b(?:apartamento|apto\.?|unidad(?:es)?|monoambiente|piso|disposicion|ubicad[oa]|orientad[oa]|orientacion|todo|todoa|dormitorios?|living|luminoso)\b[^.\n]{0,25}\bal (?:frente|fte)\b|^al frente\b/gm;
const STAIRS = /\bsin ascensor\b|\bno (?:tiene|hay|posee|cuenta con) ascensor\b|\b(?:primer|segundo|tercer|cuarto|1er|2do|3er|4to|[1-4][°º.]*) (?:piso )?(?:al frente |al contrafrente )?por escaleras?\b/;
/** Where an apartment is in its building. A house is always "al frente" and its stairs are its own. */
const place = (text: string, house: boolean): AdvertClaim[] => [
  ...(ONE_FLOOR.test(text) || (!house && GROUND.test(text) && !TWO_FLOORS.test(text)) ? ["planta_baja" as const] : []),
  ...(!house && states(text, FRONT) ? ["al_frente" as const] : []),
  ...(!house && STAIRS.test(text) ? ["por_escalera" as const] : []),
];

/** Let when it is sold. "Ideal para renta" and "potencial de renta" are about what it could do. */
const LET = /\b(?:se vende |venta |vendo |apartamento |unidad |actualmente )?(?:con|c\/) ?renta\b(?! (?:asegurada en dolares|potencial|estimada|garantizada|proyectada|variable))|\b(?:actualmente|se encuentra|esta|hoy|unidad)(?: \w+){0,2} (?:alquilad[oa]|arrendad[oa]|con inquilinos?)\b|\bcontrato (?:de alquiler |vigente )(?:\w+ ){0,2}hasta\b/g;
const PROMOTED = /\bviviendas? (?:de interes social|promovidas?)\b|\bley (?:de )?(?:vivienda promovida|vis|18\.?795)\b|\b(?:amparad[oa] (?:en|por)|bajo|regimen|beneficios?) (?:\w+ ){0,3}(?:18\.?795|vis\b|vivienda promovida|anv)/g;

export function homeSaleClaims(title: string, description: string, house = false): AdvertClaim[] {
  const text = plain(`${title}\n${description}`);
  // Let today and handed over empty: the buyer gets no tenant.
  const emptied = /\b(?:se )?entrega(?:ra|ndo)? (?:\w+ )?(?:desocupad|libre\w*(?! de (?:todo |toda )?(?:gravam|deuda|hipotec|embargo|carga))|vaci|sin inquilin)/.test(text);
  const rented = !emptied && [...text.matchAll(LET)].some(match => !/\bno\b/.test(match[0]) && !denied(text, match.index!) && !/\b(?:potencial|ideal|excelente|buena|alta|inversion)\s*$/.test(text.slice(Math.max(0, match.index! - 14), match.index!)));
  return [...new Set<AdvertClaim>([
    ...trade(text), ...negotiable(text),
    ...(rented ? ["con_renta" as const] : []),
    ...(states(text, PROMOTED) ? ["vivienda_promovida" as const] : []),
    ...read(text, HOME), ...place(text, house),
  ])];
}

const RENTAL: readonly Reader[] = [
  ...HOME.filter(([claim]) => claim !== "a_reciclar"),
  ["estudiantes", /\b(?:ideal|apto|acepta|se aceptan?|para|perfecto|recibe|permite)\b[^.\n]{0,25}\bestudiantes?\b/g],
  ["servicios_incluidos", /\b(?:incluyen?|incluyendo|incluid[oa]s?:?)(?: (?:el|la|los|consumo|consumos|de|del|gastos|comunes|y|e|en|precio|servicios?|cable|gas))*:? (?:agua(?! caliente)|luz|ose|ute|wi-?fi|internet)\b|\b(?:agua|luz|ose|ute|wi-?fi|internet)(?:(?:,| y| e)? (?:agua|luz|ose|ute|wi-?fi|internet|cable|gas))* (?:ya |esta |estan )?incluid[oa]s?\b/g],
];
export interface RentalTermsSaid {
  /** Shortest contract it offers, in months. */
  contractMonths: number | null;
  /** Months of rent asked as a deposit. */
  depositMonths: number | null;
}
const WORDS: Readonly<Record<string, number>> = { un: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, doce: 12, veinticuatro: 24 };
const amount = (raw: string): number => WORDS[raw] ?? Number(raw);
const COUNT = String.raw`(\d{1,2}|un|dos|tres|cuatro|cinco|seis|doce|veinticuatro)`;
const CONTRACT = new RegExp(String.raw`\b(?:contratos?|plazo|alquiler minimo|minimo|estadia minima)(?: (?:de|por|a|anual|minimo|minima|alquiler|inicial|es))*:? ${COUNT}(?: \(\w+\))? (meses|mes|anos?)\b`, "g");
const DEPOSIT = new RegExp(String.raw`\bdepositos?(?: (?:de|en|bancario|brou|por|garantia|equivalente a|a))*:? ${COUNT}(?: \(\w+\))? (?:mes(?:es)?|alquiler(?:es)?)\b|(?<!/|\d)\b${COUNT} (?:mes(?:es)? )(?:de|en) (?:deposito|garantia)\b`, "g");

const single = (text: string, pattern: RegExp, min: number, max: number): number | null => {
  const values = new Set<number>();
  for (const match of text.matchAll(pattern)) {
    const raw = match[1] ?? match[2];
    if (!raw) continue;
    const value = amount(raw) * (/^ano/.test(match[2] ?? "") ? 12 : 1);
    if (value >= min && value <= max) values.add(value);
  }
  return values.size ? Math.min(...values) : null;
};

export function rentalClaims(title: string, description: string, house = false): { claims: AdvertClaim[]; terms: RentalTermsSaid } {
  const text = plain(`${title}\n${description}`);
  const contractMonths = single(text, CONTRACT, 3, 60);
  return {
    claims: [...new Set([...read(text, RENTAL), ...place(text, house), ...(contractMonths !== null && contractMonths <= 12 ? ["contrato_1_ano" as const] : [])])],
    terms: { contractMonths, depositMonths: single(text, DEPOSIT, 1, 12) },
  };
}

/** Used goods: what Marketplace sellers write in two lines. */
export function goodsClaims(title: string, description: string): AdvertClaim[] {
  const text = plain(`${title}\n${description}`);
  return [...trade(text), ...negotiable(text), ...(read(text, VEHICLE.filter(([claim]) => claim === "garantia")))];
}
