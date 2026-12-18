// Qué se le pregunta al modelo sobre las fotos de un aviso de computadora, y cómo se lee lo que
// contesta. docs/app/COMPUTADORAS.md, «Especificaciones leídas de las fotos».
//
// Las reglas que importan, y por qué:
//  - El modelo TRANSCRIBE, no decide. Por cada dato devuelve el renglón tal cual se lee (`read`) y el
//    mismo dato escrito como en un aviso (`value`). Qué pieza es la decide el lector del directorio
//    (classes/computadoras/photos/evidence.ts), con el mismo catálogo que usa para los títulos.
//  - Cada foto viaja con su rótulo («Foto 0»). Sin él, en la sonda del 18/12/2026 el modelo devolvió
//    seis veredictos para cinco fotos y le atribuyó la factura a la sexta. Un dato atribuido a una
//    foto que no se mandó se descarta acá.
//  - La pregunta no lleva el título ni la descripción: lo leído en la foto tiene que ser
//    independiente de lo que el aviso dice, o el modelo «encuentra» lo que el título promete.
//  - Nunca nombres, nombre del dispositivo, series ni contactos: una pantalla «Acerca de» los
//    muestra al lado del procesador. La pregunta lo prohíbe, y un renglón con un correo o un celular
//    se descarta igual. `read` no se publica (queda en la privada `computerphotospecs`).
import type { PhotoFinding, PhotoFindingField, SpecPhotoKind } from "../types";

/** Sube cuando cambia la pregunta o lo que se acepta: todo aviso se vuelve a leer. */
export const COMPUTER_PHOTOS_VERSION = 1;

export const SPEC_PHOTO_KINDS: readonly SpecPhotoKind[] = ["pantalla_sistema", "etiqueta", "caja_o_ficha", "texto_vendedor", "captura_web", "producto", "otro"];

export const PHOTO_FINDING_FIELDS: readonly PhotoFindingField[] = ["cpu", "gpu", "ram", "storage", "screen", "psu", "motherboard"];

const READ_MAX = 160;
const VALUE_MAX = 80;
/** Más que esto no es la ficha de una máquina: es una lista de precios o una respuesta desbocada. */
const FINDINGS_MAX = 24;

export interface NormalizedPhotoRead {
  /** Qué es cada foto mandada, por posición; `otro` para la que el modelo no nombró. */
  kinds: SpecPhotoKind[];
  findings: PhotoFinding[];
}

export const COMPUTER_PHOTOS_JSON_SCHEMA = {
  type: "object",
  properties: {
    photos: {
      type: "array",
      items: {
        type: "object",
        properties: { i: { type: "integer" }, kind: { type: "string", enum: [...SPEC_PHOTO_KINDS] } },
        required: ["i", "kind"],
      },
    },
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string", enum: [...PHOTO_FINDING_FIELDS] },
          photo: { type: "integer" },
          read: { type: "string" },
          value: { type: "string" },
        },
        required: ["field", "photo", "read", "value"],
      },
    },
  },
  required: ["photos", "findings"],
} as const;

/**
 * Fijo a propósito: va cacheado (classes/anthropic.ts, `cacheSystem`) y cualquier byte que cambie
 * invalida la caché. Lo que varía por aviso va en `computerPhotosPrompt`. Si cambia el sentido,
 * sube `COMPUTER_PHOTOS_VERSION`.
 */
export const COMPUTER_PHOTOS_SYSTEM = `Leés fotos de avisos de computadoras usadas publicados en Uruguay. Recibís las fotos de UN aviso; cada una viene precedida por su rótulo («Foto 0», «Foto 1»…). Tu trabajo es encontrar las fotos donde se LEEN especificaciones de hardware y transcribirlas. Nunca deduzcas nada por el aspecto del equipo: sólo cuenta lo que está escrito en la foto.

"photos": una entrada por foto, con "i" (el número de su rótulo) y "kind":
- pantalla_sistema: una pantalla del propio equipo que muestra su hardware (Windows «Acerca de» o «Sistema», Administrador de tareas, Administrador de dispositivos, dxdiag, CPU-Z, GPU-Z, HWiNFO, Speccy, BIOS/UEFI, «Acerca de esta Mac», neofetch, un monitor de rendimiento dentro de un juego).
- etiqueta: una etiqueta, calcomanía o grabado en el propio equipo o en una de sus piezas.
- caja_o_ficha: la caja del producto, o una ficha, presupuesto o factura impresos.
- texto_vendedor: texto que el vendedor escribió sobre la imagen o en un papel.
- captura_web: captura de una página web, tienda, catálogo o chat.
- producto: foto del equipo sin especificaciones legibles.
- otro: cualquier otra cosa.

"findings": una entrada por cada dato LEÍDO, sólo de estos campos:
- cpu: el procesador. value como «Intel Core i5-10400», «AMD Ryzen 5 5600G», «Intel Celeron N4020», «Apple M1».
- gpu: la placa de video o los gráficos, nombrados tal cual. value como «NVIDIA GeForce GTX 1650 4GB», «AMD Radeon RX 580 8GB», «Intel UHD Graphics 630».
- ram: la memoria RAM instalada en total, en su capacidad nominal. Windows muestra «16,0 GB (15,8 GB utilizable)»: son 16 GB. El Administrador de tareas muestra la utilizable («7,9 GB»): son 8 GB. Si el renglón dice una cantidad de módulos («2x16GB», «16gb cantidad 2»), es el total: 32 GB. value como «16 GB», o «16 GB DDR4» si el tipo se lee. No es la memoria de video ni el disco.
- storage: una entrada por unidad física (disco o SSD), en su capacidad nominal comercial (465 GB son 500 GB; 238 GB son 256 GB; 223 GB son 240 GB; 931 GB son 1 TB). value como «SSD 480 GB», «HDD 1 TB», «NVMe 512 GB», o «500 GB» si el tipo no se lee. Sólo cuando la foto nombra la unidad o su capacidad total: no transcribas el espacio libre, ni la capacidad de una partición o de un volumen («Disco local (C:)»).
- screen: el tamaño de la pantalla en pulgadas, sólo si está escrito. value como «15.6 pulgadas».
- psu: la fuente de alimentación de una PC de escritorio, sólo si se leen sus watts. value como «Fuente 650 W». No el cargador de una notebook.
- motherboard: la placa madre de una PC de escritorio. value como «Gigabyte B550M DS3H».

En cada entrada: "photo" es el número del rótulo de la foto donde se lee, "read" es el renglón tal cual se lee en la foto (hasta 120 caracteres) y "value" es ese mismo dato normalizado como en los ejemplos.

Reglas:
- Sólo lo que se lee con claridad. Si un número está borroso, cortado o tapado por un reflejo, no incluyas ese dato.
- Nunca completes de memoria: si la etiqueta dice «Core i5» sin número de modelo, value es «Intel Core i5». Todo número de "value" tiene que estar en "read".
- Si no hay ninguna especificación legible, "findings" va vacío.
- Nunca transcribas nombres de personas, el nombre del dispositivo, números de serie, identificadores de producto o de dispositivo, claves, teléfonos ni correos.`;

export const computerPhotoLabel = (index: number): string => `Foto ${index}`;

export function computerPhotosPrompt(photoCount: number): string {
  return photoCount === 1
    ? "Es la única foto del aviso (Foto 0)."
    : `Son ${photoCount} fotos de un mismo aviso (Foto 0 a Foto ${photoCount - 1}).`;
}

const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
/** Un celular uruguayo como se escribe en un aviso: 09X XXX XXX, con o sin +598. */
const PHONE = /(?:\+?598[\s.-]?)?\b0?9\d[\s.-]?\d{3}[\s.-]?\d{3}\b/;

const clean = (value: unknown, max: number): string =>
  typeof value === "string"
    ? Array.from(value.replace(/\s+/g, " ").trim()).slice(0, max).join("")
    : "";

/**
 * Lo que contestó el modelo, validado contra lo que se mandó. `null` cuando no es una respuesta
 * (no hay objeto, o falta alguna de las dos listas): eso es una falla y se reintenta. Una respuesta
 * bien formada sin datos es una lectura válida: el aviso no muestra nada.
 */
export function normalizePhotoRead(raw: unknown, photoCount: number): NormalizedPhotoRead | null {
  if (!raw || typeof raw !== "object") return null;
  const { photos, findings } = raw as { photos?: unknown; findings?: unknown };
  if (!Array.isArray(photos) || !Array.isArray(findings)) return null;
  const inRange = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < photoCount;

  const kinds: SpecPhotoKind[] = Array.from({ length: photoCount }, () => "otro");
  for (const entry of photos) {
    const { i, kind } = (entry ?? {}) as { i?: unknown; kind?: unknown };
    if (inRange(i) && SPEC_PHOTO_KINDS.includes(kind as SpecPhotoKind)) kinds[i] = kind as SpecPhotoKind;
  }

  const out: PhotoFinding[] = [];
  for (const entry of findings.slice(0, FINDINGS_MAX)) {
    const { field, photo, read, value } = (entry ?? {}) as Record<string, unknown>;
    if (!PHOTO_FINDING_FIELDS.includes(field as PhotoFindingField) || !inRange(photo)) continue;
    const readText = clean(read, READ_MAX);
    const valueText = clean(value, VALUE_MAX);
    if (!readText || !valueText || EMAIL.test(readText) || PHONE.test(readText)) continue;
    out.push({ field: field as PhotoFindingField, photo, kind: kinds[photo], read: readText, value: valueText });
  }
  return { kinds, findings: out };
}
