// La ficha OFICIAL de un comercio adherido a los descuentos de BBVA Uruguay
// (`bbva.com.uy/personas/productos/tarjetas/descuentos/<rubro>/<comercio>.html`).
//
// Cada ficha trae un bloque `promodetail__text` escrito a mano en su CMS. Lo que importa acá son
// los encabezados de locales y la lista que les sigue (medido sobre 280 fichas el 21/12/2026):
//
//   <p><b>Locales en Maldonado:</b></p>
//   <ul><li>Gorlero 933, Punta del Este (<a href="https://goo.gl/maps/…">ir</a>)</li> … </ul>
//
// Variantes: «Local:», «Locales:», «Local(es) en <departamento>:», «Dirección:» (a veces con la
// dirección en la misma línea). El enlace de Maps a veces está en `href` y a veces, por un error de
// carga, en `aria-label`; se toma el que parezca un enlace de Maps. «Consulta las sucursales
// adheridas» remite a una lista que no está en la ficha: vale como «toda la cadena» (no descarta).
// Una ficha sin encabezado de locales (ventas web, alquiler de autos) no dice dónde vale.
//
// robots.txt permite todo salvo `*.content.html`. El WAF del banco contesta 403 a cualquier agente
// que diga «bot»: se lee con un agente de navegador y la cabecera `x-cambio-uruguay-bot`, la misma
// excepción que `classes/stores/net.ts` (ver `collect.ts`).
import { canonicalDepartment, departmentOfPlace } from "./departments";
import { decode } from "./html";
import { officialListing, type OfficialListing, type OfficialSite } from "./types";

export function isBbvaBank(bankId: string | null | undefined): boolean {
  return bankId === "bbva";
}

export function isBbvaListingUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      /^(www\.)?bbva\.com\.uy$/i.test(parsed.hostname) &&
      /^\/personas\/productos\/tarjetas\/descuentos\/[^/]+\/[^/]+\.html$/i.test(parsed.pathname) &&
      !/\.content\.html$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

/** El HTML de adentro del `<div>` que abre en `start`, contando los div anidados. */
export function innerOfDiv(html: string, start: number): string {
  const open = html.indexOf(">", start);
  if (open < 0) return "";
  let depth = 1;
  const tag = /<(\/?)div\b[^>]*>/gi;
  tag.lastIndex = open + 1;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (!depth) return html.slice(open + 1, m.index);
  }
  return html.slice(open + 1);
}

const MAPS_LINK = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s"'<>]*/i;

/** El enlace de Maps de un ítem: el `href` o el `aria-label` que lo tenga. */
function mapsLinkOf(itemHtml: string): string | null {
  for (const [, attr] of itemHtml.matchAll(/\b(?:href|aria-label)="([^"]*)"/gi)) {
    const hit = decode(attr ?? "").match(MAPS_LINK)?.[0];
    if (hit) return hit.replace(/[.,]+$/, "");
  }
  return null;
}

/** El texto de un local sin el «(ir)» del enlace ni los guiones y viñetas de adorno. */
export function cleanSiteText(value: string): string {
  return value
    .replace(/\(\s*(ir( a google maps)?[^)]*)?\)/gi, " ")
    .replace(/\bir a google maps\b.*$/i, " ")
    .replace(/^[\s\-–—•*]+|[\s\-–—•*,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** «…, Lagomar, Canelones»: el último tramo, si es sólo el nombre de un departamento. */
function trailingDepartment(text: string): string | null {
  const last = text.split(",").pop()?.trim() ?? "";
  return /\d/.test(last) ? null : canonicalDepartment(last);
}

const HEADER = /^(?:local(?:es)?|sucursal(?:es)?|direcci[oó]n(?:es)?)(?:\s+en\s+([^:]+?))?\s*:\s*(.*)$/i;
/** «Local», «Locales en Colonia»: el mismo encabezado sin los dos puntos. */
const HEADER_NO_COLON = /^(?:local(?:es)?|sucursal(?:es)?)(?:\s+en\s+([a-záéíóúñ ]+))?$/i;
/** «Montevideo:», «Canelones :»: un encabezado que es sólo el departamento. */
const DEPARTMENT_HEADER = /^([a-záéíóúñ ]{4,20}?)\s*:$/i;
/** El teléfono al final del renglón de un local. */
const SITE_PHONE = /[\s,–—-]*\btel[eé]fonos?\s*:?\s*([\d\s/–-]{7,60})$/i;
const CHAIN_WIDE = /(consult[aá] (las|los) (sucursales|locales) adherid|todos (los|sus) locales|todas (las|sus) sucursales)/i;

/**
 * Lee la ficha. null si no tiene el bloque de detalle (otra página: una redirección, un rediseño):
 * no confirma ni descarta nada.
 */
export function parseBbvaListing(html: string, url: string): OfficialListing | null {
  const start = html.search(/<div[^>]*class="[^"]*\bpromodetail__text\b/i);
  if (start < 0) return null;
  const block = innerOfDiv(html, start);

  const sites: OfficialSite[] = [];
  let chainWide = false;
  let phone: string | null = null;
  // null = no estamos debajo de un encabezado de locales; string = su departamento ("" si no dice).
  let section: string | null = null;

  const add = (itemHtml: string, department: string | null) => {
    // «Fondar 541 - Teléfono: 4364 8338»: el teléfono no es parte de la dirección.
    const raw = cleanSiteText(decode(itemHtml));
    const sitePhone = raw.match(SITE_PHONE);
    const text = sitePhone ? cleanSiteText(raw.slice(0, sitePhone.index)) : raw;
    if (text.length < 4 || sites.some((site) => site.text === text)) return;
    sites.push({
      text,
      department: department || trailingDepartment(text) || departmentOfPlace(text),
      point: null,
      mapsLink: mapsLinkOf(itemHtml),
      phone: sitePhone ? sitePhone[1]!.trim() : null,
    });
  };

  for (const m of block.matchAll(/<(p|h[2-6]|div)\b[^>]*>([\s\S]*?)<\/\1>|<ul\b[^>]*>([\s\S]*?)<\/ul>/gi)) {
    if (m[3] !== undefined) {
      if (section === null) continue;
      for (const [, item] of m[3].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) add(item ?? "", section);
      continue;
    }
    const inner = m[2] ?? "";
    const text = decode(inner);
    if (!text) continue;
    if (CHAIN_WIDE.test(text)) {
      chainWide = true;
      section = null;
      continue;
    }
    const byDepartment = text.match(DEPARTMENT_HEADER);
    if (byDepartment && canonicalDepartment(byDepartment[1])) {
      section = canonicalDepartment(byDepartment[1])!;
      continue;
    }
    const header = text.match(HEADER) ?? text.match(HEADER_NO_COLON);
    if (header) {
      section = canonicalDepartment(header[1]?.trim()) ?? "";
      // «Dirección: Av Rivera 2218, Cordón (ir)»: la dirección en la misma línea.
      const rest = header[2]?.trim();
      if (rest) add(inner.replace(/^[\s\S]*?:/, ""), section);
      continue;
    }
    const phoneHit = text.match(/^tel[eé]fonos?\s*:?\s*([\d\s/–-]{7,60})/i);
    if (phoneHit) {
      phone = phoneHit[1]!.trim().slice(0, 60);
      section = null;
      continue;
    }
    // Bajo un encabezado, un párrafo con el enlace de Maps es un local escrito sin lista
    // («<p><b>Local:</b></p><p>Calle El Madroño local 3 … (ir)</p>»).
    if (section !== null && (mapsLinkOf(inner) || /\(\s*ir\s*\)/i.test(text))) {
      add(inner, section);
      continue;
    }
    // Cualquier otro rótulo («Web:», «Redes sociales:», la letra chica) cierra la lista de locales.
    section = null;
  }

  return officialListing({ bankId: "bbva", url, sites, chainWide, phone });
}
