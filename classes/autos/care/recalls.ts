// Campañas de retiro de vehículos: los avisos «Alerta/Recall» que publica la Unidad Defensa del
// Consumidor del Ministerio de Economía.
//
// Es una lista de notas, no una base: el título nombra marca y modelos, y el cuerpo trae siempre los
// mismos rótulos («Producto:», «Números de chasis», «Defecto:», «Riesgo:»). Muestra entera leída el
// 2026-12-02: 321 notas.
//
// QUÉ SE AFIRMA Y QUÉ NO. Una campaña alcanza a algunos números de chasis, no a un modelo: la página dice
// «puede alcanzarlo» y manda a la lista oficial. Que un modelo no tenga campaña no quiere decir que no
// tenga problemas: sin campaña no se muestra nada.
//
// PRECISIÓN SOBRE RECALL: sólo cuenta un modelo del directorio cuyo nombre aparece entero en el título o en
// el «Producto:» de una nota de su marca. «318i» no se convierte en «Serie 3».
import { fold } from "../normalize";

export const RECALLS_BASE = "https://www.gub.uy";
export const RECALLS_LIST = `${RECALLS_BASE}/ministerio-economia-finanzas/tematica/recallalertas`;

/** Una nota tal como se leyó: los modelos se vuelven a cruzar en cada corrida. */
export interface RecallNotice {
  path: string;
  title: string;
  /** AAAA-MM-DD. */
  publishedAt: string | null;
  product: string;
  /** «falla en el mecanismo de dirección», del titular del comunicado. */
  failure: string | null;
  defect: string | null;
  units: number | null;
  yearFrom: number | null;
  yearTo: number | null;
  readAt: string;
}

const ENTITIES: Record<string, string> = { amp: "&", nbsp: " ", quot: '"', lt: "<", gt: ">", ndash: "–", mdash: "—", deg: "°" };
export function htmlText(html: string): string {
  return html
    .replace(/<(?:script|style)[\s\S]*?<\/(?:script|style)>/gi, "")
    .replace(/<(?:br|\/p|\/li|\/div|\/h\d|\/tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match)
    .replace(/[ \t ]+/g, " ")
    .replace(/ ?\n\s*/g, "\n")
    .trim();
}

/** Las notas de una página de la lista, en su orden. */
export function parseRecallList(html: string): Array<{ path: string; title: string }> {
  const seen = new Map<string, string>();
  for (const match of html.matchAll(/<a href="(\/ministerio-economia-finanzas\/comunicacion\/[^"]+)"[^>]*rel="bookmark"[^>]*>([\s\S]*?)<\/a>/g))
    seen.set(match[1]!, htmlText(match[2]!));
  return [...seen].map(([path, title]) => ({ path, title }));
}

const OTHER_PRODUCT = /\b(?:moto|motos|motocicletas?|scooter|ciclomotor|camion|camiones|omnibus|tractor|autoelevador|excavadora|bicicletas?|monopatin|casco|neumaticos?|baterias? hp|ventiladores?)\b/;
const CAR_PRODUCT = /\b(?:automovil(?:es)?|autos?|vehiculos?|camionetas?|pick ?up|utilitarios?|furgon)\b/;

/** Las motos, los camiones y los demás productos comparten la lista. */
export function isCarRecall(notice: Pick<RecallNotice, "title" | "product">): boolean {
  if (OTHER_PRODUCT.test(fold(notice.title))) return false;
  return CAR_PRODUCT.test(fold(`${notice.title} ${notice.product}`));
}

const section = (text: string, from: RegExp, to: RegExp): string | null => {
  const start = from.exec(text);
  if (!start) return null;
  const rest = text.slice(start.index + start[0].length);
  const end = rest.search(to);
  const value = (end === -1 ? rest : rest.slice(0, end)).replace(/\s+/g, " ").trim();
  return value || null;
};

/** Corta en la última oración que entra, para no dejar media frase del comunicado. */
function shorten(text: string | null, max: number): string | null {
  if (!text || text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = cut.lastIndexOf(". ");
  return stop > max * 0.4 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

const NUMBERS: Record<string, number> = { una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5 };

/**
 * Los años de las unidades afectadas, sólo del «Producto:». Un nombre de modelo puede parecer un año
 * (Peugeot 2008): lo que viene después de «modelo» y antes de «fabricado» o «siendo» no cuenta.
 */
export function recallYears(product: string, currentYear: number): { yearFrom: number | null; yearTo: number | null } {
  const tail = /(?:fabricad|siendo|afectad|comercializad|unidad|\baños?\b|\bMY\b)/i.exec(product);
  if (!tail) return { yearFrom: null, yearTo: null };
  const years = [...product.slice(tail.index).matchAll(/(?<![\d.])(19[89]\d|20[0-4]\d)(?![\d.]*\d)/g)]
    .map(match => Number(match[1]))
    .filter(year => year <= currentYear + 1);
  return years.length ? { yearFrom: Math.min(...years), yearTo: Math.max(...years) } : { yearFrom: null, yearTo: null };
}

export function parseRecallNotice(html: string, link: { path: string; title: string }, now: Date): RecallNotice | null {
  const start = html.indexOf("<article");
  const end = html.indexOf("</article>", start);
  const text = htmlText(start === -1 ? html : html.slice(start, end === -1 ? undefined : end));
  const product = section(text, /Producto\s*:/i, /N[uú]meros? de (?:chasis|VIN)|\bDefecto\s*:|\bRiesgo\s*:/i);
  if (!product) return null;
  const date = /\b(\d{2})\/(\d{2})\/(\d{4})\b/.exec(text);
  const unitsMatch = /(\d{1,3}(?:\.\d{3})+|\d+|una|dos|tres|cuatro|cinco)\s+(?:unidad|veh[ií]culo)/i.exec(product);
  const units = unitsMatch ? (NUMBERS[unitsMatch[1]!.toLowerCase()] ?? Number(unitsMatch[1]!.replace(/\./g, ""))) : null;
  const failure = /COMUNICADO A LOS CONSUMIDORES (?:POR|DE) ([^\n]{4,160})/i.exec(text)?.[1]?.trim().replace(/\.$/, "") ?? null;
  return {
    path: link.path,
    title: link.title,
    publishedAt: date ? `${date[3]}-${date[2]}-${date[1]}` : null,
    product: product.slice(0, 900),
    failure: failure && failure === failure.toUpperCase() ? failure.toLowerCase() : failure ? failure.charAt(0).toLowerCase() + failure.slice(1) : null,
    defect: shorten(section(text, /Defecto\s*:/i, /\n\s*(?:Riesgo|Soluci[oó]n)\s*:|\bRiesgo\s*:/i), 320),
    units,
    ...recallYears(product, now.getUTCFullYear()),
    readAt: now.toISOString(),
  };
}

export interface CareModel {
  marketSlug: string;
  brand: string;
  model: string;
}

const words = (text: string): string => ` ${fold(text).replace(/[^a-z0-9]+/g, " ").trim()} `;
const BRAND_ALIASES: Record<string, string[]> = { volkswagen: ["vw"], "mercedes benz": ["mercedes"], chevrolet: ["gm"] };

/** Los modelos del directorio que una nota nombra. El nombre más largo gana: «Corolla Cross» no es también «Corolla». */
export function recallModels(notice: Pick<RecallNotice, "title" | "product">, models: readonly CareModel[]): string[] {
  let text = words(`${notice.title} | ${notice.product}`);
  const found: string[] = [];
  const candidates = models
    .filter(item => {
      const brand = words(item.brand).trim();
      return [brand, ...(BRAND_ALIASES[brand] ?? [])].some(name => text.includes(` ${name} `));
    })
    .map(item => ({ ...item, name: words(item.model.replace(/^Clase\s+/i, "")) }))
    .filter(item => item.name.trim().length > 0 && item.name !== words(item.brand))
    .sort((a, b) => b.name.length - a.name.length);
  for (const item of candidates) {
    if (!text.includes(item.name)) continue;
    found.push(item.marketSlug);
    while (text.includes(item.name)) text = text.replace(item.name, " | ");
  }
  return found;
}
