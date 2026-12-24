// Una página de concesionario leída como una tira de textos: «|→/modelos/polo|▣/img/polo.webp|Polo|
// Desde|USD 18.990|». Los sitios cambian de plantilla pero casi todos dibujan la misma secuencia
// (enlace, foto, nombre, precio), así que cada uno se describe con un patrón corto sobre esa tira
// (./sites.ts) y no con un lector propio. Un rediseño rompe un renglón, no un archivo.
import { decodeEntities } from "../sources/common";

const LINK = "→";
const PICTURE = "▣";
const SKIPPED_LINK = /^(?:#|tel:|mailto:|javascript:|https?:\/\/(?:wa\.me|api\.whatsapp|www\.facebook|www\.instagram))/i;
const attribute = (tag: string, name: string): string | null =>
  new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag)?.slice(1).find(value => value !== undefined) ?? null;

const PICTURE_WIDTH = 600;
/**
 * La foto del tamaño de una tarjeta, si la página ofrece varios: Volkswagen firma cada ancho y el de su
 * `src` no existe (403), y otros sitios ponen ahí la original de 3 MB.
 */
function sizedPicture(tag: string): string | null {
  const sizes = [...(attribute(tag, "data-srcset") ?? attribute(tag, "srcset") ?? "").matchAll(/(?:^|[\s,])((?:https?:\/)?\/\S+)\s+(\d+)w/g)]
    .map(match => ({ src: match[1]!, width: Number(match[2]) }))
    .sort((a, b) => a.width - b.width);
  return (sizes.find(size => size.width >= PICTURE_WIDTH) ?? sizes.at(-1))?.src ?? null;
}

/** El HTML como tira de textos separados por «|», con los enlaces (→) y las fotos (▣) en su lugar. */
export function strip(html: string): string {
  const marked = String(html || "")
    .replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, (_, block?: string) => (block ? " " : ""))
    .replace(/[|→▣]/g, " ")
    .replace(/<a\b[^>]*>/gi, tag => {
      const href = attribute(tag, "href");
      return href && !SKIPPED_LINK.test(href) ? `|${LINK}${href}|` : "|";
    })
    .replace(/<img\b[^>]*>/gi, tag => {
      const src = sizedPicture(tag) ?? attribute(tag, "data-src") ?? attribute(tag, "data-lazy-src") ?? attribute(tag, "src");
      return src && !src.startsWith("data:") ? `|${PICTURE}${src}|` : "|";
    })
    .replace(/<br\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "|");
  const texts = decodeEntities(marked).split("|").map(text => text.replace(/\s+/g, " ").trim()).filter(Boolean);
  return `|${texts.join("|")}|`;
}

const CURRENCY = "(?:U\\$S|US\\$|USD|U\\$D|U\\$\\$)";
const AMOUNT = "\\d{1,3}(?:[.,]\\d{3})+|\\d{5,6}";
/** «USD 29.990» → 29990; null si el texto no es un precio en dólares. */
export function dollarsOf(text: string): number | null {
  const amount = new RegExp(`${CURRENCY}[\\s|:]*(${AMOUNT})(?!\\d|[.,]\\d)`, "i").exec(text)?.[1];
  return amount ? Number(amount.replace(/[.,]/g, "")) : null;
}

/** Un texto cualquiera, pero nunca un precio: saltar uno juntaría el nombre de un auto con el precio del siguiente. */
const ANY_TEXT = `(?!\\s*(?:desde\\W*)?${CURRENCY}\\W*\\d)[^|]*\\|`;

const PIECES: Readonly<Record<string, string>> = {
  name: "(?<name>[^|→▣]{1,90}?)",
  // Una versión con otro precio adentro ("sin techo: USD 45.990 con techo:") son dos.
  version: `(?<version>(?:(?!${CURRENCY})[^|→▣]){1,90}?)`,
  brand: "(?<brand>[^|→▣]{1,40}?)",
  info: "(?<info>[^|→▣]{1,300}?)",
  year: "(?<year>20\\d{2})",
  url: `${LINK}(?<url>[^|]+)`,
  link: `${LINK}[^|]+`,
  pic: `${PICTURE}(?<picture>[^|]+)`,
  photo: `${PICTURE}[^|]+`,
  from: "(?:(?<from>(?:precio )?desde)[\\s|:]*)?",
  price: `${CURRENCY}[\\s|:]*(?<price>${AMOUNT})(?!\\d|[.,]\\d)`,
  amount: `(?<price>${AMOUNT})(?!\\d|[.,]\\d)`,
};

/**
 * «{url}|{pic}|{name}|{from}{price}» → expresión regular sobre la tira. `{url:/modelos/}` exige ese
 * tramo en el enlace, `{3}` saltea hasta tres textos que no sean un precio, `|` es el separador y lo
 * demás es expresión regular tal cual («¦» es la alternativa, porque «|» ya está usado).
 */
export function pattern(source: string): RegExp {
  const compiled = source.replace(/\{([a-z]+)(?::([^}]+))?\}|\{(\d+)\}|\|/g, (whole, piece?: string, within?: string, skip?: string) => {
    if (skip) return `(?:${ANY_TEXT}){0,${skip}}?`;
    if (!piece) return "\\|";
    if (piece === "url" && within) return `${LINK}(?<url>[^|]*${within}[^|]*)`;
    const compiledPiece = PIECES[piece];
    if (!compiledPiece) throw new Error(`patrón desconocido: ${whole}`);
    return compiledPiece;
  });
  // Un nombre empieza donde empieza un texto, nunca por la mitad.
  return new RegExp(`(?<=\\|)${compiled.replace(/¦/g, "|")}`, "gi");
}

export interface PatternRow {
  name: string | null;
  version: string | null;
  brand: string | null;
  info: string | null;
  year: number | null;
  url: string | null;
  picture: string | null;
  price: number | null;
  from: boolean;
}

/**
 * Lo que no es el precio que paga una persona: leasing, valor sin IVA o CIF, el de empresas que
 * descuentan IRAE. La aclaración va pegada al número o en el texto que sigue («USD 38.990*|*para
 * contribuyentes IRAE»).
 */
const NOT_THE_PRICE = /leasing|\birae\b|\bimeba\b|(?:\+|m[aá]s) ?iva|\bcif\b|\bempresas\b|precio anterior|\bcuotas?\b/i;
const CONTEXT_AFTER = 45;

export function rowsOf(text: string, expression: RegExp): PatternRow[] {
  const rows: PatternRow[] = [];
  for (const match of text.matchAll(expression)) {
    const groups = match.groups ?? {};
    const after = text.slice(match.index! + match[0].length, match.index! + match[0].length + CONTEXT_AFTER);
    // El texto de al lado cuenta sólo si es una nota del precio y no la tarjeta siguiente.
    const note = after.startsWith("|") && !/^\|\*/.test(after) ? "" : after;
    if (groups.price && NOT_THE_PRICE.test(`${match[0]}${note}`)) continue;
    const words = (value: string | undefined): string | null => value?.replace(/\s+/g, " ").trim() || null;
    rows.push({
      name: words(groups.name), version: words(groups.version), brand: words(groups.brand), info: words(groups.info),
      year: groups.year ? Number(groups.year) : null,
      url: groups.url ?? null, picture: groups.picture ?? null,
      price: groups.price ? Number(groups.price.replace(/[.,]/g, "")) : null,
      from: !!groups.from,
    });
  }
  return rows;
}
