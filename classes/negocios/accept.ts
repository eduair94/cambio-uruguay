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
const flat = (value: string): string =>
  value
    .normalize("NFC")
    .replace(/[\s\u00a0\u200b]+/g, " ")
    .trim();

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
/** «U$S», «US$», «US $», «U$D» y «USD850» son dólares; «$», «$U» y «U$U», pesos. «U$ 150» no se sabe, y «R$ 900» son reales. */
const DOLLARS = String.raw`u ?\$ ?s|u ?s ?\$|u ?\$ ?d|usd|dolares`;
const PESOS = String.raw`u\$u|(?<!(?<![a-z])(?:us?|a?r) ?)\$ ?(?:u(?![a-z]))?|uyu|pesos`;
const MONEY = new RegExp(
  `(?:(?<![a-z])(${DOLLARS})|(?:${PESOS})) ?:? ?(${NUMBER})(?: ?(${DOLLARS})(?![a-z]))?|(?<![\\d.,])(${NUMBER}) ?(?:(${DOLLARS})(?![a-z])|(?:pesos|uyu|\\$)(?! ?\\d))`,
  "g"
);

/** «1.700», «1,700», «1700» y «1.700,50». Con tres cifras detrás, el punto o la coma son de miles. */
const valueOf = (written: string): number => {
  const cents = /[.,](\d{1,2})$/.exec(written);
  const whole = cents ? written.slice(0, cents.index) : written;
  return Number(whole.replace(/[.,]/g, "")) + (cents ? Number(cents[1]) / 10 ** cents[1].length : 0);
};
const moneyIn = (plain: string): Money[] =>
  [...plain.matchAll(MONEY)].reduce<Money[]>((found, match) => {
    const money: Money = {
      start: match.index!,
      end: match.index! + match[0].length,
      value: valueOf(match[2] ?? match[4]),
      currency: match[1] || match[3] || match[5] ? "USD" : "UYU",
    };
    const last = found[found.length - 1];
    // «1.500 pesos uruguayos $ 1.500»: el mismo monto para el lector de pantalla y para el ojo.
    if (last && last.value === money.value && last.currency === money.currency && /^(?: (?:pesos )?uruguayos?)?\W*$/.test(plain.slice(last.end, money.start)))
      last.end = money.end;
    else found.push(money);
    return found;
  }, []);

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
  const alone = texts.flatMap((text, index) =>
    moneyIn(text).length && !/[a-z]/.test(text.replace(MONEY, "").replace(/\b(?:desde|iva|inc\w*|por|mes|c u)\b/g, "")) ? [index] : []
  );
  const names = (index: number): boolean => rubro.services.some(service => service.proof.test(texts[index] ?? ""));
  // El nombre de arriba puede estar detrás de «por maxilar» y «Efectivo / transferencia».
  let title = (alone[0] ?? 0) - 1;
  while (title > 0 && !names(title) && DESCRIPTION.test(texts[title])) title--;
  const after = (alone[alone.length - 1] ?? texts.length) + 1;
  const below = names(after) && texts[after].length <= 40;
  return { url: raw.url, written, plain, lines, money, amountFirst: below && (!names(title) || HEADING.test(texts[title])) };
}

/** Dónde está escrita esa frase: todas las veces. */
function spotsOf(quote: unknown, pages: readonly Page[]): Spot[] {
  if (typeof quote !== "string") return [];
  const text = flat(quote);
  if (text.length < QUOTE_MIN || text.length > QUOTE_MAX) return [];
  return pages.flatMap(page => {
    const spots: Spot[] = [];
    for (let at = page.written.indexOf(text); at >= 0; at = page.written.indexOf(text, at + 1))
      spots.push({ page, quote: text, start: at, end: at + text.length });
    return spots;
  });
}
const lineAt = (page: Page, at: number): number => page.lines.findIndex(line => at < line.end + 1);
const textOf = (page: Page, index: number): string => (page.lines[index] ? page.plain.slice(page.lines[index].start, page.lines[index].end) : "");
const hasMoney = (text: string): boolean => moneyIn(text).length > 0;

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
const NUMERIC = /\b(?!24\/7\b)(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?\b/g;
const YEAR = /\b20[12]\d\b/g;
/** «Desde 2015 cuidamos tu sonrisa» no es la fecha de un precio. */
const SINCE = /(?:desde|fundad[ao]s?|cread[ao]s?|inici\w+|trayectoria|experiencia)(?: [a-z]+){0,3} $/;
const UNTIL = /\bhasta\b|\bval\w+\b|\bvigen\w*|\bvence\w*|\bdurante\b|\bsolo (?:por|en)\b|\b(?:este|todo el|por el) mes\b/;
const PROMO = /\bpromo|\bdescuento|\boferta|\bbonific|\bantes\b|\btiempo limitado|\d ?% ?off|\bcyber|\bblack\b/;

const lastDay = (year: number, month: number, day?: number): string => new Date(Date.UTC(year, day ? month - 1 : month, day ?? 0)).toISOString().slice(0, 10);
/** El último día que nombra ese texto. Un mes sin año es del año en que se leyó. */
function lastDayIn(text: string, readYear: number): string | null {
  const plain = text.replace(MONEY, blank);
  const ends = [
    ...[...plain.matchAll(MONTH)].map(([, date, name, year]) =>
      lastDay(Number(year ?? readYear), MONTHS.findIndex(month => new RegExp(`^${month}$`).test(name)) + 1, date ? Number(date) : undefined)
    ),
    ...[...plain.matchAll(NUMERIC)].flatMap(([, date, month, year]) =>
      Number(month) >= 1 && Number(month) <= 12 && Number(date) <= 31
        ? [lastDay(year ? (Number(year) % 100) + 2000 : readYear, Number(month), Number(date))]
        : []
    ),
  ].sort();
  return ends.pop() ?? null;
}
/** ¿Ese texto habla de una fecha que ya pasó? */
function isOver(text: string, day: string, readYear: number): boolean {
  if ([...text.matchAll(YEAR)].some(match => Number(match[0]) < Number(day.slice(0, 4)) && !SINCE.test(text.slice(0, match.index)))) return true;
  const plain = text.replace(MONEY, blank);
  const end = UNTIL.test(plain) || PROMO.test(plain) ? lastDayIn(text, readYear) : null;
  return !!end && end < day;
}
const FROM = new RegExp(`\\b(?:durante|en|desde|a partir del?)(?: el| todo)?(?: mes de)? (?:(\\d{1,2}) de )?(${MONTHS.join("|")})\\b(?: (?:del? )?(20\\d\\d))?`, "g");
/** «Durante enero de 2027», dicho en diciembre: todavía no empezó. */
const startsLater = (text: string, day: string, readYear: number): boolean =>
  [...text.matchAll(FROM)].some(
    ([, date, name, year]) =>
      new Date(
        Date.UTC(
          Number(year ?? readYear),
          MONTHS.findIndex(month => new RegExp(`^${month}$`).test(name)),
          Number(date ?? 1)
        )
      )
        .toISOString()
        .slice(0, 10) > day
  );
/** «Durante noviembre», «válido hasta el 30/11». */
const isDated = (text: string): boolean => UNTIL.test(text) && !!lastDayIn(text, 2000);
/** Hasta dónde se busca la fecha de una promoción, y cuánto dura publicada la que no dice ninguna. */
const PROMO_REACH = 6;
const UNDATED_PROMO_DAYS = 30;
/** Una promoción vale entre las fechas escritas más cerca: en su renglón, en el de abajo o en el párrafo de arriba. */
function promoIsOff(page: Page, first: number, last: number, day: string, { readYear, seen }: Moment): boolean {
  for (let step = 0; step <= PROMO_REACH; step++) {
    const near = step ? [textOf(page, first - step), textOf(page, last + step)] : [page.plain.slice(page.lines[first].start, page.lines[last].end)];
    if (near.some(text => startsLater(text, day, readYear))) return true;
    const ends = near.map(text => lastDayIn(text, readYear)).filter((end): end is string => !!end);
    // Con una fecha arriba y otra abajo no se sabe cuál es la suya: vale la que vence antes.
    if (ends.length) return ends.sort()[0] < day;
  }
  return Date.parse(day) - Date.parse(seen) > UNDATED_PROMO_DAYS * 86_400_000;
}
interface Moment {
  /** El año de la lectura: el de un mes escrito sin año. */
  readYear: number;
  /** El último día en que el sitio decía esto. */
  seen: string;
}
/** Una lista de precios lleva el año en el título, no en cada renglón. */
const TITLE = /precio|tarifa|arancel|lista|vigen|valores|promo|beneficio/;
const TITLE_REACH = 60;
const isTitle = (text: string): boolean => text.length <= 120 && !hasMoney(text) && TITLE.test(text);
/** El título más cercano hacia arriba que cumple `like`. */
function titleOver(page: Page, index: number, like: (text: string) => boolean): string | null {
  for (let line = index - 1; line >= Math.max(0, index - TITLE_REACH); line--)
    if (isTitle(textOf(page, line)) && like(textOf(page, line))) return textOf(page, line);
  return null;
}
const titleIsOver = (page: Page, index: number, day: string, readYear: number): boolean =>
  isOver(titleOver(page, index, text => /\b20[12]\d\b/.test(text)) ?? "", day, readYear);
/** «PROMO NOVIEMBRE» arriba de la tarjeta. */
const PROMO_TITLE = /^\W*(?:[a-z]+ )?(?:promo|oferta|cyber|black friday)/;
function underPromo(page: Page, index: number): boolean {
  for (let line = index - 1; line >= Math.max(0, index - PROMO_REACH); line--)
    if (textOf(page, line).length <= 80 && !hasMoney(textOf(page, line)) && PROMO_TITLE.test(textOf(page, line))) return true;
  return false;
}

// ── ¿De qué es ese monto? ───────────────────────────────────────────────────────────────────────

/** Lo que acompaña al servicio sin ser lo que se cobra: «corona (sobre implante)», «limpieza para niños». */
const ASIDE = [
  /\([^)]*\)?/g,
  /\b(?:no |sin )?inclu(?:ye|yen|yendo|ido|ida)\b.*/g,
  /\bsobre (?:el |los |un )?[a-z]+/g,
  /\bpara [a-z]+(?: (?:y|o|e) [a-z]+)*/g,
  /\b(?:previ[ao]|despues|antes) (?:de|a) .*/g,
  /\bcon (?:tu|el|la|cada|su) .*/g,
];
const TOGETHER = /[+&,/]|\b(?:y|e|o|mas|con)\b/;
/** Un monto que no es el precio: lo que se ahorra, un tope, una seña. */
const NOT_THE_PRICE = /(?:descuento|ahorr\w*|bonific\w*|hasta|sena|matricula|inscripcion|estacionamiento|envio|\d cuotas?)(?: (?:de|x|por))?\W*$/;
/** Una cuota, una entrega o un ahorro, escritos en cualquier lugar entre el nombre y el monto. */
const INSTALMENT_BEFORE = /\bcuotas?\b|\bpagos\b|\bpago (?:inicial|mensual|parcial|de)\b|\bentrega\b|\banticipo\b|\bfinanci\w+|\bsena\b|\bahorr\w+|\d ?x\W*$/;
const INSTALMENT_AFTER =
  /^(?!\W*(?:[a-z]+ ){0,2}hasta\b)\W*(?:(?:[a-z]+ ){0,3}(?:x|por|en) ?(?:\d+|tres|seis|diez|doce) ?(?:cuotas?|pagos?|meses|veces)\b|(?:la |por |cada |de |como )?(?:cuotas?|entrega|anticipo|sena|inicial(?:es)?)\b)/;
/** «$ 48.000 en 12 cuotas de $ 4.000»: el primero es el total. */
const INSTALMENTS_OF = /\b(?:cuotas|pagos)\b[^.]{0,30}\bde\W*$/;
/** Un trabajo sobre lo que ya se hizo no es el tratamiento: «control de ortodoncia», «reparación de prótesis». */
const JOINED = String.raw`(?: [a-z]+)?(?: (?:de|del|la|las|los|el|tu|tus|para|su|sus))+ $`;
const NOT_ITSELF = new RegExp(
  String.raw`\b(?:control(?:es)?|retir\w+|remocion|reposicion|repar\w+|compostura|rebase|estudios?|planificacion|mantenimiento|recement\w*|ajustes?|cambios?|provisori[ao]s?|limpieza)` +
    JOINED
);
const ONLY_PART = new RegExp(String.raw`\b(?:colocacion|instalacion|cementado)` + JOINED);
const PROVISIONAL = /^\W*(?:[a-z]+ )?(?:provisori|provisional|temporari|temporal|de (?:estudio|repuesto|prueba))/;
/** Lo que se quita ES la limpieza y el arreglo: «remoción de sarro». */
const REMOVED = /^(?:sarro|caries)$/;
/** El precio de unos pocos: el de los socios de un plan. */
const MEMBERS = /(?<!\bno )\b(?:soci[oa]s?|afiliad\w*|beneficiari\w*|convenios?|cobertura|exclusiv\w+ para)\b/;
/** Lo que vale en general, dicho por un artículo. */
const MARKET =
  /\bpromedio\b|\ben el mercado\b|\b(?:costos?|precios?|valor|cuestan?|salen?|vale)\b.*\ben (?:uruguay|argentina)\b|\ben (?:uruguay|argentina)\b.*\b(?:costos?|precios?|cuestan?|vale)\b|\boscil\w+|\bsuelen? (?:costar|valer|salir|rondar|estar)\b|\brond\w+|\bpued\w+ (?:costar|valer|variar|salir)/;
const TAX_APART = /^\W*(?:[a-z]+ )?(?:\+|\bmas\b|\bsin\b|\bno inclu\w+(?: el)?) ?iva\b/;
/** «$ 488 / mes durante los primeros 3 meses»: después cuesta otra cosa. */
const INTRODUCTORY = /\b(?:primer|primeros?|primeras?) (?:\d+ |dos |tres |seis )?(?:mes(?:es)?|cuotas?)\b/;
const WAS = /^\W*(?:antes|precio (?:anterior|de lista))\W*$/;
/** Lo que se cobra por tramos: un monto suelto es la instalación, salvo que diga que es todo. */
const STAGED: ReadonlySet<string> = new Set(["brackets"]);
const WHOLE = /\bcomplet[ao]s?\b|\btotal\b|\btodo el tratamiento\b/;
const PACK = /\bpacks?\b|\bcombos?\b|\bpaquetes?\b|\bplan(?:es)?\b(?! de)/;
const NOT_THE_PRICE_AFTER = /^\W*(?:de )?(?:descuento|off\b|menos|ahorro|bonific)/;
const OLD_PRICE = /\b(?:antes|precio (?:anterior|de lista|normal|regular)|de lista|era)\W*(?:de )?\W*$/;
const NEAR = 160;
const LINES_BETWEEN = 4;
/** Entre el nombre y el monto de una tarjeta va su descripción. Un renglón corto es el nombre de otra cosa. */
const DESCRIPTION =
  /^.{25,}$|^\W*\d+ ?(?:min\w*|hs?|horas?)\W*(?:\d+ ?min\w*)?$|^\W*(?:desde|precio|valor|total|tratamiento completo|completo|efectivo|transferencia|contado|debito|credito|por|cada|de|hasta|para|ambos|opcion)\b/;
/** «Implante / con corona / $ 45.000»: el renglón del medio completa el nombre, no lo cambia. */
const JOINS_NAME = /^\W*(?:con|sin|sobre|mas|y|e|incluye)\b/;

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
  /** El renglón que lo nombra: entero, hasta el nombre y desde el nombre. */
  before: string;
  lead: string;
  rest: string;
  /** Del nombre al monto. */
  between: string;
  /** Lo que sigue al monto, con el renglón de abajo si habla de este precio. */
  after: string;
}
/** El renglón de abajo de un precio, si no nombra otra cosa: «x 12 cuotas», «Trimestral», «Válido hasta el 30/11». */
function noteBelow(page: Page, index: number, rubro: Rubro): string {
  const text = textOf(page, index + 1);
  return text.length <= 90 && !hasMoney(text) && !rubro.services.some(service => !isPlan(service) && service.proof.test(text)) ? text : "";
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
  const alone = next === lines[line].end;
  const written = plain.slice(money.end, next).split(/[;|]|\.\s/)[0];
  const after = alone ? `${written} ${noteBelow(page, line, rubro)}` : written;
  // Dos montos pegados: el tachado y el de hoy, o el de socios y el de todos. La página no dice cuál es cuál.
  if (
    [index, index + 1].some(
      item =>
        page.money[item - 1] &&
        page.money[item] &&
        page.money[item].currency === page.money[item - 1].currency &&
        !plain.slice(page.money[item - 1].end, page.money[item].start).trim()
    )
  )
    return null;
  const tail = plain.slice(Math.max(floor, lines[line].start), money.start);
  if (NOT_THE_PRICE.test(tail) || NOT_THE_PRICE_AFTER.test(after)) return null;
  if (OLD_PRICE.test(tail) && page.money[index + 1]?.start < lines[line].end) return null;

  const pick = (from: number, to: number): Named | null | undefined => {
    // La oración que llega hasta el monto; si después del último punto no hay nada, la anterior.
    const text = plain.slice(from, to);
    const stops = [...text.matchAll(/[.;|]\s|[!?]|\ba? ?consultar\b/g)].map(stop => stop.index! + stop[0].length);
    const cut = stops.reverse().find(stop => /[a-z]/.test(text.slice(stop))) ?? 0;
    const subject = subjectOf(text.slice(cut), rubro);
    if (!subject) return subject === null ? null : undefined;
    const at = from + cut + subject.from;
    return {
      service: subject.service,
      at,
      before: text.slice(cut),
      lead: text.slice(cut, cut + subject.from),
      rest: text.slice(cut + subject.to),
      between: at < money.start ? plain.slice(from + cut + subject.to, money.start) : plain.slice(money.end, at),
      after,
    };
  };
  const own = pick(Math.max(floor, lines[line].start), money.start);
  if (own !== undefined) return own;
  if (!/[a-z]/.test(tail.replace(/\bdesde\b/, ""))) {
    // «$ 1.700 Limpieza» en un renglón con un solo monto.
    if (/[a-z]/.test(written) && !page.money.some(other => other !== money && other.start >= lines[line].start && other.end <= lines[line].end)) {
      const right = pick(money.end, money.end + written.length);
      if (right !== undefined) return right;
    }
  }
  for (let step = 1; step <= LINES_BETWEEN; step++) {
    const other = lines[page.amountFirst ? line + step : line - step];
    if (!other || (page.amountFirst ? page.money[index + 1]?.start < other.end : other.start < floor)) return null;
    const found = pick(other.start, other.end);
    if (found && JOINS_NAME.test(textOf(page, page.amountFirst ? line + step : line - step))) return null;
    if (found) return isInPack(page, line - step, found.service, rubro) ? null : found;
    if (found === null) return null;
    if (!DESCRIPTION.test(plain.slice(other.start, other.end))) return null;
  }
  return null;
}

/** Tres palabras como mucho, y no «Trabajamos con prótesis». */
const LIST_ITEM = /^(?!.*mos\b)\W*[a-z]+(?:\W+[a-z]+){0,2}\W*$/;
/** «Consulta / Limpieza / Blanqueamiento / $ 7.500»: el precio es del conjunto, no del último renglón. */
function isInPack(page: Page, index: number, service: RubroService, rubro: Rubro): boolean {
  if (page.amountFirst || isPlan(service)) return false;
  const above = textOf(page, index - 1);
  if (/^\W*\+\W*$/.test(above) || /^\W*\+/.test(textOf(page, index))) return true;
  if (
    !hasMoney(above) &&
    LIST_ITEM.test(above) &&
    !isTitle(above) &&
    rubro.services.some(other => other.band && other !== service && other.proof.test(above)) &&
    !service.proof.test(above)
  )
    return true;
  for (let line = index; line >= Math.max(0, index - PROMO_REACH) && !hasMoney(textOf(page, line)); line--)
    if (textOf(page, line).length <= 60 && PACK.test(textOf(page, line))) return true;
  return false;
}
/** ¿Es lo que paga cualquiera por ese tratamiento entero? */
function isItsPrice(page: Page, money: Money, named: Named): boolean {
  const line = lineAt(page, money.start);
  if (TAX_APART.test(named.after) || INTRODUCTORY.test(named.after) || WAS.test(textOf(page, line - 1))) return false;
  if (isPlan(named.service)) return true;
  const { lead, rest, between, after } = named;
  const next = page.money[page.money.indexOf(money) + 1];
  const isTotal = !!next && next.value < money.value && INSTALMENTS_OF.test(page.plain.slice(money.end, next.start));
  if (INSTALMENT_BEFORE.test(between) || INSTALMENT_BEFORE.test(lead) || (INSTALMENT_AFTER.test(after) && !isTotal)) return false;
  if ((NOT_ITSELF.test(lead) && !REMOVED.test(page.plain.slice(named.at).match(/^[a-z]+/)?.[0] ?? "")) || PROVISIONAL.test(rest)) return false;
  if (PACK.test(lead)) return false;
  const near = `${lead} ${between} ${after}`;
  const above = textOf(page, lineAt(page, named.at) - 1);
  return !MARKET.test(near) && !MEMBERS.test(`${near} ${hasMoney(above) ? "" : above}`) && !MEMBERS.test(titleOver(page, line, () => true) ?? "");
}

// ── De qué clase es ─────────────────────────────────────────────────────────────────────────────

const PER_MONTH_AFTER = /^\W*(?:(?:uyu|pesos|iva inc\w*) )?\W*(?:(?:por|x|al|cada) ?mes\b|\/ ?mes\b|mensual)/;
const PER_MONTH = /\bmensual|\bpor mes\b|\bcuota (?:social|habitual)/;
/** En un gimnasio, lo que no es la cuota del mes. */
const OTHER_PERIOD =
  /\bdiari[ao]|\b(?:por|un|1) dia\b|\bpor hora\b|\bturistas?\b|\bclase\b|\b\d+ (?:clases|sesiones|pases|ingresos)\b(?! (?:por|a la) semana)|matricula|inscripcion|\b(?:bi|tri|cuatri|se)mestr|\banual|\bano\b|\bsemanal(?!es)|quincen|\b(?:[2-9]|1[0-2]|dos|tres|seis|doce) meses\b/;
const PART = /\b(?:por|cada) (?:etapa|maxilar|sesion|arcada|fase|pieza|diente|unidad|rueda|cubierta|control|elemento)\b|\bcada una?\b|\bc\/u\b/;
const RANGE = /^ ?(?:a|-|–|hasta|y) ?(?:u|\$)/;

/** null si es de otro período y no se puede publicar como cuota del mes. */
function kindOf(raw: PriceKind, spot: Spot, money: Money, named: Named): PriceKind | null {
  const { page } = spot;
  const near = `${named.before} ${named.between} ${named.after}`;
  const monthly = PER_MONTH_AFTER.test(named.after) || PER_MONTH.test(named.before);
  if (isPlan(named.service)) {
    // El título de arriba vale sólo si la lectura también dijo que es por mes.
    const above = raw === "mensual" ? page.plain.slice(Math.max(0, money.start - 600), money.start) : "";
    if (OTHER_PERIOD.test(near) || !(monthly || /\bcuota\b/.test(named.before) || PER_MONTH.test(above))) return null;
  }
  if (monthly || isPlan(named.service)) return "mensual";
  if (raw === "promo" || PROMO.test(plainOf(spot.quote)) || PROMO.test(near) || isDated(named.after) || underPromo(page, lineAt(page, named.at)))
    return "promo";
  if (raw === "parte" || raw === "mensual" || PART.test(near) || ONLY_PART.test(named.lead) || (STAGED.has(named.service.key) && !WHOLE.test(near)))
    return "parte";
  return raw === "desde" || /\bdesde\b/.test(`${named.before} ${named.between}`) || RANGE.test(page.plain.slice(money.end, money.end + 8)) ? "desde" : "precio";
}

// ── La consulta gratis ──────────────────────────────────────────────────────────────────────────

const FREE =
  /(?:\bconsultas?|evaluacion|valoracion|diagnostico)\b((?:[\s:,-]+[a-z]+){0,8}?)[\s:,-]+(?:(?:es|son) )?(?:totalmente )?(?:gratis|gratuit[ao]s?|sin (?:costo|cargo)|no tiene costo)\b/g;
const NOT_FREE_BETWEEN = /\b(?:no|ni|sin|con|segunda|estacionamiento|parking|control|envio)\b/;
/** «Con tu cobertura, consultas sin cargo» es un beneficio del plan, y «con el tratamiento» es una condición. */
const CONDITION =
  /\bcobertura|\bafiliad|\bsoci[oa]s?\b|\bplan(?:es)?\b|\bconvenio|\bsegunda\b|\bproxima\b|\bcon (?:el|la|tu|su|cada)\b|\bal (?:contratar|iniciar|realizar)|\bsi (?:te|se|ini|contr)|\bpor (?:whatsapp|mail|telefono)|\bonline\b|\bcompr\w+|\badquir\w+|\bpresentando\b|\bjubilad|\bmenores\b/;
/** Lo mismo, dicho en el título de arriba o en el renglón de abajo. */
const FOR_MEMBERS = /\bcobertura|\bafiliad|\bsoci[oa]s?\b|\bplan(?:es)?\b(?! de tratamiento)|\bconvenio|\bbeneficios?\b|\bcontrat/;
const CONDITION_REACH = 3;
const isForMembers = (page: Page, first: number, last: number): boolean =>
  (FOR_MEMBERS.test(textOf(page, last + 1)) && !/gratis|gratuit|sin (?:costo|cargo)/.test(textOf(page, last + 1))) ||
  Array.from({ length: CONDITION_REACH }, (_, step) => textOf(page, first - 1 - step)).some(text => text.length <= 90 && FOR_MEMBERS.test(text));
const saysFree = ({ page, start, end }: Spot): boolean =>
  [...page.plain.slice(start, end).matchAll(FREE)].some(match => {
    const at = start + match.index!;
    const first = lineAt(page, at);
    const last = lineAt(page, at + match[0].length - 1);
    const sentence =
      page.plain
        .slice(page.lines[first].start, page.lines[last].end)
        .split(/[.;]\s/)
        .find(part => /gratis|gratuit|costo|cargo/.test(part)) ?? "";
    return !NOT_FREE_BETWEEN.test(match[1]) && !CONDITION.test(sentence) && !isForMembers(page, first, last) && !deniedAt(page, at);
  });

// ── Lo publicable ───────────────────────────────────────────────────────────────────────────────

const DOLLAR_BAND = 40;

function acceptPrice(raw: RawPrice, rubro: Rubro, pages: readonly Page[], day: string, moment: Moment): NegocioPrice | null {
  const service = rubro.services.find(item => item.key === raw?.service);
  if (!service?.band || typeof raw.amount !== "number") return null;
  const [low, high] = service.band;
  const label = flat(String(raw.label ?? ""));
  for (const spot of spotsOf(raw.quote, pages)) {
    const { page, quote, start, end } = spot;
    const first = lineAt(page, start);
    const last = lineAt(page, end - 1);
    const around = `${page.plain.slice(page.lines[first].start, page.lines[last].end)} ${noteBelow(page, last, rubro)}`;
    if (isOver(around, day, moment.readYear) || titleIsOver(page, first, day, moment.readYear)) continue;
    const isCurrent = (kind: PriceKind): boolean => kind !== "promo" || !promoIsOff(page, first, last, day, moment);
    const base = {
      service: service.key,
      // El rótulo es un trozo de la frase; armado con palabras sueltas podría decir lo contrario.
      label: label.length <= 80 && /\p{L}{4}/u.test(label) && fold(quote).includes(fold(label)) ? label : service.label,
      quote,
      url: page.url,
    };
    if (raw.amount === 0) {
      const kind: PriceKind = PROMO.test(around) || isDated(around) || underPromo(page, first) ? "promo" : "precio";
      if (service.key === "consulta" && saysFree(spot) && isCurrent(kind)) return { ...base, amount: 0, currency: "UYU", kind };
      continue;
    }
    for (const money of page.money) {
      if (money.start < start || money.end > end || money.value !== raw.amount || money.currency !== raw.currency) continue;
      const pesos = money.currency === "USD" ? money.value * DOLLAR_BAND : money.value;
      const named = pesos >= low && pesos <= high ? namedBy(page, money, rubro) : null;
      if (named?.service !== service || named.at < start || named.at >= end || deniedAt(page, named.at) || !isItsPrice(page, money, named)) continue;
      const kind = kindOf(raw.kind, spot, money, named);
      if (kind && isCurrent(kind)) return { ...base, amount: money.value, currency: money.currency, kind };
    }
  }
  return null;
}

/**
 * Lo publicable de una lectura el día `day`. Pura: se rehace en cada publicación, y así una promoción vence.
 * `seen` es la última vez que el sitio decía esto: puede ser después de la lectura, si no cambió.
 */
export function acceptReading(
  reading: SiteReading | null,
  rubro: Rubro,
  pages: SitePages,
  day: string,
  seen = reading?.readAt ?? day
): { services: NegocioService[]; prices: NegocioPrice[] } {
  if (!reading) return { services: [], prices: [] };
  const raw = (reading.raw ?? {}) as Partial<RawReading>;
  const written = pages.map(page => pageOf(page, rubro));
  const moment: Moment = { readYear: Number(reading.readAt.slice(0, 4)), seen };
  const prices = new Map<string, NegocioPrice>();
  for (const item of Array.isArray(raw.prices) ? raw.prices : []) {
    const price = acceptPrice(item, rubro, written, day, moment);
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
