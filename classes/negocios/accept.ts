// Qué se le cree a la lectura de un sitio.
//
// Un servicio o un precio se publica sólo si la frase que lo prueba está textual en UNA página, y se juzga
// por lo que esa página dice alrededor, no por el recorte que eligió el modelo: «realizamos ortodoncia» puede
// ser la mitad de «No realizamos ortodoncia». Un monto es del servicio que tiene al lado: la página se parte en
// montos, y el nombre de cada uno es lo que hay entre el monto anterior y éste. Ante la duda, no se publica.
import { fold } from "../residenciales/text";
import type { RawPrice, RawReading } from "./reading";
import type { Rubro, RubroService } from "./rubros";
import type { NegocioPrice, NegocioService, PriceKind, SitePages, SiteReading } from "./types";

const QUOTE_MIN = 6;
const QUOTE_MAX = 260;

// ── La página ───────────────────────────────────────────────────────────────────────────────────

/** «Consultá por WhatsApp» y «consulta al 099…» son una invitación, no una consulta. */
const INVITATION =
  /\bconsult(?:á\p{L}*|e(?:nos|n)?(?!\p{L})|anos|ános|ar\p{L}*|ame|as?(?= (?:por|al|acá|aca|aquí|aqui|sobre|precios?|disponib\p{L}*|nuestr\p{L}*|con nuestr\p{L}*|vía|via|en nuestr\p{L}*|tus?|hoy|ya|ahora)(?!\p{L})))/gu;
const blank = (text: string): string => "~".repeat(text.length);
/** En minúsculas y sin tildes, letra por letra: las posiciones son las del original. */
const plainOf = (text: string): string =>
  text
    .replace(/[^\x00-\x7f]/g, char => char.toLowerCase()[0])
    .toLowerCase()
    .replace(INVITATION, blank)
    .replace(/[^\x00-\x7f]/g, char => char.normalize("NFD")[0]);
const flat = (value: string): string => value.normalize("NFC").replace(/[\s\u00a0\u200b]+/g, " ").trim();

interface Money {
  start: number;
  end: number;
  value: number;
  currency: "UYU" | "USD";
}
interface Line {
  start: number;
  end: number;
}
interface Page {
  url: string;
  written: string;
  /** `written` con `plainOf`: un renglón sigue al otro con un espacio. */
  plain: string;
  lines: Line[];
  money: Money[];
  /** Los montos van arriba de su nombre y no abajo. */
  amountFirst: boolean;
}
/** Una frase citada, en su página. */
interface Spot {
  page: Page;
  quote: string;
  start: number;
  end: number;
}

const NUMBER = String.raw`\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d)`;
/** «U$S», «US$», «US $», «U$D» y «USD850» son dólares; «$», «$U» y «U$U», pesos. «U$ 150» no se sabe. */
const DOLLARS = String.raw`u ?\$ ?s|u ?s ?\$|u ?\$ ?d|usd|dolares`;
const PESOS = String.raw`u\$u|(?<!(?<![a-z])us? ?)\$ ?(?:u(?![a-z]))?|uyu|pesos`;
const MONEY = new RegExp(`(?:(?<![a-z])(${DOLLARS})|(?:${PESOS})) ?:? ?(${NUMBER})(?: ?(${DOLLARS})(?![a-z]))?|(?<![\\d.,])(${NUMBER}) ?(?:(${DOLLARS})(?![a-z])|(?:pesos|uyu|\\$)(?! ?\\d))`, "g");

/** «1.700», «1,700», «1700» y «1.700,50». Con tres cifras detrás, el punto o la coma son de miles. */
const valueOf = (written: string): number => {
  const cents = /[.,](\d{1,2})$/.exec(written);
  const whole = cents ? written.slice(0, cents.index) : written;
  return Number(whole.replace(/[.,]/g, "")) + (cents ? Number(cents[1]) / 10 ** cents[1].length : 0);
};
const moneyIn = (plain: string): Money[] =>
  [...plain.matchAll(MONEY)].map(match => ({
    start: match.index!,
    end: match.index! + match[0].length,
    value: valueOf(match[2] ?? match[4]),
    currency: match[1] || match[3] || match[5] ? "USD" : "UYU",
  }));

const HEADING = /precio|tarifa|arancel|valores|lista|promo|tratamientos|servicios/;
function pageOf(raw: { url: string; text: string }, rubro: Rubro): Page {
  const rows = raw.text.split("\n").map(flat).filter(Boolean);
  const lines: Line[] = [];
  let at = 0;
  for (const row of rows) {
    lines.push({ start: at, end: at + row.length });
    at += row.length + 1;
  }
  const written = rows.join(" ");
  const plain = plainOf(written);
  const money = moneyIn(plain);
  // ¿«$ 1.700» arriba de «Limpieza» o abajo? Lo dicen el primer monto suelto de la página y el último.
  const texts = lines.map(line => plain.slice(line.start, line.end));
  const alone = texts.flatMap((text, index) => (moneyIn(text).length && !/[a-z]/.test(text.replace(MONEY, "").replace(/\b(?:desde|iva|inc\w*|por|mes|c u)\b/g, "")) ? [index] : []));
  const names = (index: number): boolean => index >= 0 && index < texts.length && rubro.services.some(service => service.proof.test(texts[index]));
  const above = alone.length > 0 && names(alone[0] - 1);
  const below = alone.length > 0 && names(alone[alone.length - 1] + 1);
  return { url: raw.url, written, plain, lines, money, amountFirst: below && (!above || HEADING.test(texts[alone[0] - 1])) };
}

/** Dónde está escrita esa frase: todas las veces. */
function spotsOf(quote: unknown, pages: readonly Page[]): Spot[] {
  if (typeof quote !== "string") return [];
  const text = flat(quote);
  if (text.length < QUOTE_MIN || text.length > QUOTE_MAX) return [];
  return pages.flatMap(page => {
    const spots: Spot[] = [];
    for (let at = page.written.indexOf(text); at >= 0; at = page.written.indexOf(text, at + 1)) spots.push({ page, quote: text, start: at, end: at + text.length });
    return spots;
  });
}
const lineAt = (page: Page, at: number): number => page.lines.findIndex(line => at < line.end + 1);

// ── ¿Lo dice? ───────────────────────────────────────────────────────────────────────────────────

const HARMLESS = /\bsin (?:dolor|costo|cargo|interes\w*|recargo|compromiso|agenda|cita|anestesia|cirugia|metal)\b|\bno (?:solo|duel\w*|dud\w*|esper\w*)\b/g;
const DENIAL = /\b(?:no|ni|sin|excepto|salvo|tampoco)\b/g;
const DENIED_AFTER = /^[a-z]*\W{0,3}(?:[a-z]+ )?no (?:esta|estan|disponible|realiz|hacemos|se hace|incluid|trabaj|ofrec|brind)/;
/** «Si no podés esperar, atendemos urgencias»: después de la coma empieza otra frase. */
const NEW_CLAUSE = /[,:][^,]*\b[a-z]+mos\b/;

/** ¿Lo que está en `at` se niega o se pregunta en su oración? */
function deniedAt(page: Page, at: number): boolean {
  const index = lineAt(page, at);
  const line = page.lines[index];
  const before = page.plain.slice(line.start, at);
  const sentence = before.slice(Math.max(...[...before.matchAll(/[.!?;]\s|[?!¡]|\u00bf/g)].map(stop => stop.index! + 1), 0));
  const rest = page.plain.slice(at, line.end);
  const question = page.written.slice(line.start, at).lastIndexOf("¿") > page.written.slice(line.start, at).lastIndexOf("?") || /^[^.!¿]*\?/.test(rest);
  if (question || DENIED_AFTER.test(rest)) return true;
  // «No incluye:» y abajo la lista.
  const above = index > 0 ? page.plain.slice(page.lines[index - 1].start, page.lines[index - 1].end) : "";
  const text = `${above.endsWith(":") ? above.slice(0, -1) : ""} ${sentence}`.replace(HARMLESS, blank);
  const last = [...text.matchAll(DENIAL)].pop();
  return !!last && !NEW_CLAUSE.test(text.slice(last.index));
}
const says = (spot: Spot, service: RubroService): boolean =>
  [...spot.page.plain.slice(spot.start, spot.end).matchAll(new RegExp(service.proof, "g"))].some(match => !deniedAt(spot.page, spot.start + match.index!));

// ── Precios viejos ──────────────────────────────────────────────────────────────────────────────

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "se(?:p)?tiembre", "octubre", "noviembre", "diciembre"];
const MONTH = new RegExp(`(?:\\b(\\d{1,2})(?: de)? )?\\b(${MONTHS.join("|")})\\b(?: (?:del? )?(20\\d\\d))?`, "g");
const NUMERIC = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?\b/g;
const YEAR = /\b20[12]\d\b/g;
/** «Desde 2015 cuidamos tu sonrisa» no es la fecha de un precio. */
const SINCE = /(?:desde|fundad[ao]s?|cread[ao]s?|inici\w+|trayectoria|experiencia)(?: [a-z]+){0,3} $/;
const UNTIL = /\bhasta\b|\bval\w+\b|\bvigen\w*|\bvence\w*/;
const PROMO = /\bpromo|\bdescuento|\boferta|\bbonific|\bantes\b|\btiempo limitado|\d ?% ?off|\bcyber|\bblack\b/;

const lastDay = (year: number, month: number, day?: number): string => new Date(Date.UTC(year, day ? month - 1 : month, day ?? 0)).toISOString().slice(0, 10);
/** ¿Ese texto habla de una fecha que ya pasó? Un mes sin año es del año en que se leyó. */
function isOver(text: string, day: string, readYear: number): boolean {
  if ([...text.matchAll(YEAR)].some(match => Number(match[0]) < Number(day.slice(0, 4)) && !SINCE.test(text.slice(0, match.index)))) return true;
  const plain = text.replace(MONEY, blank);
  if (!UNTIL.test(plain) && !PROMO.test(plain)) return false;
  const ends = [
    ...[...plain.matchAll(MONTH)].map(([, date, name, year]) => lastDay(Number(year ?? readYear), MONTHS.findIndex(month => new RegExp(`^${month}$`).test(name)) + 1, date ? Number(date) : undefined)),
    ...[...plain.matchAll(NUMERIC)].flatMap(([, date, month, year]) =>
      Number(month) >= 1 && Number(month) <= 12 && Number(date) <= 31 ? [lastDay(year ? Number(year) % 100 + 2000 : readYear, Number(month), Number(date))] : []
    ),
  ].sort();
  return ends.length > 0 && ends[ends.length - 1] < day;
}
/** Una lista de precios lleva el año en el título, no en cada renglón. */
const TITLE = /precio|tarifa|arancel|lista|vigen|valores|promo/;
const TITLE_REACH = 60;
function titleIsOver(page: Page, index: number, day: string, readYear: number): boolean {
  for (let line = index - 1; line >= Math.max(0, index - TITLE_REACH); line--) {
    const text = page.plain.slice(page.lines[line].start, page.lines[line].end);
    if (text.length <= 120 && !moneyIn(text).length && TITLE.test(text) && /\b20[12]\d\b/.test(text)) return isOver(text, day, readYear);
  }
  return false;
}

// ── ¿De qué es ese monto? ───────────────────────────────────────────────────────────────────────

/** Lo que acompaña al servicio sin ser lo que se cobra: «corona (sobre implante)», «limpieza para niños». */
const ASIDE = [/\([^)]*\)?/g, /\b(?:no |sin )?inclu(?:ye|yen|yendo|ido|ida)\b.*/g, /\bsobre (?:el |los |un )?[a-z]+/g, /\bpara [a-z]+(?: (?:y|o|e) [a-z]+)*/g, /\b(?:previ[ao]|despues|antes) (?:de|a) .*/g, /\bcon (?:tu|el|la|cada|su) .*/g];
const TOGETHER = /[+&,/]|\b(?:y|e|o|mas)\b/;
/** Un monto que no es el precio: lo que se ahorra, un tope, una seña. */
const NOT_THE_PRICE = /(?:descuento|ahorr\w*|bonific\w*|hasta|sena|matricula|inscripcion|estacionamiento|envio|\d cuotas?)(?: (?:de|x|por))?\W*$/;
const NOT_THE_PRICE_AFTER = /^\W*(?:de )?(?:descuento|off\b|menos|ahorro|bonific)/;
const OLD_PRICE = /\b(?:antes|precio (?:anterior|de lista|normal|regular)|de lista|era)\W*(?:de )?\W*$/;
const NEAR = 160;
const LINES_BETWEEN = 4;
/** Entre el nombre y el monto de una tarjeta va su descripción. Un renglón corto es el nombre de otra cosa. */
const DESCRIPTION = /^.{25,}$|^\W*(?:desde|precio|valor|total|tratamiento completo|efectivo|transferencia|contado)\b/;

/** El servicio que da nombre a un renglón: el primero. null si junta dos («limpieza + blanqueamiento»). */
function subjectOf(text: string, rubro: Rubro): { service: RubroService; from: number; to: number } | null | undefined {
  const plain = ASIDE.reduce((rest, aside) => rest.replace(aside, blank), text);
  const named = rubro.services
    .filter(service => service.band)
    .flatMap(service => {
      const match = new RegExp(service.proof).exec(plain);
      return match ? [{ service, from: match.index, to: match.index + match[0].length }] : [];
    })
    .sort((a, b) => a.from - b.from || b.to - a.to);
  const [first, ...others] = named;
  if (!first) return undefined;
  const next = others.find(other => other.from >= first.to);
  return next && !isPlan(first.service) && TOGETHER.test(plain.slice(first.to, next.from)) ? null : first;
}
const isPlan = (service: RubroService): boolean => service.key === "plan" || service.key === "cuota";

interface Named {
  service: RubroService;
  at: number;
  /** El renglón que lo nombra, y lo que sigue al monto. */
  before: string;
  after: string;
}
function namedBy(page: Page, money: Money, rubro: Rubro): Named | null {
  const { plain, lines } = page;
  const line = lineAt(page, money.start);
  const index = page.money.indexOf(money);
  // El precio tachado de al lado no corta: «Limpieza antes $ 2.500 ahora $ 1.700».
  let previous = index - 1;
  while (previous >= 0 && OLD_PRICE.test(plain.slice(Math.max(0, page.money[previous].start - 40), page.money[previous].start))) previous--;
  const floor = Math.max(page.money[previous]?.end ?? 0, money.start - NEAR);
  const next = Math.min(page.money[index + 1]?.start ?? plain.length, lines[line].end, money.end + 60);
  const after = plain.slice(money.end, next).split(/[;|]|\.\s/)[0];
  const tail = plain.slice(Math.max(floor, lines[line].start), money.start);
  if (NOT_THE_PRICE.test(tail) || NOT_THE_PRICE_AFTER.test(after)) return null;
  if (OLD_PRICE.test(tail) && page.money[index + 1]?.start < lines[line].end) return null;

  const pick = (from: number, to: number): Named | null | undefined => {
    // La oración que llega hasta el monto; si después del último punto no hay nada, la anterior.
    const text = plain.slice(from, to);
    const stops = [...text.matchAll(/[.;|]\s|[!?]|\ba? ?consultar\b/g)].map(stop => stop.index! + stop[0].length);
    const cut = stops.reverse().find(stop => /[a-z]/.test(text.slice(stop))) ?? 0;
    const subject = subjectOf(text.slice(cut), rubro);
    return subject && { service: subject.service, at: from + cut + subject.from, before: text.slice(cut), after };
  };
  const own = pick(Math.max(floor, lines[line].start), money.start);
  if (own !== undefined) return own;
  if (!/[a-z]/.test(tail.replace(/\bdesde\b/, ""))) {
    // «$ 1.700 Limpieza» en un renglón con un solo monto.
    if (/[a-z]/.test(after) && !page.money.some(other => other !== money && other.start >= lines[line].start && other.end <= lines[line].end)) {
      const right = pick(money.end, money.end + after.length);
      if (right !== undefined) return right;
    }
  }
  for (let step = 1; step <= LINES_BETWEEN; step++) {
    const other = lines[page.amountFirst ? line + step : line - step];
    if (!other || (page.amountFirst ? page.money[index + 1]?.start < other.end : other.start < floor)) return null;
    const found = pick(other.start, other.end);
    if (found !== undefined) return found;
    if (!DESCRIPTION.test(plain.slice(other.start, other.end))) return null;
  }
  return null;
}

// ── De qué clase es ─────────────────────────────────────────────────────────────────────────────

const PER_MONTH_AFTER = /^\W*(?:(?:uyu|pesos|iva inc\w*) )?\W*(?:(?:por|x|al|cada) ?mes\b|\/ ?mes\b|mensual)/;
const PER_MONTH = /\bmensual|\bpor mes\b|\bcuota (?:social|habitual)/;
/** En un gimnasio, lo que no es la cuota del mes. */
const OTHER_PERIOD = /\bdiari[ao]|\bpor dia\b|\bclase\b|matricula|inscripcion|\b(?:bi|tri|cuatri|se)mestral|\banual|\bsemanal|quincen|\b(?:[2-9]|1[0-2]|dos|tres|seis|doce) meses\b/;
const PART = /\b(?:por|cada) (?:etapa|maxilar|sesion|arcada|fase|pieza)\b|\bcada una?\b|\bc\/u\b/;
const RANGE = /^ ?(?:a|-|–|hasta|y) ?(?:u|\$)/;

/** null si es de otro período y no se puede publicar como cuota del mes. */
function kindOf(raw: PriceKind, spot: Spot, money: Money, named: Named): PriceKind | null {
  const near = `${named.before} ${named.after}`;
  const monthly = PER_MONTH_AFTER.test(named.after) || PER_MONTH.test(named.before);
  if (isPlan(named.service)) {
    const above = spot.page.plain.slice(Math.max(0, money.start - 600), money.start);
    if (OTHER_PERIOD.test(near) || !(monthly || /\bcuota\b/.test(named.before) || PER_MONTH.test(above))) return null;
  }
  if (monthly || isPlan(named.service)) return "mensual";
  if (raw === "promo" || PROMO.test(plainOf(spot.quote)) || PROMO.test(near)) return "promo";
  if (raw === "parte" || raw === "mensual" || PART.test(near)) return "parte";
  return raw === "desde" || /\bdesde\b/.test(named.before) || /\bdesde\W*$/.test(spot.page.plain.slice(Math.max(0, money.start - 10), money.start)) || RANGE.test(spot.page.plain.slice(money.end, money.end + 8)) ? "desde" : "precio";
}

// ── La consulta gratis ──────────────────────────────────────────────────────────────────────────

const FREE = /(?:\bconsultas?|evaluacion|valoracion|diagnostico)\b((?:[\s:,-]+[a-z]+){0,8}?)[\s:,-]+(?:(?:es|son) )?(?:totalmente )?(?:gratis|gratuit[ao]s?|sin (?:costo|cargo)|no tiene costo)\b/g;
const NOT_FREE_BETWEEN = /\b(?:no|ni|sin|con|segunda|estacionamiento|parking|control|envio)\b/;
/** «Con tu cobertura, consultas sin cargo» es un beneficio del plan, y «con el tratamiento» es una condición. */
const CONDITION = /\bcobertura|\bafiliad|\bsoci[oa]s?\b|\bplan(?:es)?\b|\bconvenio|\bsegunda\b|\bproxima\b|\bcon (?:el|la|tu|su|cada)\b|\bal (?:contratar|iniciar|realizar)|\bsi (?:te|se|ini|contr)|\bpor (?:whatsapp|mail|telefono)|\bonline\b/;
const saysFree = ({ page, start, end }: Spot): boolean =>
  [...page.plain.slice(start, end).matchAll(FREE)].some(match => {
    const at = start + match.index!;
    const from = page.lines[lineAt(page, at)].start;
    const to = page.lines[lineAt(page, at + match[0].length - 1)].end;
    const sentence = page.plain.slice(from, to).split(/[.;]\s/).find(part => /gratis|gratuit|costo|cargo/.test(part)) ?? "";
    return !NOT_FREE_BETWEEN.test(match[1]) && !CONDITION.test(sentence) && !deniedAt(page, at);
  });

// ── Lo publicable ───────────────────────────────────────────────────────────────────────────────

const DOLLAR_BAND = 40;

function acceptPrice(raw: RawPrice, rubro: Rubro, pages: readonly Page[], day: string, readYear: number): NegocioPrice | null {
  const service = rubro.services.find(item => item.key === raw?.service);
  if (!service?.band || typeof raw.amount !== "number") return null;
  const [low, high] = service.band;
  const label = flat(String(raw.label ?? ""));
  for (const spot of spotsOf(raw.quote, pages)) {
    const { page, quote, start, end } = spot;
    const first = lineAt(page, start);
    const around = page.plain.slice(page.lines[first].start, page.lines[lineAt(page, end - 1)].end);
    if (isOver(around, day, readYear) || titleIsOver(page, first, day, readYear)) continue;
    const base = {
      service: service.key,
      // El rótulo es un trozo de la frase; armado con palabras sueltas podría decir lo contrario.
      label: label.length <= 80 && /\p{L}{4}/u.test(label) && fold(quote).includes(fold(label)) ? label : service.label,
      quote,
      url: page.url,
    };
    if (raw.amount === 0) {
      if (service.key === "consulta" && saysFree(spot)) return { ...base, amount: 0, currency: "UYU", kind: "precio" };
      continue;
    }
    for (const money of page.money) {
      if (money.start < start || money.end > end || money.value !== raw.amount || money.currency !== raw.currency) continue;
      const pesos = money.currency === "USD" ? money.value * DOLLAR_BAND : money.value;
      const named = pesos >= low && pesos <= high ? namedBy(page, money, rubro) : null;
      if (named?.service !== service || named.at < start || named.at >= end || deniedAt(page, named.at)) continue;
      const kind = kindOf(raw.kind, spot, money, named);
      if (kind) return { ...base, amount: money.value, currency: money.currency, kind };
    }
  }
  return null;
}

/** Lo publicable de una lectura el día `day`. Pura: se rehace en cada publicación, y así una promoción vence. */
export function acceptReading(reading: SiteReading | null, rubro: Rubro, pages: SitePages, day: string): { services: NegocioService[]; prices: NegocioPrice[] } {
  if (!reading) return { services: [], prices: [] };
  const raw = (reading.raw ?? {}) as Partial<RawReading>;
  const written = pages.map(page => pageOf(page, rubro));
  const readYear = Number(reading.readAt.slice(0, 4));
  const prices = new Map<string, NegocioPrice>();
  for (const item of Array.isArray(raw.prices) ? raw.prices : []) {
    const price = acceptPrice(item, rubro, written, day, readYear);
    if (price) prices.set([price.service, price.amount, price.currency, price.kind].join(), price);
  }
  const services = new Map<string, NegocioService>();
  for (const item of Array.isArray(raw.services) ? raw.services : []) {
    const service = rubro.services.find(({ key }) => key === item?.service);
    if (!service || services.has(service.key)) continue;
    const spot = spotsOf(item.quote, written).find(found => says(found, service));
    if (spot) services.set(service.key, { key: service.key, from: "sitio", quote: spot.quote });
  }
  // Quien publica su precio, lo ofrece.
  for (const { service, quote } of prices.values()) if (!services.has(service)) services.set(service, { key: service, from: "sitio", quote });
  return { services: [...services.values()], prices: [...prices.values()].sort((a, b) => a.service.localeCompare(b.service) || a.amount - b.amount) };
}
