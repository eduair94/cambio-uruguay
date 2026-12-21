// Lectura de la portada del sitio OFICIAL de un comercio (una sola página por marca): fotos
// (og:image, twitter:image, JSON-LD image), su propia descripción y, si el JSON-LD la trae, la
// dirección. Nunca el teléfono.
//
// Reglas:
// - robots.txt se respeta con nuestra UA identificada; un robots que no contesta 2xx/4xx (5xx, red)
//   se lee como "no": no sabemos qué dice.
// - Las imágenes se ENLAZAN con atribución ("Foto: <sourceName>"), nunca se re-alojan; sólo URLs
//   absolutas https del mismo sitio o de su CDN declarada en sus propias etiquetas.
// - Si ni el dominio ni el título de la página nombran a la marca, el sitio se descarta entero
//   (website e imágenes): con eso un comercio homónimo de otro país no presta sus fotos.
// - Los LOGOS (JSON-LD `logo`, apple-touch-icon, íconos declarados de 96 px o más, el logo del
//   encabezado y, al final, un SVG) se devuelven aparte: los copia `currency-bankos-logos` (classes/bankoslogos/), no se enlazan.
import axios from "axios";
import * as cheerio from "cheerio";
import { cleanProse, capText, hostOf, mentionsBrand } from "./text";
import type { BrandImage } from "./types";

export const BOT_UA =
  "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay; business descriptions; contact via site)";
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3_000_000;
export const MAX_IMAGES = 4;

/** ¿Nuestra UA puede leer `path`? Regla más larga gana; Allow gana un empate. */
export function robotsAllows(robots: string, path: string, agent = "cambiouruguaybot"): boolean {
  const groups: Array<{ agents: string[]; rules: Array<{ allow: boolean; path: string }> }> = [];
  let group = { agents: [] as string[], rules: [] as Array<{ allow: boolean; path: string }> };
  for (const raw of String(robots || "").split(/\r?\n/)) {
    const match = raw.replace(/#.*/, "").match(/^\s*(user-agent|disallow|allow)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const key = match[1]!.toLowerCase();
    if (key === "user-agent") {
      if (group.rules.length) {
        groups.push(group);
        group = { agents: [], rules: [] };
      }
      group.agents.push(match[2]!.toLowerCase());
    } else if (group.agents.length && match[2]) {
      group.rules.push({ allow: key === "allow", path: match[2]! });
    }
  }
  groups.push(group);
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.startsWith(a)));
  const selected = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  let best = -1;
  let allowed = true;
  for (const rule of selected.flatMap((g) => g.rules)) {
    const anchored = rule.path.endsWith("$");
    const body = (anchored ? rule.path.slice(0, -1) : rule.path).replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    if (new RegExp(`^${body}${anchored ? "$" : ""}`).test(path) && (rule.path.length > best || (rule.path.length === best && rule.allow))) {
      best = rule.path.length;
      allowed = rule.allow;
    }
  }
  return allowed;
}

export interface SiteMeta {
  title: string;
  siteName: string;
  images: string[];
  description: string | null;
  address: string | null;
  instagram: string[];
  /** Candidatos a logo, del más confiable al menos: JSON-LD, ícono grande, encabezado, SVG. */
  logos: string[];
  /** El `manifest` declarado: ahí suele estar el ícono de 192 px que la página no nombra. */
  manifest: string | null;
}

/** Los medios de pago y los sellos también dicen «logo» en su clase o en su archivo. */
const NOT_THE_BRAND = /visa|master-?card|\boca\b|amex|american-?express|mercado-?pago|abitab|red-?pagos|paypal|creditel|cabal|diners|payment|pago|whatsapp|facebook|instagram|google|footer|partner|sello|cucarda|agesic|placeholder|loading|spinner/i;
const MAX_HEADER_LOGOS = 2;
const MAX_LOGOS = 6;

/** El logo dibujado en el encabezado: la imagen que enlaza a la portada o la que se llama «logo». */
function headerLogos($: cheerio.CheerioAPI, pageUrl: string): string[] {
  const found: string[] = [];
  const selector =
    'header img, nav img, [role="banner"] img, a[href="/"] img, a[rel="home"] img, img[class*="logo" i], img[id*="logo" i], img[alt*="logo" i], [class*="logo" i] img';
  $(selector).each((_, el) => {
    if (found.length >= MAX_HEADER_LOGOS) return false;
    const node = $(el);
    if (node.closest("footer").length) return;
    const src = node.attr("data-src") || node.attr("data-lazy-src") || node.attr("src") || (node.attr("srcset") || "").trim().split(/[\s,]+/)[0] || "";
    const parent = node.closest("a");
    const isHome = parent.attr("rel") === "home" || (parent.length > 0 && isHomeLink(parent.attr("href") || "", pageUrl));
    const label = `${node.attr("class") || ""} ${node.attr("id") || ""} ${node.attr("alt") || ""} ${src} ${node.parent().attr("class") || ""}`;
    if (NOT_THE_BRAND.test(label) || !(isHome || /logo/i.test(label))) return;
    const url = absoluteHttps(src, pageUrl);
    if (url && !found.includes(url)) found.push(url);
  });
  return found;
}

function isHomeLink(href: string, pageUrl: string): boolean {
  try {
    const target = new URL(href, pageUrl);
    return href !== "" && !href.startsWith("#") && target.origin === new URL(pageUrl).origin && target.pathname === "/";
  } catch {
    return false;
  }
}

/** El ícono más grande de un `manifest` (webmanifest), o null. */
export function manifestIcon(json: string, manifestUrl: string): string | null {
  try {
    const icons = (JSON.parse(json) as { icons?: Array<{ src?: string; sizes?: string }> }).icons;
    const best = (Array.isArray(icons) ? icons : [])
      .map((icon) => ({ url: absoluteHttps(String(icon?.src || ""), manifestUrl), size: declaredSize(icon?.sizes) }))
      .filter((icon) => icon.url && icon.size >= MIN_ICON_SIZE)
      .sort((a, b) => b.size - a.size)[0];
    return best?.url ?? null;
  } catch {
    return null;
  }
}

/** El lado mayor de `sizes="180x180"` (0 si no lo declara o es "any"). */
function declaredSize(sizes: string | undefined): number {
  let best = 0;
  for (const match of String(sizes || "").matchAll(/(\d{1,4})x(\d{1,4})/gi)) {
    best = Math.max(best, Math.min(Number(match[1]), Number(match[2])));
  }
  return best;
}

const SVG_URL = /\.svg(\?|$)/i;
/** Un ícono declarado chico (un favicon de 16 o 32 px) no sirve de logo. */
const MIN_ICON_SIZE = 96;

function absoluteHttps(raw: string, pageUrl: string): string | null {
  if (!raw || raw.startsWith("data:")) return null;
  try {
    const absolute = new URL(raw, pageUrl).toString();
    return absolute.startsWith("https://") ? absolute : null;
  } catch {
    return null;
  }
}

const BUSINESS_HINT = /(organization|business|store|shop|restaurant|establishment|cafe|bakery|bar|pharmacy|hotel|corporation|brand|club|center|centre|gym|salon|spa)/i;
const NOT_BUSINESS = /^(website|webpage|breadcrumblist|product|offer|imageobject|searchaction|sitenavigationelement|listitem|itemlist|faqpage|article|blogposting)$/i;

function typesOf(node: any): string[] {
  const type = node?.["@type"];
  return (Array.isArray(type) ? type : [type]).filter((t): t is string => typeof t === "string");
}

function flattenLd(value: any, out: any[] = []): any[] {
  if (Array.isArray(value)) value.forEach((item) => flattenLd(item, out));
  else if (value && typeof value === "object") {
    out.push(value);
    if (value["@graph"]) flattenLd(value["@graph"], out);
  }
  return out;
}

function imageUrls(value: any): string[] {
  if (!value) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(imageUrls);
  if (typeof value === "object") return imageUrls(value.url ?? value.contentUrl);
  return [];
}

function addressText(value: any): string | null {
  if (!value) return null;
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value)) return addressText(value[0]);
  if (typeof value !== "object") return null;
  const country = String(value.addressCountry?.name ?? value.addressCountry ?? "").trim();
  // Una dirección de otro país no es la de este comercio uruguayo.
  if (country && !/^(uy|ury|uruguay)$/i.test(country)) return null;
  const parts = [value.streetAddress, value.addressLocality, value.addressRegion]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean);
  return parts.length ? [...new Set(parts)].join(", ") : null;
}

/** Lo que dice la portada, sin red: para testear con HTML fijo. */
export function readSiteMeta(html: string, pageUrl: string): SiteMeta {
  const $ = cheerio.load(html);
  const meta = (selector: string): string => ($(selector).first().attr("content") || "").trim();
  const title = ($("title").first().text() || meta('meta[property="og:title"]')).replace(/\s+/g, " ").trim();
  const siteName = meta('meta[property="og:site_name"]');

  const ld: any[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      flattenLd(JSON.parse($(el).text()), ld);
    } catch {
      /* un JSON-LD roto no invalida el resto de la página */
    }
  });
  const businesses = ld.filter((node) => {
    const types = typesOf(node);
    return types.length > 0 && !types.every((t) => NOT_BUSINESS.test(t)) && types.some((t) => BUSINESS_HINT.test(t));
  });

  const rawImages = [
    ...businesses.flatMap((node) => imageUrls(node.image)),
    meta('meta[property="og:image:secure_url"]'),
    meta('meta[property="og:image"]'),
    meta('meta[name="og:image"]'),
    meta('meta[name="twitter:image"]'),
    meta('meta[property="twitter:image"]'),
    ...businesses.flatMap((node) => imageUrls(node.logo)),
  ];
  const images: string[] = [];
  for (const raw of rawImages) {
    if (!raw || raw.startsWith("data:")) continue;
    let absolute: string;
    try {
      absolute = new URL(raw, pageUrl).toString();
    } catch {
      continue;
    }
    if (!absolute.startsWith("https://")) continue;
    if (/facebook\.com\/tr|pixel|spacer|blank\.(gif|png)/i.test(absolute)) continue;
    if (!images.includes(absolute)) images.push(absolute);
  }

  const descriptionRaw =
    businesses.map((node) => (typeof node.description === "string" ? node.description : "")).find(Boolean) ||
    meta('meta[property="og:description"]') ||
    meta('meta[name="description"]');
  const description = capText(cleanProse(cheerio.load(`<p>${descriptionRaw}</p>`)("p").text()), 300) || null;

  const address = businesses.map((node) => addressText(node.address)).find(Boolean) ?? null;

  const instagram = new Set<string>();
  $('a[href*="instagram.com/"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const match = /instagram\.com\/([A-Za-z0-9._]{2,30})\/?(?:[?#].*)?$/i.exec(href);
    if (match && !["p", "reel", "reels", "explore", "stories", "accounts", "tv"].includes(match[1]!.toLowerCase())) {
      instagram.add(match[1]!.toLowerCase());
    }
  });
  for (const node of businesses) {
    for (const same of Array.isArray(node.sameAs) ? node.sameAs : [node.sameAs]) {
      const match = typeof same === "string" ? /instagram\.com\/([A-Za-z0-9._]{2,30})\/?$/i.exec(same) : null;
      if (match) instagram.add(match[1]!.toLowerCase());
    }
  }

  const icons: Array<{ url: string; size: number; touch: boolean }> = [];
  const vectors: string[] = [];
  $("link[rel][href]").each((_, el) => {
    const rel = ($(el).attr("rel") || "").toLowerCase().split(/\s+/);
    const touch = rel.some((r) => r.startsWith("apple-touch-icon"));
    if (!touch && !rel.includes("icon")) return;
    const url = absoluteHttps($(el).attr("href") || "", pageUrl);
    if (!url) return;
    if (SVG_URL.test(url)) {
      if (rel.includes("icon")) vectors.push(url);
      return;
    }
    const size = declaredSize($(el).attr("sizes"));
    // Un apple-touch-icon sin tamaño mide 180 px por convención; un ícono sin tamaño, no se sabe.
    if (touch || size >= MIN_ICON_SIZE) icons.push({ url, size: size || (touch ? 180 : 0), touch });
  });
  icons.sort((a, b) => b.size - a.size || Number(b.touch) - Number(a.touch));
  const declared = businesses.flatMap((node) => imageUrls(node.logo));
  const logos: string[] = [];
  for (const raw of [
    ...declared.filter((url) => !SVG_URL.test(url)),
    ...icons.map((icon) => icon.url),
    ...declared.filter((url) => SVG_URL.test(url)),
    ...headerLogos($, pageUrl),
    ...vectors,
  ]) {
    const url = absoluteHttps(raw, pageUrl);
    if (url && !logos.includes(url)) logos.push(url);
  }

  return {
    title,
    siteName,
    images,
    description,
    address: address ? capText(address, 200) : null,
    instagram: [...instagram],
    logos: logos.slice(0, MAX_LOGOS),
    manifest: absoluteHttps($('link[rel="manifest"]').first().attr("href") || "", pageUrl),
  };
}

/** ¿La página es de la marca? El dominio ya se miró antes; acá, el título o el og:site_name. */
export function pageMatchesBrand(meta: Pick<SiteMeta, "title" | "siteName">, name: string): boolean {
  return mentionsBrand(`${meta.title} ${meta.siteName}`, name);
}

export interface SiteRead {
  website: string;
  title: string;
  images: BrandImage[];
  description: string | null;
  address: string | null;
  instagram: string | null;
  /** Candidatos a logo (ver {@link SiteMeta.logos}); sin atribución porque se copian. */
  logos: string[];
}

export type Fetcher = (url: string) => Promise<{ status: number; body: string; finalUrl: string; contentType: string } | null>;

const defaultFetcher: Fetcher = async (url) => {
  try {
    const res = await axios.get<string>(url, {
      timeout: TIMEOUT_MS,
      maxContentLength: MAX_BYTES,
      maxRedirects: 5,
      responseType: "text",
      transformResponse: (data) => data,
      validateStatus: () => true,
      headers: { "User-Agent": BOT_UA, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" },
    });
    const finalUrl = (res.request as any)?.res?.responseUrl || url;
    return { status: res.status, body: typeof res.data === "string" ? res.data : "", finalUrl, contentType: String(res.headers?.["content-type"] || "") };
  } catch {
    return null;
  }
};

/**
 * Lee la portada de `website` si robots.txt lo permite. Devuelve null si no se pudo leer, si la
 * portada redirige a otro dominio, o si ni el dominio (`domainMatches`) ni el título nombran a la marca.
 */
export async function readOfficialSite(website: string, brandName: string, domainMatches: boolean, fetcher: Fetcher = defaultFetcher): Promise<SiteRead | null> {
  let origin: string;
  try {
    origin = new URL(website).origin;
  } catch {
    return null;
  }
  const robots = await fetcher(`${origin}/robots.txt`);
  if (!robots || robots.status >= 500) return null;
  if (robots.status >= 200 && robots.status < 300 && !robotsAllows(robots.body, "/")) return null;

  const page = await fetcher(`${origin}/`);
  if (!page || page.status < 200 || page.status >= 300 || !/html/i.test(page.contentType || "text/html")) return null;
  // Un sitio que redirige su portada a otro dominio (un Instagram, un marketplace) no es el sitio.
  const host = hostOf(origin);
  const finalHost = hostOf(page.finalUrl);
  if (finalHost && finalHost !== host && !finalHost.endsWith(`.${host}`) && !host.endsWith(`.${finalHost}`)) return null;

  const meta = readSiteMeta(page.body, page.finalUrl || `${origin}/`);
  if (!domainMatches && !pageMatchesBrand(meta, brandName)) return null;

  if (!meta.logos.length && meta.manifest) {
    const manifest = await fetcher(meta.manifest);
    const icon = manifest && manifest.status === 200 ? manifestIcon(manifest.body, meta.manifest) : null;
    if (icon) meta.logos.push(icon);
  }

  const sourceName = meta.siteName && meta.siteName.length <= 60 ? meta.siteName : host;
  const sourceUrl = page.finalUrl || `${origin}/`;
  return {
    website: `${new URL(sourceUrl).origin}/`,
    title: meta.title,
    images: meta.images.slice(0, MAX_IMAGES).map((url) => ({ url, sourceUrl, sourceName })),
    description: meta.description,
    address: meta.address,
    // El sitio propio enlazando UN perfil de Instagram es la fuente más fuerte que hay para él.
    instagram: meta.instagram.length === 1 ? `https://www.instagram.com/${meta.instagram[0]}/` : null,
    logos: meta.logos,
  };
}
