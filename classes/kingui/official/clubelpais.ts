// La ficha OFICIAL de un comercio adherido a Club El País (`clubelpais.com.uy/comercio/<slug>/`).
//
// Por qué se lee: Tengui ubica cada comercio buscando su nombre en Google, y un homónimo termina en
// el mapa. El caso que lo destapó (21/12/2026): «Alma Boutique», adherida en Punta Carretas
// Shopping según Club El País, tenía en Tengui un segundo local en Santa Rosa (Canelones) que era
// otra tienda, «Alma», sin ningún convenio; el sitio le mandaba gente a pedir un descuento que no
// da. La ficha oficial dice dónde vale el beneficio:
//
// - `span.lugar-comercio` con una dirección concreta («Punta Carretas Shopping Nivel II,
//   Montevideo»): vale ahí.
// - `span.lugar-comercio` con un enlace «Ver Sucursales» al localizador del propio comercio: vale en
//   toda la cadena (`chainWide`), y la ficha no sirve para descartar ningún local.
//
// robots.txt de clubelpais.com.uy sólo excluye /wp-admin/.

export interface OfficialListing {
  /** Emisor del beneficio (id del catálogo). */
  bankId: string;
  /** La página oficial que se leyó. */
  url: string;
  /** Direcciones concretas donde vale, como las escribe el emisor. Vacío si no da ninguna. */
  places: string[];
  /** El emisor remite al localizador del comercio: vale en todos sus locales. */
  chainWide: boolean;
  /** Teléfono comercial que publica el emisor en la ficha, si lo hay. */
  phone: string | null;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  nbsp: " ",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
};

function decode(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, " ")
    .trim();
}

/** El job guarda Club El País como `elpais`; Bankos y el app, como `clubelpais`. */
export function isClubElPaisBank(bankId: string | null | undefined): boolean {
  return bankId === "elpais" || bankId === "clubelpais";
}

/** ¿Es la ficha de un comercio de Club El País? (la que trae `link` en cada oferta de Tengui) */
export function isClubElPaisListingUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      /^(www\.)?clubelpais\.com\.uy$/i.test(parsed.hostname) &&
      /^\/comercio\/[^/]+\/?$/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

/**
 * Lee la ficha. Devuelve null si la página no tiene el bloque de dirección: es otra página (una
 * redirección a la portada, un rediseño) y no puede confirmar ni descartar nada.
 */
export function parseClubElPaisListing(html: string, url: string): OfficialListing | null {
  const spans = [...html.matchAll(/<span[^>]*class="[^"]*\blugar-comercio\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)];
  if (!spans.length) return null;
  const places: string[] = [];
  let chainWide = false;
  for (const [, inner] of spans) {
    const textValue = decode(inner ?? "");
    // «Ver Sucursales» / «Ver locales»: un enlace al localizador del comercio, no una dirección.
    if (/<a\b/i.test(inner ?? "") || /^ver (sucursales|locales)\b/i.test(textValue)) {
      chainWide = true;
      continue;
    }
    // Varias direcciones en un mismo campo van separadas por «|» o «;».
    for (const part of textValue.split(/\s*[|;]\s*/)) {
      if (part.length >= 4 && !places.includes(part)) places.push(part);
    }
  }
  const phoneMatch = html.match(/<span[^>]*class="[^"]*\btelefono-comercio\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
  const phone = phoneMatch ? decode(phoneMatch[1] ?? "") : "";
  return {
    bankId: "clubelpais",
    url,
    places,
    chainWide,
    phone: /\d{4}/.test(phone) ? phone.slice(0, 60) : null,
  };
}
