// Pure parsing for Mercado Libre used-car cards. Every rule was measured on the 2,279-card sample
// of 2026-09-16 (see the spec): version-by-title agreed with ML's own facet 494 of 498 times, and
// 47 cards carried placeholder km such as 111.111.
import { plainDigits } from "../plainDigits";
import type { CarCurrency, CarFuel, CarKmQuality, CarSellerType, CarTextFlag, CarTransmission } from "./types";

export function fold(text: string): string {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function slugify(text: string): string {
  return fold(text).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** " word word " with dots kept ("1.0" survives), so whole-word matching is a plain includes(). */
export function wordText(text: string): string {
  return ` ${fold(text).replace(/[^a-z0-9.]+/g, " ").trim()} `;
}

const TURBO = /\b(turbo|tsi|tfsi|thp)\b/;

/** "1.0T", "1.6", "EV" (0.0 is how ML writes electric versions) or null. */
export function engineOf(title: string): string | null {
  const text = fold(title);
  const match = /(?:^|[^\d.])(\d\.\d)(?!\d)\s*(t\b|turbo\b|tsi\b|tfsi\b|thp\b)?/.exec(text);
  if (!match) return null;
  if (match[1] === "0.0") return "EV";
  return `${match[1]}${match[2] || TURBO.test(text) ? "T" : ""}`;
}

/** The model's SHORT_VERSION name found in the title. The longest wins only if it contains the rest. */
export function trimOf(title: string, vocabulary: readonly string[]): string | null {
  const text = wordText(title);
  const names = [...new Set(vocabulary.map(name => wordText(name).trim()).filter(Boolean))];
  const hits = names.filter(name => text.includes(` ${name} `)).sort((a, b) => b.length - a.length);
  if (!hits.length) return null;
  const [top, ...rest] = hits;
  return rest.every(hit => ` ${top} `.includes(` ${hit} `)) ? top! : null;
}

export function trimLabel(trim: string | null, vocabulary: readonly string[]): string | null {
  if (!trim) return null;
  return vocabulary.find(name => wordText(name).trim() === trim) ?? trim;
}

/** Placeholder km (1, 111, 111.111…) never enters a statistic. */
export function kmQuality(km: number | null): CarKmQuality {
  if (km === null || !Number.isFinite(km)) return "unknown";
  if (km < 1_000 || km > 1_000_000 || /^(\d)\1+$/.test(String(Math.round(km)))) return "placeholder";
  return "ok";
}

export function transmissionOf(label: string): CarTransmission | null {
  const text = fold(label);
  if (/\bmanual\b/.test(text)) return "manual";
  if (/automat|\bcvt\b|\bdht\b|secuencial/.test(text)) return "automatica";
  return null;
}

/**
 * The fuel of a LABEL: a source's own "Combustible" field or an ML card label, where "Eléctrico"
 * can only mean the car. Free text (a title, a description) goes through fuelFromText instead.
 */
export function fuelOf(label: string): CarFuel | null {
  const text = fold(label);
  if (/hibrido/.test(text)) return "hibrido";
  if (/electrico/.test(text)) return "electrico";
  return combustionFuelOf(text);
}

function combustionFuelOf(folded: string): CarFuel | null {
  if (/\bgnc\b/.test(folded)) return "gnc";
  if (/diesel/.test(folded)) return "diesel";
  if (/nafta|gasolina/.test(folded)) return "nafta";
  return null;
}

/*
 * In an advert's prose "eléctrico" is almost always EQUIPMENT: "vidrios eléctricos", "espejos
 * eléctricos", "cierre centralizado eléctrico". Read as the fuel it made a 1997 Gol G2 1.6, a Fiat
 * Strada "1.6 NAFTA" and a Peugeot 206 XRD electric cars: on 2026-12-02, 203 of the 708 "electric"
 * cars of the directory were from 2016 or before, almost all from Facebook, and each one also got
 * engine "EV" and so the wrong cohort. In prose the word only counts as the fuel when the advert
 * says it of the CAR.
 */
const EV_EQUIPMENT =
  "(?:vidrios?|cristales|ventanillas?|levanta ?vidrios?|alza ?vidrios?|espejos?|retrovisor(?:es)?|cierres?|cerraduras?|asientos?|butacas?|techo|sunroof|porton|puertas?|direccion|freno(?: de mano)?|antena|baul|valija|tapa|calefaccion|bomba|regulacion|plegado|ajuste|traba)";
const EV_STRONG = [
  /\b100 ?% ?electric[oa]s?\b/,
  /\b(?:auto|vehiculo|coche|camioneta|utilitario|furgon|suv|carro)s? (?:100 ?% )?electric[oa]s?\b/,
  /\b(?:motorizacion|propulsion|combustible|tipo de motor) ?:? ?electric[oa]\b/,
  /\bcero emisiones\b/,
  /\b\d{2,3}(?:[.,]\d)? ?kwh\b/,
];
const EV_IN_TITLE = /\belectric[oa]\b/;
const EV_AS_EQUIPMENT = new RegExp(`${EV_EQUIPMENT}(?: [a-z0-9]+){0,3} electric[oa]s?\\b|\\belectric[oa]s? ${EV_EQUIPMENT}`);
/** "Tomo auto eléctrico", "permuto por eléctrico": the car the seller WANTS, not the one sold. */
const WANTED_IN_TRADE = /\b(?:tomo|permut[oa]|acepto|aceptamos|recibo|cambio)\b[^.!|\n]{0,25}?electric[oa]s?\b/g;
/** A displacement in the title ("1.6", "2.0 TSI") is an engine that burns something. */
const DISPLACEMENT = /(?:^|[^\d.])[1-9][.,]\d(?![\d.,])/;
/** "Motor 1.5", "1600 cc", "1.6 16v" anywhere in the advert: an engine that burns something. */
const STATED_ENGINE = /\bmotor (?:de )?[1-9][.,]\d\b|\b[1-9][.,]\d ?(?:cc|l|lts|litros|turbo|tsi|16v|8v|mpi)\b|\b\d{3,4} ?cc\b|\bcilindrada\b/;
/** No electric car was sold used in Uruguay before this; an older one saying "eléctrico" means a part. */
const FIRST_EV_YEAR = 2010;

/**
 * The fuel of free text: an advert's title, alone or followed by its description. Precision over
 * recall: an electric car whose advert never says so of the car stays without a fuel, which costs
 * one filter hit; a petrol car labelled electric lies on its card and poisons its cohort.
 */
export function fuelFromText(text: string, options: { title?: string | null; year?: number | null } = {}): CarFuel | null {
  const folded = fold(text).replace(WANTED_IN_TRADE, " ");
  if (/\bhibrid[oa]s?\b|\bhybrid\b|\b[pm]?hev\b/.test(folded)) return "hibrido";
  const title = fold(options.title ?? text).replace(WANTED_IN_TRADE, " ");
  const canBeElectric =
    !DISPLACEMENT.test(title) && !STATED_ENGINE.test(folded) && (options.year == null || options.year >= FIRST_EV_YEAR);
  if (canBeElectric) {
    if (EV_STRONG.some(pattern => pattern.test(folded))) return "electrico";
    const plainTitle = title.replace(/[^a-z0-9%.,]+/g, " ");
    if (EV_IN_TITLE.test(plainTitle) && !EV_AS_EQUIPMENT.test(plainTitle)) return "electrico";
  }
  return combustionFuelOf(folded);
}

export function parsePrimaryAttribute(value: string, maxYear: number): { year: number | null; km: number | null } {
  const [yearText = "", kmText = ""] = String(value || "").split("|").map(part => part.trim());
  const year = /^\d{4}$/.test(yearText) && Number(yearText) >= 1950 && Number(yearText) <= maxYear ? Number(yearText) : null;
  const digits = kmText.replace(/[^\d]/g, "");
  return { year, km: digits && /km/i.test(kmText) ? Number(digits) : null };
}

const DEPARTMENT_CODES: Readonly<Record<string, string>> = {
  AR: "Artigas", CA: "Canelones", CL: "Cerro Largo", CO: "Colonia", DU: "Durazno", FS: "Flores", FL: "Florida",
  LA: "Lavalleja", MA: "Maldonado", MO: "Montevideo", PA: "Paysandú", RN: "Río Negro", RI: "Rivera", RO: "Rocha",
  SA: "Salto", SJ: "San José", SO: "Soriano", TA: "Tacuarembó", TT: "Treinta y Tres",
};
export const CAR_DEPARTMENTS: readonly string[] = Object.values(DEPARTMENT_CODES).sort((a, b) => a.localeCompare(b, "es"));

const departmentNamed = (name: string): string | null => CAR_DEPARTMENTS.find(d => fold(d) === fold(name.trim())) ?? null;

/** "Barrio, MO • Concesionaria" | "Barrio - Montevideo" | "Barrio, Montevideo". */
export function parseCarLocation(text: string): { neighborhood: string | null; department: string | null; sellerType: CarSellerType | null } {
  const clean = String(text || "").replace(/\{[^}]*\}/g, "").replace(/\s+/g, " ").trim();
  const [place = "", seller = ""] = clean.split("•").map(part => part.trim());
  const sellerType: CarSellerType | null = /concesionaria/i.test(seller) ? "dealer" : /particular|due[nñ]o/i.test(seller) ? "private" : null;
  let neighborhood: string | null = null;
  let department: string | null = null;
  const coded = /^(.*),\s*([A-Z]{2})$/.exec(place);
  const dashed = /^(.*?)\s+-\s+(.+)$/.exec(place);
  const comma = /^(.*),\s*(.+)$/.exec(place);
  if (coded) {
    neighborhood = coded[1]!.trim();
    department = DEPARTMENT_CODES[coded[2]!] ?? null;
  } else if (dashed && departmentNamed(dashed[2]!)) {
    neighborhood = dashed[1]!.trim();
    department = departmentNamed(dashed[2]!);
  } else if (comma && departmentNamed(comma[2]!)) {
    neighborhood = comma[1]!.trim();
    department = departmentNamed(comma[2]!);
  } else {
    department = departmentNamed(place);
  }
  if (!neighborhood || (department && fold(neighborhood) === fold(department))) neighborhood = null;
  return { neighborhood, department, sellerType };
}

const NEGATION = /\b(no|nunca|sin|jamas|cero|libre de|ni|tampoco|nada)\s+(?:[a-z]+\s+){0,2}$/;

/**
 * Lowercased and unaccented WITHOUT moving a single offset: every code unit maps to exactly one, so
 * a match index here is an index in `text` and the seller's own sentence can be quoted back from it.
 * A character whose lowercase or decomposition is not one code unit is left as it is rather than
 * shifting everything after it.
 */
export function foldOffsets(text: string): string {
  const source = String(text || "");
  let out = "";
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!;
    const lower = char.toLowerCase();
    const plain = (lower.length === 1 ? lower : char).normalize("NFD").replace(/[̀-ͯ]/g, "");
    out += plain.length === 1 ? plain : char;
  }
  return out.replace(/[^a-z0-9$.,]/g, " ");
}

/** Every occurrence of `source` that is not negated ("sin deuda", "nunca chocado" never count). */
export function affirmedMatches(text: string, source: string): Array<{ index: number; length: number }> {
  const pattern = new RegExp(source, "g");
  const found: Array<{ index: number; length: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const before = text.slice(Math.max(0, match.index - 40), match.index);
    if (!NEGATION.test(before)) found.push({ index: match.index, length: match[0].length });
    if (match.index === pattern.lastIndex) pattern.lastIndex++;
  }
  return found;
}

function affirmed(text: string, source: string): boolean {
  return affirmedMatches(text, source).length > 0;
}

// Plural/gender tolerant on purpose: `rueda\b` never matched "Ruedas" in the chair directory.
/** Las marcas del texto que sacan a un aviso de toda comparación (oportunidades, mercado, oferta de automotora). */
export const EXCLUDING_FLAGS: ReadonlySet<CarTextFlag> = new Set<CarTextFlag>(["damaged", "financing", "foreign_plate", "paperwork", "price_mismatch", "recovered"]);

const DESCRIPTION_FLAGS: ReadonlyArray<[CarTextFlag, string]> = [
  // 2026-09-17: the largest gaps of the first live run were damaged cars this used to miss —
  // "SIN AIRBAGS POR SINIESTRO. El choque fue de atras", "NO tiene los airbags", "puertas para repararla".
  ["damaged", "\\b(chocad[oa]s?|choques?|chocamos|siniestros?|accidentad[oa]s?|a reparar\\w*|para reparar\\w*|a arreglar|para repuestos?|por partes|no arranca|siniestrad[oa]s?|incendiad[oa]s?|inundad[oa]s?|para desarme|(?:motor|caja) (?:fundid[oa]|rot[oa]|trancad[oa]|a reparar)|sin (?:los |el |las )?airbags?|no tiene (?:los |el |las )?airbags?|airbags? (?:reventad|activad|disparad|explotad)[oa]s?|airbags? rot[oa]s?|faltan? (?:el |los |las |los dos |un |una )?airbags?|(?:rompio|rompieron|saltaron) (?:el |los |las |un |los dos )?airbags?)\\b"],
  ["recovered", "\\b(recuperad[oa]s? (?:de|por|del) (?:robo|hurto|seguro|aseguradora)|de aseguradora|ex seguro)\\b"],
  // "Matrículas entregadas": the plates were surrendered, the car cannot circulate. "Sin chapa" is NOT
  // here on purpose: "sin chapa ni pintura" means original bodywork.
  // A stated debt with an amount ("Deuda 40mil pesos", "tiene una deuda total de 52000") and "solo
  // libreta" (no title yet) explained two and one of the first 64 live opportunities.
  ["paperwork", "\\b(sin (?:papeles|titulo|libreta|documentos|matriculas?|placas?)|con deudas?|tiene (?:una |alguna )?deudas?|deudas? (?:total )?(?:de )?(?:u?\\$s?\\s?)?[1-9]\\w*|debe (?:u?\\$s?\\s?)?[1-9]\\w*|solo (?:con )?libreta|embargad[oa]s?|remate|leasing|sucesion|(?:matriculas?|placas?|chapas?) (?:entregad|retirad|depositad)[oa]s?)\\b"],
  ["foreign_plate", "\\b(?:chapa|placa|matricula|patente|empadronad[oa])s? (?:en |de )?(?:argentin[oa]|brasil(?:en[oa]|er[oa])?|paraguay[oa]?|extranjer[oa])\\b"],
];

const flatText = (text: string): string => ` ${fold(text).replace(/[^a-z0-9$.,]+/g, " ").replace(/\s+/g, " ").trim()} `;

export function descriptionFlags(text: string): CarTextFlag[] {
  const flat = flatText(text);
  return DESCRIPTION_FLAGS.filter(([, source]) => affirmed(flat, source)).map(([flag]) => flag).sort();
}

function amountOf(text: string): number {
  return Number(text.replace(/[.,](?=\d{3}\b)/g, "").replace(/[^\d]/g, ""));
}

// "Entrega Inmediata" / "Retira Ya" are delivery timing, not a down payment: the keyword only
// counts when an amount sits right next to it (at most one connector word and an optional
// currency marker in between). Runs against the UNSTRIPPED text: `stripped` eats "7.990" as if
// it were an engine displacement ("\d\.\d\w*"), which would hide the very amount we're looking for.
const FINANCING_KEYWORD_AMOUNT = /\b(?:entrega|anticipo|retira\w*)\b(?:\s+(?:de|con|minima|solo|y)\b)?(?:\s+(?:u\$u|u\$s|u\$d|us\$|usd|\$))?\s+(?:\d[\d.,]*\d|\d{2,})\b/;
// "Usd 5500 Cuotas En Pesos": a currency amount landing directly on "cuotas" (or one word away).
const FINANCING_CURRENCY_BEFORE_CUOTAS = /\b(?:u\$u|u\$s|u\$d|us\$|usd)\s+(?:\d[\d.,]*\d|\d{2,})\b(?:\s+\S+)?\s+(?:cuotas?|cuot)\b/;

/** Title-only signals: a down payment in the headline, or a second price that is not the listed one. */
export function titleFlags(title: string, price: number, currency: CarCurrency): CarTextFlag[] {
  const flags = new Set<CarTextFlag>(descriptionFlags(title));
  const text = flatText(title);
  const stripped = text
    .replace(/\b(19|20)\d{2}\b/g, " ")
    // Engine displacement ("1.6t", "1.8"): single digit either side of the dot, letters only
    // after it — never `\w*`, which also eats digits and would swallow a thousands-dot amount
    // like "7.990" as if it were "7.9" plus a suffix.
    .replace(/\b\d\.\d[a-z]*\b/g, " ")
    .replace(/\b\d+ ?(cv|hp|p|puertas|km|kms|v)\b/g, " ")
    .replace(/\b\dx\d\b/g, " ");
  if (FINANCING_KEYWORD_AMOUNT.test(text) || FINANCING_CURRENCY_BEFORE_CUOTAS.test(text)) flags.add("financing");
  if (currency === "USD") {
    const pattern = /(?:u\$[sd]|us\$|\busd|\bdolares?)\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,6})/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(stripped))) {
      const amount = amountOf(match[1]!);
      if (amount > 0 && Math.abs(amount - price) > price * 0.02) flags.add("price_mismatch");
    }
  }
  return [...flags].sort();
}

/** Phones as Uruguayan sellers write them, whatever the characters their digits are drawn with. */
export function stripPhones(text: string): string {
  return plainDigits(text)
    // Mobiles: "099 123 456", "099.123.456", "(099) 123-456", "+598 99 123 456".
    .replace(/(?<!\d)(?:\(?\+?598\)?[\s.-]*)?\(?0?9\d\)?(?:[\s.-]?\d){6}(?!\d)/g, " ")
    // También en citas sin la etiqueta original, cubrir los fijos separados en grupos de dos.
    .replace(/(?<!\d)(?:\(?\+?598\)?[\s.-]*)?[24] ?\d{3}[ .-]\d{2}[ .-]\d{2}(?!\d)/g, " ")
    // Landlines ("2901 2345", "4732 1234"), but never a pair of years ("2019 2020").
    .replace(/(?:\+?598[\s.-]?)?\b(?!(?:19|20)\d{2}[\s.-]?(?:19|20)\d{2}\b)[24]\d{3}[\s.-]?\d{4}\b/g, " ");
}

/** E-mails and the messaging links that carry a phone or a redirect: "wa.me/59899123456", "bit.ly/x". */
export function stripContactLinks(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, " ")
    .replace(/(?:https?:\/\/)?\b(?:wa\.me|api\.whatsapp\.com|bit\.ly|t\.me|linktr\.ee|tinyurl\.com)\/?\S*/gi, " ");
}

/** Titles are seller prose: drop phone numbers, emails and links before anything is published. */
export function cleanPublicText(text: string): string {
  // Emails first: a bare-domain strip below would otherwise eat "b.com" out of "a@b.com" and
  // leave the dangling "a@" behind.
  const linkless = stripContactLinks(String(text || ""))
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/www\.\S+/gi, " ")
    // Bare domain tokens with an optional path ("autosdelsur.com.uy/oferta-123"). A letter is required
    // before the dot so "1.6" or "111.111" never match, and "Full.Com" (a title idiom) is kept.
    .replace(/\b(?!full\.)[a-z0-9-]*[a-z][a-z0-9-]*\.(?:com\.uy|com|uy|net|org)\b(?:\/\S*)?/gi, " ");
  return stripPhones(linkless)
    .replace(/\s+/g, " ")
    // Close the gap a removed token leaves before punctuation, but never glue ".0" or ".1.8" to a word.
    .replace(/\s+([,.;:])(?=\s|$)/g, "$1")
    .trim();
}
