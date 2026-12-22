// Qué bytes sirven como logo: formato conocido (JPEG, PNG o WebP, por sus primeros bytes), un
// tamaño real mínimo y una forma que entra en un círculo. El tamaño se lee de la cabecera, sin
// decodificar la imagen: el VPS es CentOS 7 y `sharp` no carga.
import crypto from "crypto";
import { imageKind } from "../fbphotos/photos";

/** Debajo de esto un logo se ve borroso en la ficha (48 px a 2× ya pide 96). */
export const LOGO_MIN_EDGE = 64;
/** Una franja de 4:1 (un encabezado, un banner) no es un logo que entre en un círculo. */
export const LOGO_MAX_ASPECT = 3;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_MIN_BYTES = 300;

/** Ancho y alto de un JPEG, PNG o WebP, o null si la cabecera no se entiende. */
export function imageSize(bytes: Buffer): { width: number; height: number } | null {
  const kind = imageKind(bytes);
  if (!kind) return null;
  if (kind.ext === "png") {
    if (bytes.length < 24) return null;
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (kind.ext === "webp") {
    const chunk = bytes.toString("latin1", 12, 16);
    if (chunk === "VP8X" && bytes.length >= 30) {
      return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
    }
    if (chunk === "VP8 " && bytes.length >= 30) {
      return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits = bytes.readUInt32LE(21);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    return null;
  }
  // JPEG: el primer marcador SOF (C0–CF salvo C4, C8 y CC) trae alto y ancho.
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1]!;
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      offset += 2;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
    }
    offset += 2 + length;
  }
  return null;
}

/** El formato si los bytes sirven de logo; null y por qué no, si no. */
export function acceptLogo(bytes: Buffer): { ok: true; ext: string; type: string } | { ok: false; reason: string } {
  if (bytes.length < LOGO_MIN_BYTES) return { ok: false, reason: "vacía" };
  if (bytes.length > LOGO_MAX_BYTES) return { ok: false, reason: "pesada" };
  const kind = imageKind(bytes);
  if (!kind) return { ok: false, reason: "formato" };
  const size = imageSize(bytes);
  if (!size || !size.width || !size.height) return { ok: false, reason: "sin tamaño" };
  if (Math.min(size.width, size.height) < LOGO_MIN_EDGE) return { ok: false, reason: "chica" };
  const aspect = Math.max(size.width, size.height) / Math.min(size.width, size.height);
  if (aspect > LOGO_MAX_ASPECT) return { ok: false, reason: "franja" };
  return { ok: true, ...kind };
}

/** Las imágenes de una plataforma de tiendas, no de un comercio, por su sha1 (los 16 del nombre). */
const PLATFORM_IMAGES = new Set([
  // El mono de Urutienda, el ícono de toda tienda que no subió el suyo: cada formato es otro archivo.
  "40022e0dc0727091", // apple-touch-icon.png
  "9ce4a2b2caf0b862", // favicon-96x96.png
  "a3b62dc7da1fd955", // favicon.svg
  "63d21fce41cb8ee3", // el de 96 px ya encuadrado, como quedó en el bucket
  "86db3c6a3937605c", // El «No image» de Shopify.
]);
const PLACEHOLDER_URL = /\/(no[-_]?(image|photo|logo)|placeholder)[^/]*$/i;

export function imageSha(bytes: Buffer): string {
  return crypto.createHash("sha1").update(bytes).digest("hex").slice(0, 16);
}

/** ¿Es el relleno de la plataforma (Shopify, Urutienda) y no el logo del comercio? */
export function isPlatformImage(url: string, bytes: Buffer): boolean {
  return PLACEHOLDER_URL.test(url.split("?")[0]!) || PLATFORM_IMAGES.has(imageSha(bytes));
}

/** ¿La copia guardada es de una plataforma? Su nombre es el sha1 del contenido: no hace falta bajarla. */
export function isPlatformCopy(url: string | null | undefined): boolean {
  const sha = /\/([0-9a-f]{16})\.\w+$/.exec(url ?? "")?.[1];
  return !!sha && PLATFORM_IMAGES.has(sha);
}

/**
 * La silueta gris que Instagram pone a quien no subió foto. Su `ig_cache_key` es
 * `YW5vbnltb3VzX3Byb2ZpbGVfcGlj…` = base64 de «anonymous_profile_pic».
 */
export function isAnonymousInstagramPicture(url: string): boolean {
  try {
    const key = new URL(url).searchParams.get("ig_cache_key") || "";
    return Buffer.from(key.split(".")[0] || "", "base64").toString("latin1").startsWith("anonymous_profile_pic");
  } catch {
    return false;
  }
}
