// Un logo apaisado, un SVG o uno con fondo transparente, llevado a un cuadrado que se ve igual en
// tema claro y oscuro: centrado, con aire, sobre blanco (o sobre tinta si el logo es claro).
// Una foto de perfil o un ícono cuadrado y opaco no pasa por acá: se copia tal cual.
import { imageKind } from "../fbphotos/photos";
import { initResvg, Resvg } from "../media/resvg";
import { imageSize, LOGO_MAX_BYTES } from "./image";

/** Lado del cuadrado: la ficha dibuja 64 px y una pantalla de celular va a 3×. */
export const SQUARE_EDGE = 256;
/** Aire alrededor del logo, a cada lado. */
const PADDING = 20;
/** Más apaisado que esto es un banner: a 64 px no se lee. */
export const RASTER_MAX_ASPECT = 6;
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
    if (alpha < 200) continue;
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

const dataUrl = (bytes: Buffer, type: string): string => `data:${type};base64,${bytes.toString("base64")}`;

function draw(href: string, width: number, height: number, background: string | null, frame: { w: number; h: number; x: number; y: number }) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">` +
    (background ? `<rect width="${width}" height="${height}" fill="${background}"/>` : "") +
    `<image x="${frame.x}" y="${frame.y}" width="${frame.w}" height="${frame.h}" xlink:href="${href}"/></svg>`;
  return new Resvg(svg).render();
}

/**
 * El cuadrado listo para guardar (PNG), o null si la imagen no lo necesita (ya es cuadrada y opaca,
 * o es un WebP, que esta versión de resvg no abre). Tira si el archivo no se puede dibujar.
 */
export async function squareLogo(bytes: Buffer): Promise<Buffer | null> {
  if (bytes.length > LOGO_MAX_BYTES) return null;
  const vector = isSvg(bytes);
  const kind = vector ? null : imageKind(bytes);
  if (!vector && (!kind || kind.ext === "webp")) return null;
  // resvg corre sin fuentes: las letras de un <text> desaparecen y queda un dibujo incompleto.
  if (vector && /<text[\s>]/i.test(bytes.toString("utf8"))) throw new Error("SVG con texto sin trazar");
  const size = vector ? svgSize(bytes.toString("utf8")) : imageSize(bytes);
  if (!size) return null;
  const aspect = Math.max(size.width, size.height) / Math.min(size.width, size.height);
  if (aspect > RASTER_MAX_ASPECT) return null;
  // Un JPEG no tiene transparencia: cuadrado, no hay nada que arreglar.
  if (kind?.ext === "jpg" && aspect <= SQUARE_ASPECT) return null;

  await initResvg();
  const inner = SQUARE_EDGE - PADDING * 2;
  const scale = inner / Math.max(size.width, size.height);
  const w = Math.max(1, Math.round(size.width * scale));
  const h = Math.max(1, Math.round(size.height * scale));
  const href = dataUrl(bytes, vector ? "image/svg+xml" : kind!.type);

  const probe = backdropFor(draw(href, w, h, null, { w, h, x: 0, y: 0 }).pixels);
  if (probe.blank) throw new Error("imagen vacía");
  if (!vector && !probe.transparent && aspect <= SQUARE_ASPECT) return null;
  const image = draw(href, SQUARE_EDGE, SQUARE_EDGE, probe.transparent ? probe.background : WHITE, {
    w,
    h,
    x: Math.round((SQUARE_EDGE - w) / 2),
    y: Math.round((SQUARE_EDGE - h) / 2),
  });
  return Buffer.from(image.asPng());
}
