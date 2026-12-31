// La huella de cada foto que `twins.ts` compara: bajada en su versión chica, una sola vez.
//
// Chica a propósito: la huella (dHash) reduce la foto a 9×8, así que 360 px sobran, y la caja de
// producción comparte CPU con ~260 apps: decodificar la de InfoCasas entera (640 KB) en JavaScript
// puro cuesta unas veinte veces más que la de 28 KB que sirve el mismo CDN.
import { decode } from "jpeg-js";
import { dHash } from "../vision/photos";

/** La misma foto en el tamaño chico que sirve su propio portal; la URL original si no hay otro. */
export function smallPhotoUrl(url: string): string {
  // Siempre `cdn2`: `cdn1` sirve las mismas fotos grandes y contesta 403 a casi todas las chicas
  // (31/12/2026: 364 de 442; las mismas en `cdn2`, 39 de 39).
  const infocasas = /^https:\/\/cdn\d?\.infocasas\.com\.uy\/repo\/img\/(?!th\.)([^/?]+)$/i.exec(url);
  if (infocasas) return `https://cdn2.infocasas.com.uy/repo/img/th.outside360x240.${infocasas[1]}`;
  const mercadolibre = /^(https:\/\/http2\.mlstatic\.com\/D_N?Q_NP_)(?:2X_)?(\d{3,9}-ML[A-Z]\d{6,15}_\d{4,8})-[A-Z]{1,2}\b.*$/i.exec(url);
  if (mercadolibre) return `${mercadolibre[1]}${mercadolibre[2]}-V.jpg`;
  return url;
}

/** `null` = lo que bajó no es un JPEG legible: esa foto no prueba nada. */
export function photoPrint(data: Buffer): string | null {
  try {
    const { data: rgba, width, height } = decode(data, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 16, maxMemoryUsageInMB: 256 });
    if (width < 60 || height < 60) return null;
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i++) gray[i] = (rgba[i * 4]! * 299 + rgba[i * 4 + 1]! * 587 + rgba[i * 4 + 2]! * 114) / 1000;
    return dHash(gray, width, height);
  } catch {
    return null;
  }
}
