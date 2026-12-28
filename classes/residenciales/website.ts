// El sitio web propio de un residencial, leído una vez por mes: qué fotos tiene, qué servicios nombra
// (cada uno con la frase textual que lo dice) y sus redes. No se interpreta nada con un modelo: una
// palabra clave que no está escrita no se publica, y una negada («no contamos con médico») tampoco.
//
// Las fotos se ENLAZAN con atribución, nunca se copian, y sólo se publican las revisadas (reviewed.json); robots.txt se respeta con la UA identificada.
import * as cheerio from "cheerio";
import axios from "axios";
import { imageSha, imageSize } from "../bankoslogos/image";
import { robotsAllows } from "../bankosbrands/site";
import { publicOnly } from "../publicNet";
import reviewed from "./reviewed.json";
import { SITE_SERVICES } from "./services";
import { fold } from "./text";
import type { SiteService, SiteSurvey } from "./types";

export const RESIDENCIALES_UA = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/residenciales-para-adultos-mayores-uruguay)";
const SITE = "https://cambio-uruguay.com/";
const MAX_PAGES = 5;
/** Lo que se guarda para revisar: muchas son de banco de imágenes o retratos, y ésas no se publican. */
const MAX_PHOTOS = 24;
const MAX_PHOTO_TRIES = 48;
const MAX_PHOTO_BYTES = 2_500_000;
const PAGE_PAUSE_MS = 800;

const NEGATED = /\b(no|sin|ni|excepto|salvo)\b[^.]{0,25}$|\b(preven\w+|evitar|necesidades|requieren?|necesitan?)\b[^.]{0,60}$/;
/** Una pregunta frecuente no dice que sí: «¿Aceptan personas con Alzheimer?» se contesta «evaluamos cada caso». */
const QUESTION = /[¿?]/;
/** Lo que dice entre comillas un familiar, y el nombre de quien da el servicio: «Fisioterapia con Ana Pérez». */
const SOMEONE = /^["“«']|[“«]\p{Lu}|\bcon \p{Lu}\p{Ll}{2,} \p{Lu}\p{Ll}{2,}|\b(cocinera|licenciad[ao] en \p{L}+|profesora?) \p{Lu}\p{Ll}{2,}/u;
/** Lo que la ley pide a todos, la opinión de un familiar y el nombre de quien trabaja ahí no son la oferta de la casa. */
const NOT_AN_OFFER =
  /\b(ley|decreto|normativa|exige|obligatorio|recomiendo|gracias|mi (mama|madre|papa|padre|abuel[ao]|ti[ao])|lic|dra?|doctora?s?|psic|copyright|derechos reservados)\b/;
/** Frases que nombran un servicio sin ofrecerlo, leídas una por una el 26/12/2026: ninguna regla las distingue. */
const NOT_SERVICES: readonly string[] = reviewed.notServices;
const CONTACT = /@|https?:|www\.|\d[\d\s.-]{6,}\d/;
const QUOTE_MAX = 180;

const clean = (text: string): string => text.replace(/[\s\u00a0\u200b]+/g, " ").trim();

/** Los textos de la página en orden, uno por bloque: así un ítem de lista no se pega con el siguiente. */
function linesOf($: cheerio.CheerioAPI): string[] {
  const lines: string[] = [];
  $("script,style,noscript,svg,form,iframe,nav,template").remove();
  $("br").replaceWith("\n");
  $("p,li,h1,h2,h3,h4,h5,h6,td,dd,dt,figcaption,blockquote,div,span,section").each((_, el) => {
    const node = $(el);
    if (node.children("p,li,ul,ol,h1,h2,h3,h4,h5,h6,div,section,table,article").length) return;
    if (node.is("span") && node.parents("p,li,h1,h2,h3,h4,h5,h6,td").length) return;
    for (const line of node.text().split("\n")) if (clean(line)) lines.push(clean(line));
  });
  return lines;
}

/** En UTF-8 si lo es, aunque traiga algún byte suelto de otra codificación; si no, en Windows-1252. */
export function decodePage(bytes: Buffer): string {
  const text = new TextDecoder("utf-8").decode(bytes);
  const broken = text.split("\ufffd").length - 1;
  const written = (text.match(/[^\x00-\x7f\ufffd]/g) ?? []).length;
  return broken > written ? new TextDecoder("windows-1252").decode(bytes) : text;
}

/** Una frase por renglón: las viñetas escritas como signos (✔, •, ⊛) también separan, y dos textos que la página pega («especializadosLavandería»). */
const sentencesOf = (block: string): string[] =>
  block
    .split(/(?<=[.!?…])\s+(?=[¡¿A-ZÁÉÍÓÚÑ])|(?<=\p{Ll}{2}[.!?…]?)(?=\p{Lu}\p{Ll}{2})|\\n|[^\p{L}\p{M}\p{N}\p{P}\s+²°]+|\s[•*]\s/u)
    .map(part => clean(part.replace(/^[\s•*·–-]+/, "")))
    .filter(Boolean);

function capQuote(sentence: string, at: number): string {
  if (sentence.length <= QUOTE_MAX) return sentence;
  const from = Math.max(0, Math.min(at - 60, sentence.length - QUOTE_MAX));
  const start = from ? sentence.indexOf(" ", from) + 1 : 0;
  const piece = sentence.slice(start, start + QUOTE_MAX);
  const end = start + QUOTE_MAX < sentence.length ? piece.lastIndexOf(" ") : piece.length;
  return `${start ? "… " : ""}${piece.slice(0, end).replace(/[,;:]$/, "")}${start + end < sentence.length ? " …" : ""}`;
}

/** Los servicios que nombra un texto, cada uno con la primera frase que lo dice. */
export function servicesIn(blocks: readonly string[]): SiteService[] {
  const sentences = blocks
    .flatMap(sentencesOf)
    .filter(sentence => !CONTACT.test(sentence) && !QUESTION.test(sentence) && !SOMEONE.test(sentence) && !NOT_SERVICES.some(text => sentence.includes(text)));
  return SITE_SERVICES.flatMap(([key, pattern]) => {
    for (const sentence of sentences) {
      // Quitar tildes puede cambiar los largos; `fold` deja además un solo espacio donde había signos.
      const text = fold(sentence);
      const found = pattern.exec(text);
      if (!found || NOT_AN_OFFER.test(text) || NEGATED.test(text.slice(0, found.index))) continue;
      return [{ key, quote: capQuote(sentence, Math.round((found.index / text.length) * sentence.length)) }];
    }
    return [];
  });
}

/** Fotos de banco de imágenes: muestran a modelos, no a la casa. */
const STOCK =
  /shutter-?stock|i-?stock|depositphotos|freepik|pexels|unsplash|adobe-?stock|dreamstime|123rf|getty|envato|pixabay|vecteezy|gemini|chatgpt|dall-?e|midjourney/i;
const NOT_A_PHOTO =
  /logo|icon|favicon|sprite|avatar|placeholder|loading|spinner|banner-?cookie|whatsapp|facebook|instagram|bandera|flag|msp|mides|captcha|gravatar|pixel|emoji|\.svg|\.gif/i;

/** Wix sirve la foto borrosa hasta que corre su JavaScript: se pide la misma, entera y a un ancho razonable. */
function fullSize(url: string): string {
  const wix = /^https:\/\/static\.wixstatic\.com\/media\/([^/?]+)/.exec(url);
  return wix ? `https://static.wixstatic.com/media/${wix[1]}/v1/fit/w_1200,h_900,q_80/foto.jpg` : url;
}

function photoUrls($: cheerio.CheerioAPI, pageUrl: string): string[] {
  const raw: string[] = [];
  $("img").each((_, el) => {
    const node = $(el);
    if (NOT_A_PHOTO.test(`${node.attr("alt") ?? ""} ${node.attr("class") ?? ""} ${node.attr("id") ?? ""}`)) return;
    if (node.closest("header,nav").length) return;
    const largest = (set: string | undefined): string | undefined =>
      (set ?? "")
        .split(/,\s+/)
        .map(part => part.trim().split(/\s+/))
        .sort((a, b) => parseInt(b[1] ?? "0") - parseInt(a[1] ?? "0"))[0]?.[0];
    raw.push(largest(node.attr("data-srcset") || node.attr("srcset")) || node.attr("data-src") || node.attr("data-lazy-src") || node.attr("src") || "");
  });
  $("[style*='url(']").each((_, el) => {
    raw.push(/url\(\s*["']?([^"')]+)/.exec($(el).attr("style") ?? "")?.[1] ?? "");
  });
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    if (/\.(jpe?g|webp)$/i.test(href)) raw.push(href);
  });
  raw.push($('meta[property="og:image"]').attr("content") ?? "");
  const urls = new Set<string>();
  for (const value of raw) {
    if (!value || value.startsWith("data:")) continue;
    try {
      const url = new URL(value, pageUrl);
      if (!/^https?:$/.test(url.protocol)) continue;
      url.protocol = "https:";
      if (!NOT_A_PHOTO.test(decodeURI(url.pathname)) && !STOCK.test(url.toString())) urls.add(fullSize(url.toString()));
    } catch {
      /* una dirección rota no es una foto */
    }
  }
  return [...urls];
}

const SOCIAL = {
  instagram: /^https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[?#].*)?$/i,
  facebook:
    /^https?:\/\/(?:www\.|es-es\.|m\.|web\.)?facebook\.com\/((?:profile\.php\?id=\d+)|(?:p\/[^/?#]+)|(?:pages\/[^?#]+)|[A-Za-z0-9.-]{3,60})\/?(?:[?#&].*)?$/i,
};
const NOT_A_PROFILE = /^(p|reel|reels|explore|stories|accounts|tv|sharer|share|share\.php|sharer\.php|tr|plugins|dialog|wix|login|groups|events|watch)$/i;
/** La dirección limpia del perfil que nombra un enlace, o null si no es un perfil. */
export function socialProfile(kind: keyof typeof SOCIAL, href: string | null | undefined): string | null {
  const name = SOCIAL[kind].exec((href ?? "").trim())?.[1]?.replace(/\/$/, "");
  return name && !NOT_A_PROFILE.test(name) ? `https://www.${kind}.com/${name}` : null;
}

/** El número uruguayo de un enlace a WhatsApp, como `+598…`; null si no es uno. */
export function whatsappNumber(href: string): string | null {
  const digits = /(?:wa\.me\/|whatsapp\.com\/send\/?\?(?:.*&)?phone=)([+\d\s-]{8,24})/i.exec(href.replace(/%2B/gi, "+").replace(/%20/g, " "))?.[1].replace(/\D/g, "");
  const full = digits?.replace(/^0(?=9\d{7}$)/, "598").replace(/^5980(?=9)/, "598");
  return full && /^598(?:9[1-9]\d{6}|[24]\d{7})$/.test(full) ? `+${full}` : null;
}

export interface PageRead {
  /** Los textos en el orden de la página, repetidos incluidos: en una lista de precios dos valen lo mismo. */
  lines: string[];
  /** Los mismos, sin repetir. */
  blocks: string[];
  photos: string[];
  links: string[];
  instagram: string | null;
  facebook: string | null;
  /** Los números a los que enlaza por WhatsApp. */
  whatsapp: string[];
}
const USEFUL = /nosotros|quienes|servicio|instalac|galeria|fotos|residencia|hogar|contacto|cuidado|atencion/;

/** Un enlace a un archivo no es una página. */
const FILE = /\.\w{2,4}$/;

export function readPage(
  html: string,
  pageUrl: string,
  useful: RegExp = USEFUL,
  file: RegExp = FILE,
  linesIn: (page: cheerio.CheerioAPI) => string[] = linesOf
): PageRead {
  const $ = cheerio.load(html);
  const hrefs = $("a[href]")
    .toArray()
    .map(el => $(el).attr("href") ?? "");
  // Un sitio que enlaza dos cuentas distintas no dice cuál es la suya.
  const only = (kind: keyof typeof SOCIAL): string | null => {
    const found = new Set(hrefs.map(href => socialProfile(kind, href)).filter((url): url is string => !!url));
    return found.size === 1 ? [...found][0] : null;
  };
  const origin = new URL(pageUrl).origin;
  const links = new Set<string>();
  for (const href of hrefs) {
    try {
      const url = new URL(href, pageUrl);
      url.hash = "";
      if (url.origin === origin && url.toString() !== pageUrl && !file.test(url.pathname) && useful.test(fold(decodeURI(url.pathname))))
        links.add(url.toString());
    } catch {
      /* mailto roto, javascript:… */
    }
  }
  const photos = photoUrls($, pageUrl);
  const social = { instagram: only("instagram"), facebook: only("facebook") };
  const whatsapp = [...new Set(hrefs.flatMap(href => whatsappNumber(href) ?? []))];
  const lines = linesIn($);
  return { photos, whatsapp, links: [...links], ...social, lines, blocks: [...new Set(lines)] };
}

export interface SiteFetch {
  /** null si no contestó. */
  page: (url: string) => Promise<{ status: number; body: string; finalUrl: string } | null>;
  /** null si esa foto no se puede mostrar; un error si el servidor no contestó. */
  image: (url: string) => Promise<Buffer | null>;
}
const headersOf = (userAgent: string) => ({ "User-Agent": userAgent, "Accept-Language": "es-UY,es;q=0.9" });
const headers = headersOf(RESIDENCIALES_UA);
/** El `timeout` de axios no corta a un servidor que manda de a un byte: el límite de verdad es éste. */
const PAGE_LIMIT_MS = 25_000;
/** Las páginas de un sitio ajeno, con la UA que dice qué directorio pregunta. */
export const pageFetcher =
  (userAgent: string): SiteFetch["page"] =>
  async url => {
    try {
      const answer = await axios.get<ArrayBuffer>(url, {
        ...publicOnly,
        headers: headersOf(userAgent),
        timeout: 15_000,
        signal: AbortSignal.timeout(PAGE_LIMIT_MS),
        maxContentLength: 4_000_000,
        responseType: "arraybuffer",
        validateStatus: () => true,
      });
      return { status: answer.status, body: decodePage(Buffer.from(answer.data)), finalUrl: answer.request?.res?.responseUrl || url };
    } catch {
      return null;
    }
  };
export const siteFetch: SiteFetch = {
  page: pageFetcher(RESIDENCIALES_UA),
  /** Con nuestra página como referente: una foto que el servidor niega a otros sitios se vería rota. */
  async image(url) {
    try {
      const answer = await axios.get<ArrayBuffer>(url, {
        headers: { ...headers, Referer: SITE },
        timeout: 12_000,
        maxContentLength: MAX_PHOTO_BYTES,
        responseType: "arraybuffer",
      });
      return /same-(origin|site)/.test(String(answer.headers["cross-origin-resource-policy"] ?? "")) ? null : Buffer.from(answer.data);
    } catch (error) {
      const { response, message } = error as { response?: { status: number }; message?: string };
      // Un 404 o una foto más pesada que el tope son una respuesta; una descarga cortada, que llega con estado 200, no.
      const refused = !!response && response.status >= 400 && response.status !== 429 && response.status < 500;
      if (refused || /maxContentLength/.test(message ?? "")) return null;
      throw error;
    }
  },
};

/** Un PNG o un WebP con transparencia es un dibujo: ícono, logo o recorte. */
function isDrawing(bytes: Buffer): boolean {
  if (bytes.readUInt32BE(0) === 0x89504e47) return bytes[25] !== 2;
  if (bytes.toString("latin1", 8, 12) !== "WEBP") return false;
  const chunk = bytes.toString("latin1", 12, 16);
  return chunk === "VP8L" || (chunk === "VP8X" && (bytes[20] & 0x10) !== 0);
}

/** Una foto y no un logo, un botón ni una franja. */
export function looksLikePhoto(bytes: Buffer): boolean {
  const size = imageSize(bytes);
  if (!size || size.width < 480 || size.height < 300 || bytes.length < 15_000 || isDrawing(bytes)) return false;
  const ratio = size.width / size.height;
  return ratio >= 0.45 && ratio <= 2.7;
}

/** El sitio de una red o de una mutualista: sus servicios y sus redes sociales no son los de esta casa. */
export const isTheirs = (website: string): boolean => reviewed.notTheirs.includes(new URL(website).hostname.replace(/^www\./, ""));

const pause = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export interface SiteCrawl {
  pages: (PageRead & { url: string })[];
  /** Alguna página no contestó: lo que falta puede estar ahí. */
  partial: boolean;
}
/** La portada y las páginas que enlaza y sirven, con robots.txt respetado; null si no se pudo leer. */
export async function crawlSite(
  website: string,
  fetchPage: SiteFetch["page"],
  { maxPages = MAX_PAGES, useful = USEFUL, file = FILE, linesIn = linesOf, wait = PAGE_PAUSE_MS, order = (_url: string): number => 0, moved = false } = {}
): Promise<SiteCrawl | null> {
  const start = new URL(website);
  const robots = await fetchPage(`${start.origin}/robots.txt`);
  if (!robots || robots.status >= 500) return null;
  const rules = robots.status === 200 && !/<html/i.test(robots.body) ? robots.body : "";
  const allowed = (url: string): boolean => robotsAllows(rules, new URL(url).pathname);

  const pages: SiteCrawl["pages"] = [];
  const queue = [start.toString()];
  const asked = new Set<string>();
  const host = start.hostname.replace(/^www\./, "");
  let partial = false;
  while (queue.length && asked.size < maxPages) {
    const url = queue.shift()!;
    if (asked.has(url) || !allowed(url)) continue;
    if (asked.size) await pause(wait);
    asked.add(url);
    const answer = await fetchPage(url);
    const readable = answer && answer.status === 200 && /<(html|body|div)/i.test(answer.body);
    if (!pages.length && !readable) return null;
    if (!readable) {
      // Sólo un 404 dice que esa página no está: un 403 suele ser el cortafuegos después de varios pedidos.
      partial ||= !answer || ![200, 404, 410].includes(answer.status);
      continue;
    }
    // El dominio vencido que hoy es de otro negocio redirige afuera: no es el sitio que se buscaba.
    const landed = new URL(answer.finalUrl).hostname.replace(/^www\./, "");
    if (landed !== host) {
      // Salvo el mismo nombre en otra terminación (`clinica.uy` que hoy es `clinica.com.uy`): se empieza de nuevo ahí, con su robots.txt.
      // Una sola vez: dos dominios que se redirigen entre sí no terminan nunca.
      const [name] = host.split(".");
      if (!moved && !pages.length && name.length >= 5 && landed.split(".")[0] === name)
        return crawlSite(answer.finalUrl, fetchPage, { maxPages, useful, file, linesIn, wait, order, moved: true });
      if (!pages.length) return null;
      continue;
    }
    const page = readPage(answer.body, answer.finalUrl, useful, file, linesIn);
    pages.push({ ...page, url: answer.finalUrl });
    if (pages.length === 1) queue.push(...[...page.links].sort((a, b) => order(a) - order(b)));
  }
  return pages.length ? { pages, partial } : null;
}

/** El sitio entero de un residencial, o null si no se pudo leer (se conserva la lectura anterior). */
export async function surveySite(website: string, day: string, fetcher: SiteFetch = siteFetch, wait = PAGE_PAUSE_MS): Promise<SiteSurvey | null> {
  const crawl = await crawlSite(website, fetcher.page, { wait });
  if (!crawl) return null;
  const { pages } = crawl;
  let { partial } = crawl;

  const photos: string[] = [];
  const shas = new Set<string>();
  // Las portadas y las galerías repiten la misma imagen en varios tamaños: gana la primera.
  const candidates = [...new Set(pages.flatMap(page => page.photos))].slice(0, MAX_PHOTO_TRIES);
  for (const url of candidates) {
    if (photos.length >= MAX_PHOTOS) break;
    const bytes = await fetcher.image(url).catch(() => {
      partial = true;
      return null;
    });
    if (!bytes || !looksLikePhoto(bytes) || shas.has(imageSha(bytes))) continue;
    shas.add(imageSha(bytes));
    photos.push(url);
  }
  const theirs = isTheirs(website);
  return {
    url: website,
    readAt: day,
    photos,
    services: theirs ? [] : servicesIn(pages.flatMap(page => page.blocks)),
    instagram: theirs ? null : (pages.map(page => page.instagram).find(Boolean) ?? null),
    facebook: theirs ? null : (pages.map(page => page.facebook).find(Boolean) ?? null),
    ...(partial && { partial }),
  };
}
