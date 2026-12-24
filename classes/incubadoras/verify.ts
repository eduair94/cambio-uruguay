// Lo que la IA encuentra buscando en la web se publica sólo si se puede comprobar acá, sin IA: la
// página citada se abre, la cita está escrita tal cual, y la página habla de ESE proyecto y no de otro
// con el mismo nombre.
import { publicUrl } from "./http";
import type { ProjectSheet, Sourced } from "./types";

const MIN_QUOTE = 25;
/** El 598 es el prefijo telefónico del país. */
const LOCAL_CONTEXT = /\b(uruguay\w*|montevideo|universidad ort|anii|598)\b/;

/** Minúsculas, sin acentos ni signos: una comilla tipográfica no puede invalidar una cita. */
export const plainWords = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const contains = (words: string, phrase: string): boolean => ` ${words} `.includes(` ${phrase} `);

/** La cita entera o, si trae puntos suspensivos, cada tramo en su orden. */
export function containsQuote(words: string, quote: string): boolean {
  let rest = ` ${words} `;
  for (const part of quote.split(/\[?(?:\.{3}|…)\]?/).map(plainWords).filter(Boolean)) {
    const at = rest.indexOf(` ${part} `);
    if (at < 0) return false;
    rest = rest.slice(at + part.length + 1);
  }
  return true;
}

/** «Pander: Mi alarma de auto inteligente» también se conoce como «Pander». */
export function projectNames(name: string, brand: string | null, sheetText: string): string[] {
  const short = name.split(/[:(,]| - /)[0];
  const inSheet = brand && contains(plainWords(sheetText), plainWords(brand)) ? [brand] : [];
  return [...new Set([name, short, ...inSheet].map(plainWords))].filter(item => item.length > 2);
}

/** Nombra a quien lo hizo, aunque sea sólo por el apellido: «según Martínez». Un nombre propio va en mayúscula. */
export function namesAPerson(text: string, { people, name }: Pick<ProjectSheet, "people" | "name">): boolean {
  const project = new Set(plainWords(name).split(" "));
  const known = new Set(
    people.flatMap(person => plainWords(person).split(" ")).filter(word => word.length > 3 && !project.has(word))
  );
  return (text.match(/\p{Lu}[\p{L}]+/gu) ?? []).some(word => known.has(plainWords(word)));
}

const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, "");

/** ¿Es el sitio o una cuenta que la propia ficha declara? */
function isOwnPage(url: string, sheet: ProjectSheet): boolean {
  const site = publicUrl(sheet.website);
  if (site && hostOf(site) === hostOf(url)) return true;
  const address = (raw: string): string => hostOf(raw) + new URL(raw).pathname.replace(/\/$/, "");
  return sheet.accounts.some(account => address(url).startsWith(address(account)));
}

/** ¿La página habla de este proyecto? Es suya, o lo nombra y dice algo que lo ubica: el país o quien lo hizo. */
export function isAboutProject(words: string, url: string, sheet: ProjectSheet, names: readonly string[]): boolean {
  if (isOwnPage(url, sheet)) return true;
  if (!names.some(name => contains(words, name))) return false;
  return (
    hostOf(url).endsWith(".uy") ||
    LOCAL_CONTEXT.test(words) ||
    sheet.people.some(person => person.length > 6 && contains(words, plainWords(person)))
  );
}

export const numbersIn = (text: string): string[] => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map(item => item.replace(/[.,]/g, ""));

/** El motivo para no publicar un dato, o `null` si se sostiene. No mira la red. */
export function claimProblem(claim: Sourced, sheet: Pick<ProjectSheet, "people" | "name">): string | null {
  if (!claim.text?.trim() || !claim.quote || plainWords(claim.quote).length < MIN_QUOTE) return "sin texto o con una cita muy corta";
  if (!/^\d{4}(-\d{2})?$/.test(claim.when ?? "")) return `fecha inválida: ${claim.when}`;
  const url = publicUrl(claim.url);
  if (!url) return "sin una dirección pública";
  if (/linkedin\.com\/(in|pub)\//.test(url)) return "es el perfil de una persona";
  if (/fracas/i.test(claim.text)) return "habla de fracaso";
  if (namesAPerson(`${claim.text} ${claim.quote}`, sheet)) return "nombra a una persona";
  // «La ronda 11» puede estar en la dirección (…/funds/11/…) y no en la frase.
  const known = new Set([claim.quote, claim.when, new URL(url).pathname.replaceAll("/", " ")].flatMap(numbersIn));
  const invented = numbersIn(claim.text).filter(item => !known.has(item));
  return invented.length ? `cifras que no están en la cita: ${invented.join(", ")}` : null;
}

/** El texto de la página como está hoy o de su última copia en Internet Archive; `null` si no se pudo leer. */
export type ReadPage = (url: string, copy: "live" | "archived") => Promise<string | null>;

export interface VerifyContext {
  sheet: ProjectSheet;
  names: readonly string[];
  /** YYYY-MM-DD: una página sin fecha se cita con la de hoy. */
  day: string;
  readPage: ReadPage;
}

/** El motivo para no publicar un dato, mirando también la página que cita. */
export async function verifyClaim(claim: Sourced, { sheet, names, day, readPage }: VerifyContext): Promise<string | null> {
  const problem = claimProblem(claim, sheet);
  if (problem) return problem;

  // Un diario que hoy pide suscripción o rehízo el sitio puede tener la nota entera en la copia.
  let failure = "la página no se pudo leer";
  for (const copy of ["live", "archived"] as const) {
    const text = await readPage(claim.url, copy);
    if (!text) continue;
    const words = plainWords(text);
    if (!containsQuote(words, claim.quote)) {
      failure = "la cita no está en la página";
      continue;
    }
    const year = claim.when.slice(0, 4);
    if (year !== day.slice(0, 4) && !`${claim.url} ${words}`.includes(year)) return "el año no está en la página";
    return isAboutProject(words, claim.url, sheet, names) ? null : "la página habla de otra cosa";
  }
  return failure;
}
