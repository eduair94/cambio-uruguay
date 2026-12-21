// Un logo apaisado, un SVG o uno con fondo transparente, llevado a un cuadrado que se ve igual en
// tema claro y oscuro: centrado, con aire, sobre blanco (o sobre tinta si el logo es claro).
// Una foto de perfil o un ícono cuadrado y opaco no pasa por acá: se copia tal cual.
import { imageKind } from "../fbphotos/photos";
import { initResvg, Resvg } from "../media/resvg";
import { decodeWebp, encodePng } from "../media/webp";
import { imageSize, LOGO_MAX_BYTES, LOGO_MIN_EDGE } from "./image";

/** Lado del cuadrado: la ficha dibuja 64 px y una pantalla de celular va a 3×. */
export const SQUARE_EDGE = 256;
/** Aire alrededor del logo, a cada lado. */
const PADDING = 20;
/** Más apaisado que esto es un banner: a 64 px no se lee. */
export const RASTER_MAX_ASPECT = 7;
/** Un WebP más grande que esto no se abre: 16 millones de píxeles ya son 64 MB en memoria. */
const WEBP_MAX_PIXELS = 16_000_000;
/** Un cuadrado casi exacto no necesita marco. */
const SQUARE_ASPECT = 1.15;
const WHITE = "#ffffff";
/** El fondo de un logo claro (blanco sobre transparente): la tinta del sitio. */
const INK = "#0f2350";

export function isSvg(bytes: Buffer): boolean {
  return /<svg[\s>]/i.test(bytes.toString("utf8", 0, Math.min(bytes.length, 4096)));
}

/** El tamaño de dibujo de un SVG: su viewBox o, si no lo trae, width/height. */
export function svgSize(svg: string): { width: number; height: number } | null {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? "";
  const box = /viewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(tag);
  const width = Number(box?.[1] ?? /\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag)?.[1]);
  const height = Number(box?.[2] ?? /\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag)?.[1]);
  return width > 0 && height > 0 ? { width, height } : null;
}

/** Qué fondo pide una imagen ya dibujada sobre transparente. Puro: recibe los píxeles RGBA. */
export function backdropFor(pixels: Uint8Array): { background: string; transparent: boolean; blank: boolean } {
  let clear = 0;
  let solid = 0;
  let light = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const alpha = pixels[i + 3]!;
    if (alpha < 40) {
      clear++;
      continue;
    }
    solid++;
    if (0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]! > 200) light++;
  }
  const total = pixels.length / 4;
  return {
    transparent: clear / total > 0.03,
    background: solid > 0 && light / solid > 0.6 ? INK : WHITE,
    // Un archivo vacío (o un píxel de seguimiento) se dibuja sin nada: no es un logo.
    blank: solid / total < 0.01,
  };
}

/** Se pudo abrir y no hay nada dibujado. */
export class BlankImage extends Error {
  constructor() {
    super("imagen vacía");
  }
}

/** Un cuadrado opaco cuyo dibujo ocupa menos que esto de su lado también se recorta. */
const PADDED = 0.7;
/** Lo que se agranda a lo sumo un logo con mucho margen propio: más ya se ve borroso. */
const MAX_ZOOM = 2.5;
/** Dos tonos más parecidos que esto son el mismo fondo (un JPEG nunca deja un blanco parejo). */
const SAME_TONE = 14;

export interface Artwork {
  x: number;
  y: number;
  width: number;
  height: number;
  /** El color parejo que rodea al logo; null si el margen es transparente. */
  margin: string | null;
}

/** La caja del dibujo mirando desde `inset` píxeles hacia adentro; null si las esquinas no coinciden. */
function boxFrom(pixels: Uint8Array, width: number, height: number, inset: number): Artwork | null {
  const at = (x: number, y: number): number => (y * width + x) * 4;
  const [x0, y0, x1, y1] = [inset, inset, width - 1 - inset, height - 1 - inset];
  const corner = at(x0, y0);
  const clear = pixels[corner + 3]! < 40;
  const isMargin = (i: number): boolean =>
    clear ? pixels[i + 3]! < 40 : pixels[i + 3]! >= 200 && [0, 1, 2].every((c) => Math.abs(pixels[i + c]! - pixels[corner + c]!) <= SAME_TONE);
  if (![at(x1, y0), at(x0, y1), at(x1, y1)].every(isMargin)) return null;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (isMargin(at(x, y))) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return null;
  const hex = [0, 1, 2].map((c) => pixels[corner + c]!.toString(16).padStart(2, "0")).join("");
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1, margin: clear ? null : `#${hex}` };
}

/**
 * Dónde está el dibujo dentro de su imagen. Muchos logos vienen con márgenes propios y a 64 px
 * quedan ilegibles. El margen es lo transparente o el color de las cuatro esquinas; si las esquinas
 * no coinciden (una foto) no se recorta nada y devuelve null. Una línea fina en el borde del archivo
 * no es parte del logo: si por dentro hay margen parejo, se ignora. Puro: recibe los píxeles RGBA.
 */
export function artworkBox(pixels: Uint8Array, width: number, height: number): Artwork | null {
  const inset = Math.ceil(Math.min(width, height) * 0.03);
  const inside = boxFrom(pixels, width, height, inset);
  if (inside?.margin) {
    const apart = inside.x > inset && inside.y > inset && inside.x + inside.width < width - inset && inside.y + inside.height < height - inset;
    const edgeLine = [0, 1, 2].some((c) => Math.abs(pixels[c]! - parseInt(inside.margin!.slice(1 + c * 2, 3 + c * 2), 16)) > SAME_TONE);
    if (apart || edgeLine) return inside;
  }
  return boxFrom(pixels, width, height, 0);
}

const dataUrl = (bytes: Buffer, type: string): string => `data:${type};base64,${bytes.toString("base64")}`;

function draw(href: string, width: number, height: number, background: string | null, frame: { w: number; h: number; x: number; y: number }, clip?: { x: number; y: number; w: number; h: number }) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">` +
    (background ? `<rect width="${width}" height="${height}" fill="${background}"/>` : "") +
    (clip ? `<clipPath id="c"><rect x="${clip.x}" y="${clip.y}" width="${clip.w}" height="${clip.h}"/></clipPath>` : "") +
    `<g${clip ? ' clip-path="url(#c)"' : ""}><image x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" xlink:href="${href}"/></g></svg>`;
  return new Resvg(svg).render();
}

/**
 * El cuadrado listo para guardar (PNG), o null si la imagen queda como vino: ya es cuadrada, opaca y
 * sin márgenes de más,
 * o la decide `acceptLogo` (muy chica, muy apaisada). Tira si el archivo no se puede dibujar.
 */
export async function squareLogo(bytes: Buffer): Promise<Buffer | null> {
  if (bytes.length > LOGO_MAX_BYTES) return null;
  const vector = isSvg(bytes);
  const kind = vector ? null : imageKind(bytes);
  if (!vector && !kind) return null;
  // resvg corre sin fuentes: las letras de un <text> desaparecen y queda un dibujo incompleto.
  if (vector && /<text[\s>]/i.test(bytes.toString("utf8"))) throw new Error("SVG con texto sin trazar");
  const size = vector ? svgSize(bytes.toString("utf8")) : imageSize(bytes);
  if (!size) return null;
  // Agrandar un ícono de 32 px lo deja borroso y además le esconde el tamaño a `acceptLogo`.
  if (!vector && Math.max(size.width, size.height) < LOGO_MIN_EDGE) return null;
  const aspect = Math.max(size.width, size.height) / Math.min(size.width, size.height);
  if (aspect > RASTER_MAX_ASPECT) return null;
  // Un JPEG no tiene transparencia: cuadrado, no hay nada que arreglar.
  if (kind?.ext === "jpg" && aspect <= SQUARE_ASPECT) return null;

  await initResvg();
  const inner = SQUARE_EDGE - PADDING * 2;
  const scale = inner / Math.max(size.width, size.height);
  const w = Math.max(1, Math.round(size.width * scale));
  const h = Math.max(1, Math.round(size.height * scale));
  let href = dataUrl(bytes, vector ? "image/svg+xml" : kind!.type);
  if (kind?.ext === "webp") {
    // resvg no abre WebP. Copiado tal cual, un logo blanco sobre transparente no se ve en tema claro.
    const pixels = size.width * size.height <= WEBP_MAX_PIXELS ? await decodeWebp(bytes) : null;
    if (!pixels) return null;
    href = dataUrl(encodePng(pixels), "image/png");
  }

  const drawn = draw(href, w, h, null, { w, h, x: 0, y: 0 });
  const probe = backdropFor(drawn.pixels);
  if (probe.blank) throw new BlankImage();
  const found = artworkBox(drawn.pixels, w, h);
  const padded = !!found && Math.max(found.width, found.height) < Math.max(w, h) * PADDED;
  if (!vector && !probe.transparent && aspect <= SQUARE_ASPECT && !padded) return null;
  const art = found ?? { x: 0, y: 0, width: w, height: h, margin: null };
  const zoom = Math.min(MAX_ZOOM, inner / Math.max(art.width, art.height));
  const artW = art.width * zoom;
  const artH = art.height * zoom;
  const x = (SQUARE_EDGE - artW) / 2;
  const y = (SQUARE_EDGE - artH) / 2;
  const image = draw(
    href,
    SQUARE_EDGE,
    SQUARE_EDGE,
    art.margin ?? (probe.transparent ? probe.background : WHITE),
    { w: w * zoom, h: h * zoom, x: x - art.x * zoom, y: y - art.y * zoom },
    // Sólo el dibujo: el resto del archivo (su margen, una línea de borde) lo reemplaza el fondo.
    { x: x - zoom, y: y - zoom, w: artW + 2 * zoom, h: artH + 2 * zoom }
  );
  return Buffer.from(image.asPng());
}
