// The financing an advert offers, read from its own words. Pure, no network, no model.
//
// The text is cut into clauses and each clause belongs to a lender: the bank, the seller ("de la
// casa", "a sola firma", "propia") or nobody in particular. A dealer writes both in one advert
// ("bancaria hasta el 100 % en 60 cuotas · de la casa con 50 % de entrega"), so a figure goes to the
// lender of its clause and never to the other. What does not fit the price is dropped, not corrected.
import { plain, readNumber } from "../terrenos/text";
import { denied, lineBefore } from "./denied";
import type { AdvertAmount, AdvertClaim, AdvertCurrency, AdvertFinancing, AdvertPrice, FinancingPlan, WorksPlan } from "./types";

type Lender = "bank" | "house" | "other";

const BANK = String.raw`\b(?:bancari[oa]s?|bancos?|brou|bhu|santander|itau|bbva|scotiabank|hsbc|heritage|creditel|volvamos|oca|pronto!?|miauto|anv|apt[oa]s? (?:para |a |al )?(?:credito|prestamo)|(?:credito|prestamo) hipotecario)\b`;
const HOUSE = String.raw`\b(?:(?:financiacion|financiamiento|credito|plan|financiado|financiada|financiamos|directo|facilidades)\s+(?:directa\s+)?(?:de|por|con|en)\s+(?:la\s+)?(?:casa|automotora|desarrolladora|empresa|constructora)|(?:de|por) (?:la )?(?:casa|automotora|desarrolladora|constructora)(?= ?:| (?:con|hasta|en|a|entrega|entregando|solo|aun|sin|al|y|o)\b|$)|financi\w+ con nosotros|(?<![\w-] )particular(?= ?:)|(?<!bancari[oa] a )sola firma|(?:financiacion|financiamiento|credito|financio|financiamos|creditos)\s+(?:directa\s+)?(?:propi[oa]s?|privad[oa]s?|personal(?:izad[oa])?|directa?|interna)|(?<=bancari[oa]s? ?(?:y\/o|y|o|e|\/) ?)propi[oa]s?\b|(?<!vivienda |casa |escribania |gestoria )propia(?= ?(?::|hasta|entregando|con (?:\d|entrega)|en \d))|(?:con|por|del?) (?:el )?(?:propietario|dueno|vendedor))`;
const LENDER = new RegExp(`(${BANK})|(${HOUSE})`, "g");

/** Words that open a subject with its own percentages and instalments: a tax, a warranty, a fee. */
const OTHER_SUBJECT = /\b(?:patente|sucive|contribucion|primaria|impuestos?|tributos?|gastos comunes|garantia|seguro|comision|honorarios|ocupacion|escribania|gestoria|titulos|transferencia|multas?|permutas?|equipamiento|motor|ute|ose|rentabilidad|descuento|exoneraci?on|tarjetas?)\b/;
const MONEY_WORD = /\bfinanci(?:o|a|an|as|amos|acion|aciones|amientos?|ables?|ad[oa]s?|ar|e|es|ando)\b|\bcreditos?\b|\bprestamos?\b|\bsola firma\b|\b(?:en|\+|y|mas) (?:comodas )?cuotas\b|\b\d{1,3} cuotas\b|\bfacilidades\b|\bsaldo (?:en|a|financiado|hasta)\b/;

/** It says it finances. «Tarjeta de crédito» is a way of paying, and «crédito» alone says little. */
const OFFERS = /\bfinanci(?:o|a|an|amos|acion|aciones|amientos?|ables?|ad[oa]s?|ar|ando)\b|\bcreditos? (?:de la casa|propio|a sola firma|bancari|hipotecari|en el acto|directo|automotor)|\b(?:apt[oa]s?|habilitad[oa]|acept[ao]|permite|posibilidad de|sujeto a) (?:para |a |por )?(?:credito|prestamo|banco|bhu)\b|\bsola firma\b/g;
/** Words that open the credit again after a tax: "patente · $ 35.900 contado · 6 cuotas de $ 6.700" has none of them. */
const CREDIT = /\bfinanci|\bcreditos?\b|\bprestamos?\b|\bsola firma\b|\bfacilidades\b|\bsaldo\b|\bentreg(?:a|as|ando)\b|\bllev(?:a|al|ate)|\bbanc(?:o|os|aria|ario)\b/;
/**
 * The seller refuses it: "no admite financiación bancaria", "no aceptamos permutas ni financiación". Only
 * words that belong to a refusal may stand between: "sin entrega financiamos" and "no pedimos recibo,
 * financiación propia" are offers. Another thing that is refused reaches the credit only through a link:
 * "no acepto permutas ni financiación", and not "no acepto permutas financiación propia".
 */
const REFUSAL_WORD = String.raw`se|nos|ser|compra|comprar|venta|es|son|esta|estoy|estamos|interesad\w+|pregunt\w+|admit\w+|acept\w+|ofre[cz]\w+|ha(?:ce|cemos|cen|go|y)|tien\w+|ten(?:go|emos)|cuent\w+|contamos|dispon\w+|trabaj\w+|permit\w+|pued\w+|posib\w+|viable|opcion|corresponde|apt[oa]s?|recib(?:e|en|imos)|tom\w+|brind\w+|otorg\w+|da(?:mos)?|doy|realiz\w+|ningun\w*|tipo|pagos?|mediante|con|por|para|a|al|de|del|en|el|la|los|las|un|una|y|o|ni`;
const REFUSED_THING = String.raw`formas?|permutas?|creditos?|prestamos?|bancos?|bancari\w+|hipotecari\w+|financi\w+`;
const REFUSES_BEFORE = new RegExp(String.raw`\b(?:no|sin|ni|tampoco|nunca)(?: (?:${REFUSAL_WORD}|(?:${REFUSED_THING})(?: (?:${REFUSED_THING}))* (?:mediante|con|por|para|a|al|de|del|en|y|o|ni)))*\s*$`);
/** "Sin banco financiamos nosotros": a verb is refused only by the word next to it. */
const OFFER_VERB = /^financi(?:o|a|an|amos)$/;
const REFUSES_VERB = /\b(?:no|sin|ni|tampoco|nunca)(?: (?:se|nos|lo|la|te|pregunt\w+ si))?\s*$/;
/** "Financiación: no", "financiación bancaria no disponible". «Financiación: no estar en el clearing» is a condition. */
const REFUSES_AFTER = /^\w*(?: (?:bancari[oa]s?|hipotecari[oa]s?|propi[oa]s?|directa|de la casa|con bancos?|de bancos?))* ?[:=\-–]? ?(?:no(?= ?(?:$|[\n.,;!)/|]|(?:esta )?disponible|(?:se )?(?:acept|admit|ofrec|hace|realiza|hay|corresponde|aplica|es posible)\w* ?(?:$|[\n.,;!)])))|sin posibilidad)/;
/** "Financiación propia no, bancaria sí": one lender is refused and the other offered. */
const SAYS_YES = /\bfinanci\w+(?: \w+){0,3} ?[:=]? ?no ?[,.;y/]+ ?(?:la |con |por )?(?:bancari[oa]|bancos?|propi[oa]|de la casa) ?[:=]? ?si(?= ?(?:$|[\n.,;!)]))/;
const refusedAt = (text: string, match: RegExpMatchArray): boolean => {
  const at = match.index!, end = at + match[0].length;
  const before = lineBefore(text, at).slice(-90);
  return denied(text, at) || (OFFER_VERB.test(match[0]) ? REFUSES_VERB : REFUSES_BEFORE).test(before) || REFUSES_AFTER.test(text.slice(end, end + 60));
};
const CASH_ONLY = /\b(?:solo|unicamente|solamente|exclusivamente)(?: se vende| vendo| venta)?(?: al| de| en)? contado\b|\bcontado (?:unicamente|solamente|exclusivamente|sin financi)|\bprecio (?:es )?(?:al )?contado,? (?:no|sin) financi/;

const USD = String.raw`(?:u\$s|u\$d|us\$|usd|u\$|u\$\$|dolares|dls)`;
const PESO = String.raw`(?:\$u|uyu|\$|pesos)`;
/** "8.000", "12990", "7,500": never a bare "60" (instalments) nor a year. */
const NUMBER = String.raw`\d{1,3}(?:[.,]\d{3})+|\d{3,7}`;
/** Named groups `c1 n c2` once per pattern. */
const MONEY = String.raw`(?:(?<c1>${USD}|${PESO})\s*)?(?<n>${NUMBER})(?![\d%])(?:[.,]-)?\s*(?<c2>${USD}|pesos)?`;
const NOT_A_PAYMENT = String.raw`(?!\s*(?:cv|hp|kw|nm|kms?\b|kilometros|cc\b|dias|anos|m2|metros|contado|%|cuotas|unidades|ui\b))`;
const DOWN_AMOUNT = [
  // "entrega (inicial) (de) U$S 8.000", "entregando usd 2.600", "anticipo 3000", "la llevás con 5.000"
  String.raw`\b(?:entrega(?: (?:inicial|minima|desde|parcial|de contado))?|entregando|entregas|anticipo|te la? llevas con|llevatel[oa] con|retira(?:l[oa])? con|retiral[oa] con|salis andando con|estrenas? con|entras con)(?: (?:de|desde|solo|minimo|con|un|unos))*\s*[:=\-–]?\s*${MONEY}${NOT_A_PAYMENT}`,
  // "U$S 4.000 + cuotas", "usd 8990 y 36 cuotas", "u$s 6.000 y facilidades", "7.000 y saldo en"
  String.raw`${MONEY}\s*(?:de entrega)?\s*(?:y|\+|mas|,|e)\s*(?:el |en )?(?:(?:hasta |en )*\d{1,3} )?(?:comodas |faciles )?(?:cuotas|facilidades|saldo|resto|financi(?:o|amos|acion))\b`,
  String.raw`${MONEY}\s*(?:de|como|en) (?:entrega|anticipo)(?! inmediata)\b`,
].map(source => new RegExp(source, "g"));
const INSTALMENT = new RegExp(
  String.raw`\bcuotas?(?: (?:fijas?|mensuales?|iguales|aprox(?:\.|imadas?)?|finales|en pesos|en dolares|sin interes|accesibles))*\s*(?:de|desde|a|a partir de|:|=)?\s*(?:aprox\.?\s*|solo\s*|unos\s*)?(?:(?<c1>${USD}|${PESO})\s*)?(?<n>\d{1,3}(?:[.,]\d{3})+|\d{2,6})(?![\d%])(?:[.,]-)?\s*(?<c2>${USD}|pesos)?(?!\s*(?:ui\b|unidades|cuotas|meses))`,
  "g",
);

const DOWN_PCT = [
  /\b(?:entregas?(?: (?:inicial(?:es)?|minima|desde|parcial))?|entregando|entregas|anticipo|abonando)(?: (?:de|del|desde|el|un|minimo|al menos))*\s*[:=\-–]?\s*(\d{1,2}) ?%/g,
  /(\d{1,2}) ?% (?:de |como |en )?(?:entrega(?! inmediata)|contado|anticipo|al contado|inicial)\b/g,
  /(\d{1,2}) ?%(?: del (?:valor|precio|vehiculo|total))*,? (?:y|\+|mas) (?:el )?(?:saldo|resto|cuotas|\d+ cuotas)/g,
];
const FUNDED_PCT = [
  /\bfinanci(?:o|a|amos|acion|aciones|amiento|able|ad[oa]s?|ar)\b(?: \w+){0,5}? ?(?:de |del |el |al |hasta |un |:)*\s*(\d{2,3}) ?%(?! (?:de |como )?(?:entrega|contado|anticipo|online|on line))/g,
  /(\d{2,3}) ?% ?(?:de(?:l valor)? |del? )?(?:financi|en cuotas)/g,
  /\bhasta (?:el |un )?(\d{2,3}) ?%(?! (?:de |como )?(?:entrega|contado|anticipo|off|dto|descuento))/g,
];
const MONTHS = /\b(\d{1,3}) (?:comodas |faciles )?(?:cuotas|mensualidades|pagos)\b|\b(?:hasta|en|a|plazos? de|hasta en|saldo a) (\d{1,2}) (meses|anos)\b/g;
// The separator is not optional: a list of phone numbers would take forever to fail.
const MANY_MONTHS = /\b(\d{1,2})(?:(?:, ?| )\d{1,2})* (?:y|o|u|a|-) ?(\d{1,3}) (?:cuotas|meses)\b/g;

const CLEARING_OK = /\b(?:aun|aunque|incluso|inclusive|tambien|podes|puede[ns]?|se puede|si|creditos?|a estudio|financi\w+|consulte|trabajamos)\b[^.\n]{0,45}\b(?:con |en )(?:el )?clearing\b|\b(?:sin|no) (?:importar?|consultar?|mirar?|miramos|consultamos)(?: (?:el|si|estar|estas))*(?: en)?(?: el)? clearing\b|\bclearing(?: de informes)? (?:no (?:importa|es problema|hay problema)|ok\b|aceptad|tambien)/;
const CLEARING_BAD = /\b(?:no|sin|ni)\b(?: \w+){0,4} (?:en |con )?(?:el )?clearing\b|\bclearing(?: de informes)? (?:limpio|al dia)\b|\breferencias en (?:el )?clearing\b|\bno (?:registrar|figurar|tener|poseer)\b[^.\n]{0,30}clearing\b/;
const ONLY_ID = /\b(?:solo|solamente|unicamente|unico requisito:?)(?: \w+){0,3} (?:cedula|c\.?i\b)|\bcedula(?: de identidad)?(?: vigente)? como unico requisito\b|\bsola firma con (?:la |tu |su )?cedula\b|\bcon (?:la|tu|su) cedula (?:te|lo|la|se)\b/;
const NO_DOWN = /\b(?:sin|0|cero|no (?:requiere|necesitas?|pedimos)) (?:entrega|anticipo)(?: inicial| minima)?\b(?! inmediata)|\bentrega (?:0|cero)\b|\b100 ?% (?:financiad|financiable|en cuotas)/;

const emptyPlan = (): FinancingPlan => ({ fundedPct: null, downPct: null, down: null, months: null, instalment: null, clearing: null, onlyId: null, entryUsd: null });
const hasFigures = (plan: FinancingPlan): boolean =>
  plan.fundedPct !== null || plan.downPct !== null || plan.down !== null || plan.months !== null || plan.instalment !== null || plan.clearing !== null || plan.onlyId !== null;

/** Clauses: lines, bullets and sentences. A point between digits is a thousand, not an end. */
export function clauses(text: string): string[] {
  return text
    .split(/\n|[•·|►▪✅✔➡️👉🏻💰🏦📑📲*;]+|(?<!\b(?:aprox|u|s|c|i|ctas|max|min))\.(?!\d)(?:\s|$)|!+\s|\s[-–—>]{1,2}\s/u)
    .map(part => part.trim())
    .filter(Boolean);
}

const currencyOf = (mark: string | undefined): AdvertCurrency | null =>
  !mark ? null : new RegExp(`^${USD}$`).test(mark) ? "USD" : "UYU";

const toUsd = (value: AdvertAmount, usdUyu: number): number => value.currency === "USD" ? value.amount : value.amount / usdUyu;

interface Lending { lender: Lender; at: number; end: number }
/** "Los datos los dio el propietario" is not a credit: the owner lends only where money is the subject. */
function lendersIn(clause: string, money: boolean): Lending[] {
  return [...clause.matchAll(LENDER)].filter(match => money || match[1] || !/propietario|dueno|vendedor/.test(match[0])).map(match => ({ lender: match[1] ? "bank" : "house", at: match.index!, end: match.index! + match[0].length }));
}
/** "100 % por banco", "36 cuotas a sola firma": the lender comes right after the figure. */
const LEADS_TO = /^[\s),]*(?:del (?:valor|vehiculo|total|precio|auto)[\w ]{0,14})?(?:(?:en|hasta) (?:en )?\d{1,3} (?:cuotas|meses) )?(?:fij[oa]s? )?(?:en (?:pesos|dolares|ui) )?(?:unicamente |financiad[oa] |de financiacion )?(?:con|por|a traves de(?:l)?|via|mediante|a|en)?\s*(?:el |un |los |todos )*$/;
function lenderOf(at: number, end: number, clause: string, lenders: readonly Lending[], carried: Lender): Lender {
  const next = lenders.find(item => item.at >= end);
  if (next && LEADS_TO.test(clause.slice(end, next.at))) return next.lender;
  const before = [...lenders].reverse().find(item => item.at <= at);
  if (before) return before.lender;
  // "Entrega 5.000 y 36 cuotas o 100 % por banco": two ways of paying, and only the second is the bank's.
  return next && !/\d|\bo\b/.test(clause.slice(end, next.at)) ? next.lender : carried;
}

const DOWN_LABELS: ReadonlyArray<readonly [keyof WorksPlan, RegExp]> = [
  ["reservePct", /\breserva\b/],
  ["commitmentPct", /\bcompromiso\b|\bpromesa\b|\bboleto\b|\bfirma\b|\bcompraventa\b/],
  ["duringPct", /\bobra\b|\bcuotas\b|\bpagos\b(?! de)|\bavance\b|\bsaldo\b(?! contra)/],
  ["deliveryPct", /\bentrega\b|\bcontra ?entrega\b|\bocupacion\b|\bposesion\b|\bllaves?\b|\bal ocupar\b/],
];
/** The same shares on a finished home are a credit of the seller. */
const UNBUILT = /\b(?:obras?|pozo|construccion|construirse|preventa|ocupacion|a estrenar|al ocupar|llaves?|torre|desarrollo|proyecto|emprendimiento)\b|\bentrega:? (?:estimada|prevista|en )?\D{0,20}20[23]\d\b/;
/** "reserva 10 %, compromiso 20 %, 60 % en cuotas durante la obra, 10 % a la ocupación": only if it adds up to 100. */
export function readWorksPlan(text: string): WorksPlan | null {
  const flat = text.replace(/\n/g, " ; ");
  const marks = [...flat.matchAll(/(\d{1,2}) ?%/g)]
    .map(match => ({ value: Number(match[1]), at: match.index!, end: match.index! + match[0].length }))
    // "30 % adicional, completando el 40 %", "40 % (30 % + 10 % de la reserva)": running totals, not payments.
    .filter(mark => !/(?:completando|totalizando|llegando a|sumando)(?: \w+){0,3}\s*$|\(\s*\d{1,2} ?% ?\+\s*$/.test(flat.slice(Math.max(0, mark.at - 30), mark.at)) && !(/\(\s*$/.test(flat.slice(0, mark.at)) && /^ ?\+/.test(flat.slice(mark.end))));
  for (let start = 0; start < marks.length; start++) {
    const plan: Partial<Record<keyof WorksPlan, number>> = {};
    let total = 0;
    for (let index = start; index < marks.length && index < start + 5; index++) {
      const mark = marks[index]!, previous = marks[index - 1], next = marks[index + 1];
      const before = flat.slice(Math.max(previous && index > start ? previous.end : 0, mark.at - 45), mark.at);
      const after = flat.slice(mark.end, Math.min(next ? next.at : flat.length, mark.end + 60));
      // The label is on one side for the whole plan: "reserva 10 %" or "10 % de reserva".
      const head = before.split(/[;,+•]|\s(?:[-–]|y)\s/).pop() ?? "", tail = after.split(/[;,+•]|\.\s|\s(?:[-–]|y)\s/)[0] ?? "";
      // "Financiación durante obra con 10 % de reserva": what stands before the first one is the heading.
      const named = (part: string) => DOWN_LABELS.find(([, pattern]) => pattern.test(part));
      const opens = (label: ReturnType<typeof named>) => label?.[0] === "reservePct" || label?.[0] === "commitmentPct";
      const label = index === start && !opens(named(head)) ? named(tail) : named(head) ?? named(tail);
      // "70 % financiado por el propietario", "saldo del 80 % mediante banco": a credit, not payments to the works.
      if (label?.[0] === "duringPct" && /\b(?:banc(?:o|ari)|hipotec|prestamo|credito|propietario|dueno|vendedor)/.test(`${head} ${tail}`)) break;
      if (!label || plan[label[0]] !== undefined || (index === start && label[0] !== "reservePct" && label[0] !== "commitmentPct")) break;
      const withReserve = label[0] === "commitmentPct" && /^\s*\(\s*\d{1,2} ?% ?\+ ?\d{1,2} ?% de la reserva/.test(flat.slice(mark.end, mark.end + 50));
      const value = withReserve ? mark.value - (plan.reservePct ?? 0) : mark.value;
      plan[label[0]] = value;
      total += value;
      if (total >= 100) break;
    }
    if (total === 100 && plan.duringPct && (plan.commitmentPct || plan.reservePct) && (plan.deliveryPct || UNBUILT.test(text)))
      return { reservePct: plan.reservePct ?? 0, commitmentPct: plan.commitmentPct ?? 0, duringPct: plan.duringPct, deliveryPct: plan.deliveryPct ?? 0 };
  }
  return null;
}

const smaller = (a: number | null, b: number): number => a === null ? b : Math.min(a, b);
const larger = (a: number | null, b: number): number => a === null ? b : Math.max(a, b);

export interface FinancingReading { claims: AdvertClaim[]; financing: AdvertFinancing | null }
export interface FinancingOptions { /** Longest term that is believable for what is sold. */ maxMonths: number; home?: boolean }

export function readFinancing(title: string, description: string, price: AdvertPrice, options: FinancingOptions): FinancingReading {
  const text = plain(`${title}\n${description}`).replace(/\bcl(?:e|ea|ia)rin[gs]?\b/g, "clearing")
    // The legal footer of the agencies: "prevención del lavado de activos y financiamiento del terrorismo".
    .replace(/\bfinanci(?:amiento|acion) (?:del?|al) (?:terrorismo|la proliferacion)\b/g, " ");
  const offers = [...text.matchAll(OFFERS)].filter(match => !refusedAt(text, match));
  // "No acepta financiación bancaria" closes the bank, not the seller's own plan.
  const offering = offers.length > 0 || (text.search(OFFERS) >= 0 && SAYS_YES.test(text));
  const refusals = offering ? [] : [...text.matchAll(OFFERS)].map(match => text.slice(match.index!, match.index! + match[0].length + 50).split(/[.,;\n]/)[0]!);
  const refused = !offering && (CASH_ONLY.test(text) || refusals.some(words => !/banc|credito|prestamo|bhu|hipotec/.test(words)));
  const plans: Record<Lender, FinancingPlan> = { bank: emptyPlan(), house: emptyPlan(), other: emptyPlan() };
  const named: Record<Lender, boolean> = { bank: false, house: false, other: false };
  const priceUsd = price.priceUsd && price.priceUsd > 0 ? price.priceUsd : null;
  let bankDenied = refusals.some(words => /banc|credito|prestamo|bhu|hipotec/.test(words)), taxes = false, carried: Lender = "other", inMoney = false;

  const amountOf = (groups: Record<string, string | undefined>, fallback: AdvertCurrency | null): AdvertAmount | null => {
    const amount = readNumber(groups.n ?? "");
    const currency = currencyOf(groups.c1) ?? currencyOf(groups.c2) ?? fallback;
    return amount && currency ? { amount, currency } : null;
  };

  for (const clause of clauses(text)) {
    const money = MONEY_WORD.test(clause) || clause.search(OFFERS) >= 0;
    const lenders = lendersIn(clause, money);
    if (CREDIT.test(clause)) taxes = false;
    else if (/\b(?:patente|sucive|contribucion|primaria|tributos?|impuestos?)\b/.test(clause)) taxes = true;
    if (taxes) { inMoney = false; continue; }
    if (OTHER_SUBJECT.test(clause) && !money) { inMoney = false; carried = "other"; continue; }
    if (!money && !lenders.length && !inMoney && !/\bentrega|anticipo|cuotas/.test(clause)) continue;
    // A heading for whoever asks: what follows is not of the last lender named.
    if (!lenders.length && /\brequisitos (?:para|de)(?: \w+)? financiacion\b/.test(clause)) carried = "other";
    const offersHere = lenders.length ? [...clause.matchAll(OFFERS)].filter(match => !refusedAt(clause, match)).map(match => match.index!) : [];
    const live = lenders.filter(item => {
      const not = clause.slice(0, item.at).match(/\bno (?:(?!pero |si |sino |solo |dud\w+ |olvid\w+ )\w+ ){0,7}$|\bsin (?:(?:creditos?|prestamos?|tramites?|necesidad|ningun\w*|un|el|de) ){1,4}$/);
      // "No dude en consultar por financiación bancaria": the offer stands after the "no".
      const no = denied(clause, item.at) || (!!not && !offersHere.some(at => at > not.index! && at <= item.at)) || /^ ?:? ?no(?= ?(?:$|,))/.test(clause.slice(item.end));
      if (no && item.lender === "bank") bankDenied = true;
      return !no;
    });
    if (money || inMoney) for (const item of live) named[item.lender] = true;
    const planFor = (at: number, end: number) => plans[lenderOf(at, end, clause, live, live.length ? live[live.length - 1]!.lender : carried)];
    /** An instalment of a tax in a line about financing: "patente $ 30.000 o 6 cuotas de $ 6.014". */
    const foreign = (at: number): boolean => {
      const before = clause.slice(Math.max(0, at - 110), at);
      const topic = [...before.matchAll(new RegExp(`${OTHER_SUBJECT.source}|${MONEY_WORD.source}`, "g"))].filter(match => !/cuotas|saldo/.test(match[0])).pop();
      return !!topic && OTHER_SUBJECT.test(topic[0]);
    };

    // "40 % compromiso, 60 % en 6 pagos": stages of a purchase, which are not a credit.
    const stages = !!options.home && /\b(?:reserva|compromiso|promesa|boleto)\b/.test(clause) && (clause.match(/\d ?%/g)?.length ?? 0) > 1;
    if (!stages) for (const pattern of DOWN_PCT) for (const match of clause.matchAll(pattern)) {
      const value = Number(match[1]);
      if (value >= 5 && value <= 90 && !foreign(match.index!)) { const plan = planFor(match.index!, match.index! + match[0].length); plan.downPct = smaller(plan.downPct, value); }
    }
    if (money || inMoney) {
      if (!stages) for (const pattern of FUNDED_PCT) for (const match of clause.matchAll(pattern)) {
        const value = Number(match[1]);
        if (value >= 10 && value <= 100 && !foreign(match.index! + match[0].length - 1)) { const plan = planFor(match.index! + match[0].search(/\d/), match.index! + match[0].length); plan.fundedPct = larger(plan.fundedPct, value); }
      }
      for (const match of [...clause.matchAll(MONTHS), ...clause.matchAll(MANY_MONTHS)]) {
        const value = Number(match[match.length === 4 ? (match[1] ? 1 : 2) : 2]) * (match[3] === "anos" ? 12 : 1);
        const before = clause.slice(Math.max(0, match.index! - 40), match.index!);
        if (foreign(match.index!) || /\b(?:antiguedad|ultimos|minimo de|primer[ao]?|garantia|cada)\b[^,]*$/.test(before)) continue;
        // "a 20 años" is a term only next to the credit it belongs to.
        if (match[3] && !/\b(?:financi|credito|prestamo|banc|cuotas|saldo|sola firma|casa|plazo|bhu)/.test(clause)) continue;
        if (value >= 2 && value <= options.maxMonths) { const plan = planFor(match.index!, match.index! + match[0].length); plan.months = larger(plan.months, value); }
      }
      for (const match of clause.matchAll(INSTALMENT)) {
        if (foreign(match.index!)) continue;
        const value = amountOf(match.groups!, null);
        if (!value) continue;
        const usd = toUsd(value, price.usdUyu);
        if (usd < 15 || usd > 6000 || (priceUsd && usd > priceUsd * 0.4)) continue;
        const plan = planFor(match.index!, match.index! + match[0].length);
        if (!plan.instalment || toUsd(plan.instalment, price.usdUyu) > usd) plan.instalment = value;
      }
      if (NO_DOWN.test(clause)) {
        const match = clause.match(NO_DOWN)!;
        if (!/\bno (?:\w+ ){0,2}$/.test(clause.slice(0, match.index!))) planFor(match.index!, match.index! + match[0].length).fundedPct = 100;
      }
      if (/clearing/.test(clause)) {
        const at = clause.indexOf("clearing");
        const plan = planFor(at, at + 8);
        const bad = CLEARING_BAD.test(clause) && !/\b(?:sin|no) (?:importa|consulta|mira)/.test(clause);
        const verdict = bad ? false : CLEARING_OK.test(clause) ? true : null;
        // "Aun en clearing" and, lower down, "el garante no debe estar en clearing": the first is the answer.
        if (verdict !== null && plan.clearing !== true) plan.clearing = verdict;
      }
      const id = clause.match(ONLY_ID);
      if (id) planFor(id.index!, id.index! + id[0].length).onlyId = true;
    }
    for (const pattern of DOWN_AMOUNT) for (const match of clause.matchAll(pattern)) {
      if (foreign(match.index!)) continue;
      // Without a currency, a number before "+ cuotas" is the down payment; before ", financio" it is a model,
      // a plot or the price, and after another number, the end of a phone.
      const bare = !match.groups!.c1 && !match.groups!.c2;
      if (bare && !/entrega|anticipo/.test(match[0]) && (/financi|,\s*(?:hasta |en |\d{1,3} |comodas |faciles )*[a-z]+$/.test(match[0]) || /\d[ .-]?$/.test(clause.slice(0, match.index!)))) continue;
      const value = amountOf(match.groups!, price.currency);
      if (!value || (bare && value.amount >= 1950 && value.amount <= 2030)) continue;
      const usd = toUsd(value, price.usdUyu);
      // Less than 3 % is a reservation or another thing; more than the price, another car.
      if (!priceUsd || usd < priceUsd * 0.03 || usd > priceUsd * (price.priceIsDown ? 1 : 0.95)) continue;
      const plan = planFor(match.index!, match.index! + match[0].length);
      if (!plan.down || toUsd(plan.down, price.usdUyu) > usd) plan.down = value;
    }
    if (live.length) carried = live[live.length - 1]!.lender;
    inMoney = money || live.length > 0 || (inMoney && !OTHER_SUBJECT.test(clause));
  }

  const works = options.home ? readWorksPlan(text) : null;
  const offered = offering || !!works || (["bank", "house", "other"] as const).some(lender => plans[lender].down || plans[lender].instalment || (named[lender] && hasFigures(plans[lender])) || (plans[lender].months && plans[lender].downPct));
  if (!offered) return { claims: [...(refused ? ["no_financia" as const] : []), ...(bankDenied ? ["no_banco" as const] : [])], financing: null };

  for (const plan of Object.values(plans)) {
    if (plan.fundedPct === 100) { plan.downPct = null; }
    // "Financiación con una entrega del 40 %" is one figure, and it is the down payment.
    else if (plan.fundedPct === plan.downPct) plan.fundedPct = null;
    if (!priceUsd) continue;
    const entries = [
      plan.down ? toUsd(plan.down, price.usdUyu) : null,
      plan.fundedPct === 100 ? 0 : null,
      // The listed number is the down payment: a share of it means nothing.
      price.priceIsDown || plan.fundedPct === 100 ? null : plan.downPct !== null ? priceUsd * plan.downPct / 100 : plan.fundedPct !== null ? priceUsd * (100 - plan.fundedPct) / 100 : null,
    ].filter((value): value is number => value !== null);
    plan.entryUsd = entries.length ? Math.round(Math.min(...entries)) : null;
  }
  const worksEntry = works && priceUsd ? Math.round(priceUsd * (works.reservePct + works.commitmentPct) / 100) : null;
  const keep = (lender: Lender): FinancingPlan | null => named[lender] || hasFigures(plans[lender]) ? plans[lender] : null;
  // The heading repeats what the casa's own paragraph says: one plan, not two.
  const { house, other } = plans;
  if (house.down && other.down && house.down.amount === other.down.amount) {
    house.months ??= other.months;
    house.instalment ??= other.instalment;
    house.clearing ??= other.clearing;
    plans.other = emptyPlan();
  }
  // The share paid during the works is the plan itself, told twice.
  if (works && plans.other.fundedPct !== null && [works.duringPct, works.commitmentPct, works.reservePct].includes(plans.other.fundedPct)) plans.other = emptyPlan();
  const financing: AdvertFinancing = { bank: keep("bank"), house: keep("house"), other: hasFigures(plans.other) ? plans.other : null, works, entryUsd: null };
  const all = [financing.bank?.entryUsd, financing.house?.entryUsd, financing.other?.entryUsd, worksEntry].filter((value): value is number => typeof value === "number");
  financing.entryUsd = all.length ? Math.min(...all) : null;
  const some = (test: (plan: FinancingPlan) => boolean) => [financing.bank, financing.house, financing.other].some(plan => !!plan && test(plan));
  const claims: AdvertClaim[] = ["financia"];
  if (financing.bank) claims.push("financia_banco");
  else if (bankDenied) claims.push("no_banco");
  if (financing.house) claims.push("financia_casa");
  if (some(plan => plan.fundedPct === 100)) claims.push("sin_entrega");
  if (some(plan => plan.clearing === true)) claims.push("clearing");
  if (some(plan => !!plan.onlyId)) claims.push("solo_cedula");
  if (works) claims.push("pagos_en_obra");
  const bare = !financing.bank && !financing.house && !financing.other && !works;
  return { claims, financing: bare ? null : financing };
}
