// Normalización y la regla "esta fuente habla de ESTA marca", compartidas por la respuesta del
// modelo y por la lectura del sitio propio.

/** Minúsculas, sin tildes, todo lo que no es letra o número pasa a espacio. */
export function normalizeText(text: string): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Sin espacios: "La Pasiva" → "lapasiva", para compararlo con un dominio o un @usuario. */
export function compactText(text: string): string {
  return normalizeText(text).replace(/ /g, "");
}

/** Palabras que no identifican a un comercio: con ellas "Farmacia X" coincidiría con cualquier farmacia. */
const GENERIC = new Set([
  "de", "del", "la", "las", "el", "los", "y", "e", "en", "the", "and", "of", "sa", "srl", "ltda",
  "uruguay", "uy", "montevideo", "tienda", "tiendas", "shop", "store", "local", "locales", "sucursal",
  "farmacia", "farmacias", "restaurante", "restaurant", "cafe", "bar", "market", "mercado", "super",
  "supermercado", "hotel", "club", "centro", "casa", "grupo", "punta", "este", "online",
]);

/** Las palabras de la marca que sí la identifican (≥ 3 letras y no genéricas). */
export function brandTokens(name: string): string[] {
  return normalizeText(name)
    .split(" ")
    .filter((word) => word.length >= 3 && !GENERIC.has(word));
}

/**
 * ¿El texto nombra a la marca? El nombre entero como frase (normalizado), o pegado (para un dominio:
 * "lapasiva.com.uy"), o —para un nombre largo— todas sus palabras distintivas.
 */
export function mentionsBrand(haystack: string, name: string): boolean {
  const norm = ` ${normalizeText(haystack)} `;
  const full = normalizeText(name);
  if (!full) return false;
  if (norm.includes(` ${full} `)) return true;
  const compact = compactText(name);
  if (compact.length >= 4) {
    // Pegado, pero por palabras enteras: "lapasiva.com.uy" y "la-pasiva" sí, "pasivamente" no.
    const words = norm.trim().split(" ");
    for (let i = 0; i < words.length; i++) {
      let joined = "";
      for (let j = i; j < Math.min(words.length, i + 4); j++) {
        joined += words[j];
        if (joined === compact || joined === `${compact}uy`) return true;
        if (joined.length > compact.length + 2) break;
      }
    }
  }
  const tokens = brandTokens(name);
  return tokens.length >= 2 && tokens.every((token) => norm.includes(` ${token} `));
}

/**
 * ¿El dominio (o el @usuario) es de la marca? Una etiqueta del host contiene el nombre pegado, o
 * contiene una palabra distintiva de ≥ 4 letras, o el nombre pegado contiene la etiqueta (≥ 4).
 */
export function labelMatchesBrand(label: string, name: string): boolean {
  const host = compactText(label);
  if (host.length < 3) return false;
  const compact = compactText(name);
  if (compact.length >= 3 && host.includes(compact)) return true;
  if (host.length >= 4 && compact.includes(host)) return true;
  return brandTokens(name).some((token) => token.length >= 4 && host.includes(token));
}

/** Las etiquetas significativas de un host: "www.lapasiva.com.uy" → ["lapasiva"]. */
export function hostLabels(host: string): string[] {
  const skip = new Set(["www", "com", "uy", "net", "org", "shop", "store", "tienda", "online", "co", "m"]);
  return host
    .toLowerCase()
    .split(".")
    .filter((part) => part && !skip.has(part));
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Un teléfono escrito (7+ dígitos, con espacios o guiones): esa oración no se guarda. */
const PHONE = /(?:\+?\d[\d\s().-]{6,}\d)/;
/** Un correo: el prompt los prohíbe y aun así llegó uno (2026-12-20, 1 de 652). */
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;

/** Espacios colapsados, sin marcas de cita "[1]" (ni el punto doble que dejan) ni markdown, sin oraciones con teléfonos ni correos. */
export function cleanProse(text: string | null | undefined): string {
  const flat = String(text || "")
    .replace(/\[\d+(?:,\s*\d+)*\]/g, "")
    .replace(/[*_`#]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    // "postres. [1]." quedaba "postres.." al sacar la cita (45 de 652 descripciones, 21/12/2026);
    // los puntos suspensivos ("...") no se tocan.
    .replace(/(^|[^.])\.\.(?!\.)/g, "$1.")
    .trim();
  if (!flat) return "";
  return splitSentences(flat)
    .filter((sentence) => !PHONE.test(sentence.replace(/\b(19|20)\d{2}\b/g, "")) && !EMAIL.test(sentence))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Abreviaturas que terminan en punto sin terminar la oración: "Av. 8 de Octubre", "Lima 1801 esq.
 * Justicia". Sin esta lista la oración de la dirección se partía en dos y la mitad quedaba suelta.
 */
const ABBREVIATION = /(?:^|[\s(])(?:av|avda|gral|cnel|dr|dra|esq|bv|bvar|bvr|sr|sra|pte|ing|prof|sta|sto|km|nro|n|no|st|cno|pje|ej)\.$/i;

/** Oraciones de un texto ya limpio, respetando abreviaturas y números con punto ("km 34.500"). */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (const match of text.matchAll(/[.!?]+(?=\s+|$)/g)) {
    const end = (match.index ?? 0) + match[0].length;
    const head = text.slice(start, end);
    if (match[0] === "." && ABBREVIATION.test(head) && end < text.length) continue;
    out.push(head.trim());
    start = end;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out.filter(Boolean);
}

/** Palabras que anuncian una ubicación. Sin una de ellas, "Tiene 15 locales" no es una dirección. */
const PLACE_CUE =
  /\b(?:ubicad[oa]s?|se encuentra|se ubica|situad[oa]s?|queda en|direcci[oó]n|calle|avenida|av\.|avda\.|bulevar|boulevard|bv\.|bvar\.?|ruta|camino|esquina|esq\.|km|kil[oó]metro|intersecci[oó]n)(?=[\s.,]|$)/i;
/**
 * Palabra + número de puerta. El número no es una cantidad ("15 locales", "40 años") ni el día del
 * nombre de una calle ("calle 18 de Julio" no da un local: "18 de Julio 884" sí, por el 884).
 */
const DOOR_NUMBER =
  /([a-záéíóúñ][\wáéíóúñ'.]*)\s+(?:al\s+|n[º°o]\.?\s*)?(\d{1,5})\b(?!\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)\b)(?!\s*(?:%|años|año|locales|sucursales|tiendas|metros|m\b|m²|m2|productos|marcas|personas|clientes|cuadras|habitaciones|plazas|generaciones|horas))/gi;
/** Lo que delante de un número no es una calle: "desde 1985", "con 3", "más de 20". */
const NOT_A_STREET = new Set([
  "desde", "en", "hace", "año", "años", "fundada", "fundado", "más", "mas", "de", "con", "tiene", "cuenta",
  "unos", "unas", "sus", "los", "las", "el", "la", "y", "o", "a", "e", "u", "entre", "hasta", "por", "para",
  "sobre", "al", "del", "casi", "cerca", "solo", "sólo", "ofrece", "ofrecen", "suma", "reúne",
]);
/** Un horario con días y hora: cambia, y en la página parece un dato verificado. */
const WEEKDAY = /\b(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?|atiende|atienden|abre|abren|horarios?)\b/i;
const CLOCK = /\b\d{1,2}(?::\d{2}\b|\s*(?:hs?|horas|am|pm)\b)/i;

/**
 * ¿La oración da la calle y el número (o el horario) de un local? En una marca con varios locales
 * esa dirección es la de UNO solo, y en la ficha de otro local dice lo contrario que el mapa
 * (Damen: la ficha de Rostand 1561 decía "ubicado en Guipúzcoa 447"). Cada local ya trae su
 * dirección del catálogo, así que el texto de la marca no la repite. Un número que es parte del
 * nombre ("Pier 21", "Tres 36") no cuenta.
 */
export function isLocationDetail(sentence: string, brandName = ""): boolean {
  if (WEEKDAY.test(sentence) && CLOCK.test(sentence)) return true;
  if (!PLACE_CUE.test(sentence)) return false;
  const brand = ` ${normalizeText(brandName)} `;
  for (const match of sentence.matchAll(DOOR_NUMBER)) {
    const word = match[1].toLowerCase().replace(/\.$/, "");
    if (NOT_A_STREET.has(word)) continue;
    if (brand.includes(` ${match[2]} `)) continue;
    if (/^(?:19|20)\d{2}$/.test(match[2]) && /^(?:en|desde)$/i.test(word)) continue;
    return true;
  }
  return false;
}

/** El texto sin las oraciones de calle y número ni de horario. */
export function dropLocationDetails(text: string, brandName = ""): string {
  return splitSentences(text)
    .filter((sentence) => !isLocationDetail(sentence, brandName))
    .join(" ")
    .trim();
}

/**
 * Acota a `max` caracteres sin cortar una palabra: primero en el último fin de oración que entra,
 * si no en el último "; " o ", ", y si no en un espacio con "…".
 */
export function capText(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max);
  const sentenceEnd = Math.max(head.lastIndexOf(". "), head.endsWith(".") ? head.length - 1 : -1);
  if (sentenceEnd >= max * 0.5) return head.slice(0, sentenceEnd + 1).trim();
  const clause = Math.max(head.lastIndexOf("; "), head.lastIndexOf(", "));
  if (clause >= max * 0.6) return head.slice(0, clause).trim() + ".";
  const space = head.slice(0, max - 1).lastIndexOf(" ");
  return (space > 0 ? head.slice(0, space) : head.slice(0, max - 1)).replace(/[,;:.\s]+$/, "") + "…";
}
