// La tasa que publica un prestamista: qué se le pregunta a Claude y qué se comprueba antes de publicarla.
//
// Hasta el 24/12/2026 se aceptaba cualquier página del dominio del prestamista y un solo número. Salían la
// hipoteca de BBVA y la de Scotiabank, el crédito de autos de Itaú y una cartilla de 2022 de ANDA como si
// fueran su préstamo personal, y una tasa distinta cada día donde el sitio publica una por monto y plazo.
// Ahora se guarda el rango entero, y cada cifra tiene que estar escrita en la página que se cita.
import type { LoanLender } from "./catalog";

/** Una TEA de consumo fuera de esto es una tasa mensual o un error. */
export const TEA_MIN = 5;
export const TEA_MAX = 250;
/** Un documento de más de este tiempo ya no dice lo que cobran hoy. */
const MAX_AGE_MONTHS = 12;

/** Lo que contesta Claude. */
export interface RawReading {
  found: boolean;
  product: "pedido" | "otro";
  minPct: number | null;
  maxPct: number | null;
  annualEffective: boolean;
  plusVat: boolean | null;
  url: string | null;
  /** AAAA-MM: desde cuándo rigen o de cuándo es el documento, si la página lo dice. */
  period: string | null;
  otherPct: number | null;
  otherUrl: string | null;
}

/** Una tasa comprobada. */
export interface LenderRate {
  /** La más baja que publica. */
  teaPct: number;
  /** La más alta, si publica más de una. */
  teaMaxPct: number | null;
  /** `false`: la página publica una tasa anual sin decir que sea la efectiva. */
  isTea: boolean;
  /** Si el IVA de los intereses se suma aparte; `null` si no lo dice. */
  plusVat: boolean | null;
  sourceUrl: string;
  period: string | null;
  /** Otra cifra para el mismo préstamo, fuera de ese rango, en otra página del mismo sitio. */
  conflict: { pct: number; url: string } | null;
}

export const READING_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean" },
    product: { type: "string", enum: ["pedido", "otro"] },
    minPct: { type: ["number", "null"] },
    maxPct: { type: ["number", "null"] },
    annualEffective: { type: "boolean" },
    plusVat: { type: ["boolean", "null"] },
    url: { type: ["string", "null"] },
    period: { type: ["string", "null"] },
    otherPct: { type: ["number", "null"] },
    otherUrl: { type: ["string", "null"] },
  },
  required: ["found", "product", "minPct", "maxPct", "annualEffective", "plusVat", "url", "period", "otherPct", "otherUrl"],
} as const;

export const readingSystem = (today: string): string =>
  `Leés tasas de préstamos en sitios oficiales de Uruguay para una comparativa pública. Hoy es ${today}. ` +
  "Buscá y ABRÍ las páginas del prestamista (también sus tarifarios, términos y PDF) antes de contestar. Un `found: false` es una " +
  "respuesta correcta; un número que no está escrito en una página, no. Contestá sólo con el JSON pedido.";

export function readingPrompt({ name, website, source, product }: Pick<LoanLender, "name" | "website" | "source" | "product">): string {
  const [loan, sibling] = product
    ? [`«${product}», su préstamo para cancelar otras deudas`, "su préstamo personal común"]
    : ["un PRÉSTAMO PERSONAL en efectivo", "refinanciación, pasivos"];
  return `¿Qué tasa anual publica hoy ${name} (${website}) para ${loan}, en pesos uruguayos, a una persona cualquiera?
Una página que quizás sirva: ${source}

- minPct y maxPct: la más baja y la más alta de las tasas anuales que publica para ese préstamo (suelen cambiar con el monto y el plazo). Los números tal como están escritos, sin convertir ni sumar el IVA. Si publica una sola, maxPct es null.
- No valen: hipotecarios o vivienda, autos, préstamos verdes, tarjetas, ${sibling}, campañas con fecha (vuelta a clases, fiestas), líneas sólo para jubilados o empleados de una empresa, préstamos en dólares o UI, la tasa de mora ni las tasas mensuales.
- Tampoco valen los topes del BCU: un cuadro de «tasas máximas permitidas» o «topes de usura» dice lo que la ley permite, no lo que cobra. Si es lo único que hay, found es false.
- product: "pedido" si la página habla de ese préstamo; "otro" si es de otro producto.
- annualEffective: true sólo si dice TEA o tasa efectiva anual.
- plusVat: true si aclara que el IVA va aparte, false si aclara que está incluido, null si no lo dice.
- url: la dirección exacta de la página o el PDF donde están escritos esos números. Tiene que ser del sitio del prestamista o de un organismo público (.gub.uy); nunca un comparador, un blog o un diario.
- period: "AAAA-MM" de vigencia o de la fecha del documento, si la página la dice; si no, null. Entre dos documentos, el más nuevo.
- otherPct y otherUrl: si OTRA página del mismo sitio publica para el mismo préstamo una tasa que contradice ese rango, esa cifra y su dirección; si no, null.
- found: false si no hay ninguna página suya con esa tasa escrita.`;
}

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

type Site = Pick<LoanLender, "website" | "documents">;

/** El sitio del prestamista, sus subdominios, donde sube sus documentos o un organismo público. */
export function isOfficialFor(url: string, { website, documents }: Site): boolean {
  if (documents && url.startsWith(documents)) return true;
  const [host, own] = [hostOf(url), hostOf(website).split(".")];
  // «solicitar.creditodelacasa.com.uy» y «creditodelacasa.com.uy» son la misma casa.
  const base = own.slice(own.slice(-2).join(".") === "com.uy" ? -3 : -2).join(".");
  return [base, "gub.uy"].some(owner => host === owner || host.endsWith(`.${owner}`));
}

/** En la dirección: la página es de otro producto, de una campaña o del sitio argentino, aunque la cifra esté ahí. */
const OTHER_PRODUCT = /hipotec|inmobiliari|vivienda|automotor|automovil|vehicul|\bautos?\b|green|verde-|sustentable|tarjeta|sucursal|locales|jubilad|vuelta-?a-?(?:las-?)?clases|\/ar(?:\/|$)/i;
const plausible = (pct: unknown): pct is number => typeof pct === "number" && pct >= TEA_MIN && pct <= TEA_MAX;

/** ¿La cifra está escrita como porcentaje? Un entero («24») vale con su % al lado o como punta de un rango («24 a 39 %»). */
export function writesPercent(text: string, pct: number): boolean {
  const [whole, decimals = ""] = String(pct).split(".");
  const digits = decimals ? `${whole}[.,]${decimals}0*` : `${whole}(?:[.,]0+)?`;
  const near = decimals ? "" : "(?=\\s*(?:(?:a|al|y|e|hasta|-|–|—)\\s*\\d[\\d.,]*\\s*)?%)";
  return new RegExp(`(?<![\\d.,])${digits}(?![.,]?\\d)${near}`).test(text);
}

function monthsSince(period: string, today: string): number {
  const [year, month] = period.split("-").map(Number);
  return (Number(today.slice(0, 4)) - year) * 12 + Number(today.slice(5, 7)) - month;
}

/** Lo viejo se nota en lo que dice la página o en la carpeta donde está subida (…/2022/05/cartilla.pdf). */
function isOld(url: string, period: string | null, today: string): boolean {
  if (period) return monthsSince(period, today) > MAX_AGE_MONTHS;
  const uploaded = /\/(20\d{2})\/(\d{2})\//.exec(url);
  return !!uploaded && monthsSince(`${uploaded[1]}-${uploaded[2]}`, today) > MAX_AGE_MONTHS;
}

/** Los topes de cada tabla del BCU. */
export type CapTables = readonly (readonly number[])[];

/**
 * ¿Las dos puntas son topes de una misma tabla del BCU? Varios sitios publican ese cuadro, redondeado o cortado
 * a dos decimales. Una cifra sola no alcanza: FUCEREP cobra 30,21 % y ése también es un tope.
 */
export const areLegalCaps = ({ teaPct, teaMaxPct }: Pick<LenderRate, "teaPct" | "teaMaxPct">, tables: CapTables): boolean =>
  teaMaxPct !== null && tables.some(caps => [teaPct, teaMaxPct].every(pct => caps.some(cap => Math.abs(cap - pct) < 0.0101)));

export type ReadPage = (url: string) => Promise<string | null>;

/** La tasa, si se sostiene; si no, el motivo para no publicarla. */
export async function checkReading(raw: RawReading, lender: Site, readPage: ReadPage, today: string, caps: CapTables): Promise<LenderRate | { problem: string }> {
  const { minPct, url } = raw;
  if (!raw.found || !url || minPct === null) return { problem: "no publica su tasa" };
  if (raw.product !== "pedido" || OTHER_PRODUCT.test(url)) return { problem: `es de otro producto: ${url}` };
  const maxPct = raw.maxPct !== null && raw.maxPct !== minPct ? raw.maxPct : null;
  if (!plausible(minPct) || (maxPct !== null && (!plausible(maxPct) || maxPct < minPct))) return { problem: `cifras imposibles: ${minPct}–${raw.maxPct}` };
  if (areLegalCaps({ teaPct: minPct, teaMaxPct: maxPct }, caps)) return { problem: `son los topes del BCU, no su tasa: ${url}` };
  if (!isOfficialFor(url, lender)) return { problem: `no es su sitio: ${url}` };
  const period = /^20\d{2}-(0[1-9]|1[0-2])$/.test(raw.period ?? "") ? raw.period : null;
  if (isOld(url, period, today)) return { problem: `es un documento viejo: ${period ?? url}` };

  const text = await readPage(url);
  if (!text) return { problem: `la página no se pudo leer: ${url}` };
  const missing = [minPct, maxPct].filter((pct): pct is number => pct !== null && !writesPercent(text, pct));
  if (missing.length) return { problem: `no está escrito en la página: ${missing.join(", ")} (${url})` };

  return {
    teaPct: minPct,
    teaMaxPct: maxPct,
    isTea: raw.annualEffective,
    plusVat: raw.plusVat,
    sourceUrl: url,
    period,
    conflict: await conflictOf(raw, { minPct, maxPct }, lender, readPage),
  };
}

/** Una contradicción se cuenta sólo si también está escrita: si no, la aclaración sería el error. */
async function conflictOf(raw: RawReading, { minPct, maxPct }: { minPct: number; maxPct: number | null }, lender: Site, readPage: ReadPage): Promise<LenderRate["conflict"]> {
  const { otherPct: pct, otherUrl: url } = raw;
  const inRange = plausible(pct) && pct >= minPct && pct <= (maxPct ?? minPct);
  if (!plausible(pct) || !url || inRange || !isOfficialFor(url, lender) || OTHER_PRODUCT.test(url)) return null;
  const text = await readPage(url);
  return text && writesPercent(text, pct) ? { pct, url } : null;
}
