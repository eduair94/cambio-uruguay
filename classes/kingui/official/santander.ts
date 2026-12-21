// La ficha OFICIAL de un comercio adherido a los beneficios de Santander Uruguay
// (`santander.com.uy/beneficios/<comercio>`).
//
// La pestaña «Locales» lista cada local como un `article.list-map-item-point-of-attention`, con su
// nombre, su dirección (`field--name-field-ubicacion`), su teléfono y un enlace «Ir a la dirección»
// a `google.com/maps/dir//<lat>,<lng>`: el punto lo publica el propio banco, así que no hace falta
// geocodificar nada. Medido el 21/12/2026: Disco, 21 locales con punto; una ficha sin la pestaña
// (beneficios en línea) no dice dónde vale.
//
// robots.txt sólo cierra rutas de Drupal (/admin/, /user/…, /search/), no /beneficios/.
import { departmentOfPlace } from "./departments";
import { decode } from "./html";
import { officialListing, type LatLng, type OfficialListing, type OfficialSite } from "./types";

export function isSantanderBank(bankId: string | null | undefined): boolean {
  return bankId === "santander";
}

export function isSantanderListingUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      /^(www\.)?santander\.com\.uy$/i.test(parsed.hostname) &&
      /^\/beneficios\/[^/]+\/?$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

/** Uruguay con aire: un punto afuera es un error de carga, no un local. */
export function inUruguay(point: LatLng): boolean {
  return point.lat >= -35.2 && point.lat <= -30 && point.lng >= -58.6 && point.lng <= -53;
}

function field(article: string, name: string): string {
  const hit = article.match(new RegExp(`field--name-${name}\\b[^>]*>([\\s\\S]*?)<\\/(?:div|span)>`, "i"));
  return hit ? decode(hit[1] ?? "") : "";
}

function pointOf(article: string): LatLng | null {
  const hit = article.match(/google\.[a-z.]+\/maps\/dir\/\/(-?\d{1,2}\.\d+),\s*(-?\d{1,2}\.\d+)/i);
  if (!hit) return null;
  const point = { lat: Number(hit[1]), lng: Number(hit[2]) };
  return inUruguay(point) ? point : null;
}

/**
 * Lee la ficha. null si no es una ficha de beneficio (no trae la pestaña de detalles): no confirma
 * ni descarta nada. Una ficha sin locales devuelve un listado vacío.
 */
export function parseSantanderListing(html: string, url: string): OfficialListing | null {
  if (!/id="details-\d+"|href="#details-\d+"/.test(html)) return null;
  const sites: OfficialSite[] = [];
  for (const [article] of html.matchAll(
    /<article\b[^>]*\blist-map-item-point-of-attention\b[\s\S]*?<\/article>/gi,
  )) {
    const name = field(article, "title");
    const address = field(article, "field-ubicacion");
    const text = address || name;
    if (text.length < 4) continue;
    const phone = field(article, "field-phone-number");
    const point = pointOf(article);
    if (sites.some((site) => site.text === text && site.point?.lat === point?.lat)) continue;
    sites.push({
      text,
      // Sólo la dirección: el nombre del local engaña («Parque Carrasco» queda en Canelones).
      department: departmentOfPlace(text),
      point,
      mapsLink: null,
      phone: /\d{4}/.test(phone) ? phone.slice(0, 60) : null,
    });
  }
  return officialListing({ bankId: "santander", url, sites, chainWide: false, phone: null });
}
