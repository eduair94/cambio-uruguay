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

/** Espacios colapsados, sin marcas de cita "[1]" ni markdown, sin oraciones con teléfonos. */
export function cleanProse(text: string | null | undefined): string {
  const flat = String(text || "")
    .replace(/\[\d+(?:,\s*\d+)*\]/g, "")
    .replace(/[*_`#]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
  if (!flat) return "";
  const sentences = flat.match(/[^.!?]+[.!?]*/g) ?? [flat];
  return sentences
    .filter((sentence) => !PHONE.test(sentence.replace(/\b(19|20)\d{2}\b/g, "")))
    .join("")
    .replace(/\s+/g, " ")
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
