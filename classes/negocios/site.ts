// El sitio web PROPIO de un negocio: qué dirección es suya, qué páginas se leen y con qué texto.
import type { CheerioAPI } from "cheerio";
import { publicUrl } from "../incubadoras/http";
import { fold } from "../residenciales/text";
import { crawlSite, pageFetcher, socialProfile, type SiteFetch } from "../residenciales/website";
import type { BusinessPlace } from "./types";

export const NEGOCIOS_UA = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/negocios-uruguay)";
const MAX_PAGES = 8;
/** Lo que se guarda y se le manda a Claude de cada sitio. */
const MAX_TEXT = 32_000;
const MAX_PAGE_TEXT = 6_000;
const USEFUL = /precio|tarifa|arancel|promo|oferta|plan|cuota|servicio|tratamiento|especialidad|ortodon|implante|blanque|protesis|limpieza|urgenc|actividad|consulta|nosotros|horario/;
/** Las que suelen tener los precios, antes que las otras. */
const PRICES_FIRST = /precio|tarifa|arancel|promo|oferta|plan|cuota/;

/** Muchos sitios chicos son archivos sueltos: `precios.html`. */
const FILE = /\.(?!html?$|php$|aspx?$)\w{2,4}$/i;

const BLOCKS = "p,li,ul,ol,h1,h2,h3,h4,h5,h6,td,th,tr,table,dd,dt,dl,figcaption,blockquote,div,section,article,aside,header,footer,main,address,button,label,summary,hr";
/**
 * Todo el texto de la página en orden, un renglón por bloque: también los títulos de una tabla y lo suelto al
 * lado de un bloque, que es donde muchas tarjetas ponen el nombre o el monto. Sin el precio tachado.
 */
export function readableLines($: CheerioAPI): string[] {
  $("script,style,noscript,svg,form,iframe,nav,template,del,s,strike").remove();
  $("br").replaceWith("\n");
  $(BLOCKS).before("\n").after("\n");
  // Dos etiquetas pegadas son dos palabras, salvo un título animado que viene letra por letra.
  $("span,a,b,strong,em,i,small,ins,bdi,u").each((_, el) => {
    if ($(el).text().trim().length > 1) $(el).before("\u0001").after("\u0001");
  });
  const text = $("body").text().replace(/(?<=[\p{L}\p{N}])\u0001+(?=[\p{L}\p{N}$])/gu, " ").replace(/\u0001/g, "");
  return text.split("\n").map(line => line.replace(/[\s\u00a0\u200b]+/g, " ").trim()).filter(Boolean);
}

const PRICE_LINE = /\$|\busd\b|d[oó]lares|\bpesos\b|gratis|sin costo/i;
/** De una página larga: el comienzo y lo que rodea a cada precio, que suele estar al final. */
export function pageText(lines: readonly string[]): string {
  const whole = lines.join("\n");
  if (whole.length <= MAX_PAGE_TEXT) return whole;
  const near = new Set(lines.flatMap((line, index) => (PRICE_LINE.test(line) ? [-3, -2, -1, 0, 1, 2].map(step => index + step) : [])));
  const kept = new Set<number>();
  let room = MAX_PAGE_TEXT;
  const keep = (index: number, until: number): void => {
    if (kept.has(index) || index < 0 || index >= lines.length || room - lines[index].length < until) return;
    kept.add(index);
    room -= lines[index].length + 1;
  };
  lines.forEach((_, index) => keep(index, near.size ? MAX_PAGE_TEXT / 2 : 0));
  [...near].sort((a, b) => a - b).forEach(index => keep(index, 0));
  return [...kept].sort((a, b) => a - b).map(index => lines[index]).join("\n");
}

/** Redes, guías, mensajería y armadores de enlaces: hablan del negocio pero no son su sitio. */
const NOT_OWN =
  /(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|tiktok\.com|x\.com|twitter\.com|youtube\.com|linkedin\.com|wa\.me|wa\.link|whatsapp\.com|walink\.co|linktr\.ee|beacons\.ai|bio\.site|taplink\.cc|google\.com|goo\.gl|g\.page|business\.site|booksy\.com|fresha\.com|agendapro\.com|doctoralia\.[a-z.]+|1122\.com\.uy|guiadeo\.com|guiacomercial\.uy|mercadolibre\.com\.uy|mercadoshops\.com\.uy|pedidosya\.com\.uy|gub\.uy|edu\.uy)$/;

/** El sitio propio sin marcas de campaña; null si es de una red, de una guía o no está en internet. */
export function ownWebsite(website: string | null): string | null {
  if (!website || !publicUrl(website)) return null;
  try {
    const url = new URL(website);
    if (NOT_OWN.test(url.hostname.toLowerCase())) return null;
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(name)) url.searchParams.delete(name);
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

/** Dos locales de una cadena enlazan el mismo sitio: se lee una vez. */
export const siteKey = (website: string): string => website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "").toLowerCase();

export const socialOf = (website: string | null): Pick<NonNullable<BusinessPlace["site"]>, "instagram" | "facebook"> => ({
  instagram: socialProfile("instagram", website),
  facebook: socialProfile("facebook", website),
});

/**
 * Sin el encabezado y el pie que comparte con la portada. Sólo los de las puntas: un renglón suelto igual a uno
 * del pie puede ser el nombre de un servicio en la tabla de precios.
 */
function ownLines(lines: readonly string[], home: readonly string[]): string[] {
  const shared = (at: (list: readonly string[], step: number) => string | undefined): number => {
    let count = 0;
    while (count < lines.length && at(lines, count) === at(home, count)) count++;
    return count;
  };
  const top = shared((list, step) => list[step]);
  return lines.slice(top, Math.max(top, lines.length - shared((list, step) => list[list.length - 1 - step])));
}

/** null si no se pudo leer. */
export async function readSite(website: string, day: string, fetchPage: SiteFetch["page"] = pageFetcher(NEGOCIOS_UA), wait?: number): Promise<BusinessPlace["site"]> {
  const crawl = await crawlSite(website, fetchPage, {
    maxPages: MAX_PAGES,
    useful: USEFUL,
    file: FILE,
    linesIn: readableLines,
    order: url => (PRICES_FIRST.test(fold(decodeURI(new URL(url).pathname))) ? 0 : 1),
    wait,
  });
  if (!crawl) return null;
  const [home] = crawl.pages;
  let room = MAX_TEXT;
  const pages = crawl.pages.flatMap((page, index) => {
    const text = pageText(index ? ownLines(page.lines, home.lines) : page.lines).slice(0, room);
    room -= text.length;
    return text ? [{ url: page.url, text }] : [];
  });
  const found = (kind: "instagram" | "facebook"): string | null => crawl.pages.map(page => page[kind]).find(Boolean) ?? null;
  // El que enlaza dos números distintos no dice cuál es el de esta sucursal.
  const whatsapp = new Set(crawl.pages.flatMap(page => page.whatsapp));
  return { readAt: day, pages, instagram: found("instagram"), facebook: found("facebook"), whatsapp: whatsapp.size === 1 ? [...whatsapp][0] : null };
}
