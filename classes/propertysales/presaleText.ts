// What an advert of a home not yet built says about its delivery and its closing costs. Pure.
// Adverts write both almost as a form: "Entrega estimada: marzo 2028. Gastos de ocupación: 4,5%".
import { flatten } from "../rentals/normalize";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const MONTH = "(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|agoto|sep?tiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sept?|set|oct|nov|dic)";
const WHEN = new RegExp([
  `(?:\\d{1,2}/)?(?<number>0?[1-9]|1[0-2])/(?<year1>20\\d{2})`,
  `\\b(?<month>${MONTH})\\.?(?:\\s*(?:de|del|,|/|-))?\\s*(?<year2>20\\d{2})`,
  `(?<part>primer|1er|1o|1|segundo|2do|2o|2|tercer|3er|3|cuarto|4to|4|ultimo)\\s*(?<unit>semestre|trimestre|cuatrimestre)(?:\\s+del?)?\\s*(?:ano\\s+)?(?<year3>20\\d{2})`,
  `(?<edge>principios?|comienzos?|inicios?|mediados|fines|finales|fin)(?:\\s+del?)?\\s*(?:ano\\s+)?(?<year4>20\\d{2})`,
  `\\b(?<year5>20\\d{2})\\b`,
].join("|"), "g");
/** "Gastos de ocupación" is a cost, not a date. */
const TRIGGER = /(?<!(?:gastos?|gtos?\.?|conexion(?:es)?|cargos?) (?:de |por |y )?(?:la )?)(?<!des)(?:entrega|ocupacion|posesion|finalizacion|terminacion|estrena(?:r|s)?|a estrenar en)/g;
const PARTS: Record<string, number> = { primer: 1, "1er": 1, "1o": 1, "1": 1, segundo: 2, "2do": 2, "2o": 2, "2": 2, tercer: 3, "3er": 3, "3": 3, cuarto: 4, "4to": 4, "4": 4 };
const UNIT = { semestre: 6, trimestre: 3, cuatrimestre: 4 } as const;
/** Between the word and the date: a tax benefit, a lease or a guaranteed rent, not the delivery. */
const OTHER_DATE = /\b(?:inmediat[ao]|hasta|alquilad[ao]s?|arrendad[ao]s?|renta)\b/;
/** The day a home that exists is free: "se entrega a partir de marzo 2027". */
const FROM_DATE = /\b(?:a partir de|desde)\b/;
/** What comes right before a year alone. Without it, it may be the number of a street. */
const BEFORE_YEAR = /(?:^|[:=,(-]|\b(?:en|para|hacia|durante|ano|el|de|del|estimad[ao]|previst[ao]|probable|aproximad[ao]|y|o|a))\s*$/;
/** How far from its word a date still belongs to it. */
const REACH = 70;

/** The last month a date may mean: "2028" alone is its December. */
function monthOf(found: Record<string, string | undefined>): string {
  const year = found.year1 ?? found.year2 ?? found.year3 ?? found.year4 ?? found.year5;
  let month = 12;
  if (found.number) month = Number(found.number);
  else if (found.month) month = MONTHS.indexOf(found.month.replace(/^sep.*/, "set").slice(0, 3)) + 1;
  else if (found.part && found.part !== "ultimo") month = Math.min(12, PARTS[found.part]! * UNIT[found.unit as keyof typeof UNIT]);
  else if (found.edge?.startsWith("med")) month = 7;
  else if (found.edge && !found.edge.startsWith("fin")) month = 3;
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Every delivery it mentions, in the order of the text. `strict`: without the day an existing home is free. */
function deliveries(text: string, strict = false): string[] {
  const own = flatten(text), found: string[] = [];
  for (const trigger of own.matchAll(TRIGGER)) {
    const after = own.slice(trigger.index + trigger[0].length, trigger.index + trigger[0].length + REACH);
    // Another sentence, or the next line of a payment plan ("entrega 20%, 36 cuotas...").
    const clause = after.split(/[;|%•!]|\.(?=\s|$)/)[0]!;
    const months = [...clause.matchAll(WHEN)].flatMap(match => {
      const before = clause.slice(0, match.index);
      if (OTHER_DATE.test(before) || (strict && FROM_DATE.test(before))) return [];
      return match.groups!.year5 && !BEFORE_YEAR.test(before) ? [] : [monthOf(match.groups!)];
    });
    // "Diciembre 2026 - marzo 2027": the later one is the one to count on.
    const last = months.sort().at(-1);
    if (last) found.push(last);
  }
  return found;
}
/** The month its advert gives for delivery, "2028-03". Null when it says none, or only one already past. */
export function deliveryMonth(text: string, readAt: string, strict = false): string | null {
  const current = readAt.slice(0, 7), latest = `${Number(readAt.slice(0, 4)) + 8}-12`;
  return deliveries(text, strict).find(month => month >= current && month <= latest) ?? null;
}

const READY = /\b(?:entrega|ocupacion|posesion) (?:es )?(?:ya|inmediata)\b/;
/**
 * Its own words say it exists: it is handed over now, or the only delivery it gives has passed. A tower still to come
 * wins over the finished one beside it, and "24 meses desde abril 2026" is when the works start.
 */
export function saysFinished(text: string, readAt: string): boolean {
  if (deliveryMonth(text, readAt, true) !== null) return false;
  return READY.test(flatten(text)) || (deliveries(text, true).length > 0 && deliveryMonth(text, readAt) === null);
}

const COST_OF = "(?:gastos?|gtos?\\.?)\\s+(?:de|por)\\s+(?:la\\s+)?", OCCUPANCY = `${COST_OF}ocupacion`, COST = `${COST_OF}(?:ocupacion|conexion(?:es)?)`;
/** The commission of the agency is another percentage. */
const SAME_COST = "(?:(?!\\b(?:ni|honorarios?|comision(?:es)?|inmobiliaria)\\b)[^.%\\d]){0,45}?";
const COST_THEN_PCT = new RegExp(`(?:${COST}|\\bconexion(?:es)?\\b)${SAME_COST}(\\d{1,2}(?:[.,]\\d{1,2})?)\\s*%`);
const PCT_THEN_COST = new RegExp(`(\\d{1,2}(?:[.,]\\d{1,2})?)\\s*%\\s*(?:(?:de|del|por|en|para|concepto|los|las|correspondientes?|a)\\s+){0,3}(?:${COST}|conexion(?:es)?\\b|ocupacion y conexion)`);
/** Included in the price, or not charged at all. */
const included = (cost: string) => new RegExp(`\\b(?:sin|no (?:se )?(?:tiene|cobran?|pagan?|hay|lleva)|sin sobrecostos como)\\s+${cost}|(?<!\\bno\\s(?:se\\s|los\\s)?)(?<!\\bni\\s)\\bincluyen?\\s+(?:los\\s+)?${cost}|${cost}\\s+(?:ya\\s+)?(?:estan\\s+)?(?<!no\\s)inclu[iy]d`);
const INCLUDED = included(OCCUPANCY), CONNECTIONS_INCLUDED = included(COST);

/** What is paid on top of the price when the home is handed over, in percent of it. Null when the advert does not say. */
export function occupancyCostPct(text: string): number | null {
  const own = flatten(text);
  if (INCLUDED.test(own)) return 0;
  for (const pattern of [COST_THEN_PCT, PCT_THEN_COST]) {
    const pct = Number(pattern.exec(own)?.[1]?.replace(",", "."));
    // Over that it is a share of the payment plan.
    if (pct >= 1 && pct <= 8) return pct;
  }
  // After the percentage: "5 % gastos de ocupación (incluye gastos de conexión)" is 5.
  return CONNECTIONS_INCLUDED.test(own) ? 0 : null;
}

const PRESALE = /\b(?:precios?|valor(?:es)?|etapa|venta|inversion|proyecto|unidad(?:es)?|oportunidad) (?:(?:de|en|a|desde) )?pozo\b|\ben (?:el )?pozo\b|\bpozo ?\.? ?(?:estrena|lanzamiento)\b/;
/** A well, or the light shaft of a building. */
const WELL = /\bpozo (?:de|semi ?surgente|surgente|artesiano|perforado|propio|para|con|ciego|negro)\b|\bagua (?:de|en) pozo\b/;
/** The advert sells a home that does not exist yet, in its own words. */
export function soldBeforeBuilt(text: string, readAt: string): boolean {
  const own = flatten(text), delivery = deliveryMonth(text, readAt, true);
  if (delivery !== null) return delivery > readAt.slice(0, 7);
  return PRESALE.test(own) && !WELL.test(own) && !saysFinished(text, readAt);
}

/** It says it is under the promoted-housing law (18.795). */
export const saysPromoted = (text: string): boolean =>
  /\b18[. ]?795\b|\bviviendas? (?:de interes social|promovidas?)\b/.test(flatten(text));
