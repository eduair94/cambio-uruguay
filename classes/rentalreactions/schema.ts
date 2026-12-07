// Las dos preguntas al modelo. La primera LEE el video (qué avisos muestra y qué dice de cada uno);
// la segunda COMPARA cuadros del video con las fotos de un aviso del directorio. Ninguna respuesta se
// publica tal cual: de la primera sale la lista de candidatos (classes/rentalreactions/match.ts) y de
// la segunda sólo un "mismo" vincula.
import type { SheetLayout } from "./video";

export const READ_SCHEMA_VERSION = 1;

export const READ_SYSTEM = [
  "Mirás videos de un canal uruguayo que comenta avisos de alquiler reales de Montevideo.",
  "En cada video la persona del canal aparece abajo o al costado y arriba muestra, uno detrás de otro, avisos de alquiler: videos de inmobiliarias, capturas de portales o fotos.",
  "Mientras muestra un aviso suele superponer una etiqueta propia con barrio, dormitorios y precio (por ejemplo «CENTRO / 1 DORM · $21.000 + $1.800 GC · $22.800»).",
  "Tu trabajo es listar los avisos que el video muestra, en orden, con lo que se lee en pantalla. Nunca inventes un dato: si no se lee, va null.",
].join(" ");

export function readPrompt(layout: SheetLayout, sheets: number, durationSec: number): string {
  const perSheet = layout.cols * layout.rows;
  return [
    `Las ${sheets} imágenes son hojas de contacto de un video de ${Math.round(durationSec)} segundos, en orden.`,
    `Cada hoja tiene ${layout.cols} columnas y ${layout.rows} filas de cuadros; las celdas se numeran 0 a ${perSheet - 1} en orden de lectura (izquierda a derecha, arriba a abajo).`,
    `Hay un cuadro cada ${layout.everySec} segundos: la hoja h (desde 0), celda c, es el segundo (h×${perSheet}+c)×${layout.everySec}.`,
    "",
    "Listá CADA aviso de alquiler distinto que el video muestra (un aviso = un inmueble). Para cada uno:",
    "- firstSheet/firstCell y lastSheet/lastCell: el primer y el último cuadro donde se ve ese aviso.",
    "- overlayText: la etiqueta que superpone el canal, copiada tal cual; \"\" si no hay.",
    "- neighborhood: el barrio de la etiqueta o del aviso; bedrooms: dormitorios (0 = monoambiente); price: alquiler mensual en números enteros, sin gastos comunes; commonExpenses: gastos comunes (GC) si se leen; currency: UYU para $ o pesos, USD para U$S o dólares.",
    "- listingText: el texto del AVISO ORIGINAL que se lee en pantalla (título, dirección, esquina, nombre de la inmobiliaria o de la cuenta, portal), sin teléfonos ni correos. Máximo 300 caracteres.",
    "- propertyCells: hasta 4 cuadros {sheet, cell} donde el INMUEBLE se ve bien (ambientes, fachada), lo más distintos entre sí, evitando cuadros tapados por la persona o por texto.",
    "Si un mismo aviso aparece en dos tramos separados, es un solo aviso. Si el video no muestra avisos de alquiler, devolvé listings vacío.",
  ].join("\n");
}

const nullableInt = { type: "integer", nullable: true };
const cellRef = {
  type: "object",
  additionalProperties: false,
  required: ["sheet", "cell"],
  properties: { sheet: { type: "integer" }, cell: { type: "integer" } },
};

export const READ_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["listings"],
  properties: {
    listings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "firstSheet", "firstCell", "lastSheet", "lastCell", "overlayText", "neighborhood",
          "bedrooms", "price", "commonExpenses", "currency", "listingText", "propertyCells",
        ],
        properties: {
          firstSheet: { type: "integer" },
          firstCell: { type: "integer" },
          lastSheet: { type: "integer" },
          lastCell: { type: "integer" },
          overlayText: { type: "string" },
          neighborhood: { type: "string", nullable: true },
          bedrooms: nullableInt,
          price: nullableInt,
          commonExpenses: nullableInt,
          currency: { type: "string", enum: ["UYU", "USD"], nullable: true },
          listingText: { type: "string" },
          propertyCells: { type: "array", items: cellRef },
        },
      },
    },
  },
};

export const COMPARE_SYSTEM = [
  "Comparás inmuebles. Te dan cuadros de un video y fotos de un aviso de alquiler, y decidís si muestran EL MISMO inmueble.",
  "«mismo» sólo si ves al menos un detalle concreto que coincide y que no es genérico: la misma ventana con la misma reja, la misma mesada, el mismo piso con la misma veta, los mismos muebles en el mismo lugar, la misma fachada.",
  "Paredes blancas, un piso de madera cualquiera o un baño típico no alcanzan. Ante la duda, «no_se».",
].join(" ");

export function comparePrompt(frames: number, photos: number): string {
  return [
    `Las primeras ${frames} imágenes son cuadros del video (puede verse a la persona del canal o texto superpuesto: ignoralos).`,
    `Las ${photos} siguientes son fotos de UN aviso de alquiler.`,
    "¿Muestran el mismo inmueble? verdict: «mismo», «distinto» o «no_se». reason: en una frase, el detalle que lo decide.",
  ].join("\n");
}

export const COMPARE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "reason"],
  properties: {
    verdict: { type: "string", enum: ["mismo", "distinto", "no_se"] },
    reason: { type: "string" },
  },
};

export type CompareVerdict = "mismo" | "distinto" | "no_se";

// La CONFIRMACIÓN, con un modelo más fuerte y sólo sobre los «mismo» de la primera pasada. Medido el
// 2026-12-01: Haiku dijo «mismo» de un monoambiente con mesada de granito rojo y muebles oscuros
// («Uruguay y Ejido») contra un depto vacío de pinotea en Avenida Uruguay 1838, por «el mismo piso de
// madera y la misma puerta» — exactamente lo genérico que su prompt prohíbe. Acá cada detalle tiene
// que estar ubicado en un cuadro Y en una foto, y hacen falta dos.
export const CONFIRM_SYSTEM = [
  "Sos perito en identificar inmuebles por fotos. Te dan cuadros de un video y fotos de un aviso de alquiler.",
  "Tenés que decidir si son EL MISMO inmueble, y equivocarte diciendo «mismo» es mucho peor que decir «no_se».",
  "Un detalle sólo cuenta si es DISTINTIVO (no lo tendría otro departamento cualquiera de Montevideo) y lo ves en un cuadro y en una foto concretos:",
  "la misma mesada con la misma piedra, los mismos azulejos con el mismo dibujo, la misma reja o ventana con la misma vista, el mismo mueble en el mismo lugar, la misma fachada.",
  "NO cuentan: paredes blancas, piso de madera o parquet, puertas de madera, aire acondicionado, un baño típico, luz, tamaño.",
  "Si algo que se ve claramente en el video no está en el aviso, o al revés, en un ambiente que ambos muestran, es «distinto».",
].join(" ");

export function confirmPrompt(frames: number, photos: number): string {
  return [
    `Imágenes 1 a ${frames}: cuadros del video (ignorá a la persona del canal y el texto superpuesto).`,
    `Imágenes ${frames + 1} a ${frames + photos}: fotos del aviso.`,
    "details: cada detalle distintivo que COINCIDE, con el número de cuadro (frame, 1 a " + frames + ") y de foto (photo, " + (frames + 1) + " a " + (frames + photos) + ") donde se ve.",
    "conflicts: lo que se ve claramente en uno y contradice al otro.",
    "verdict: «mismo» sólo con al menos dos detalles distintivos y ningún conflicto; «distinto» si hay conflictos; si no, «no_se».",
  ].join("\n");
}

export const CONFIRM_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["details", "conflicts", "verdict"],
  properties: {
    details: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["what", "frame", "photo"],
        properties: { what: { type: "string" }, frame: { type: "integer" }, photo: { type: "integer" } },
      },
    },
    conflicts: { type: "array", items: { type: "string" } },
    verdict: { type: "string", enum: ["mismo", "distinto", "no_se"] },
  },
};

export interface ConfirmAnswer {
  details: Array<{ what: string; frame: number; photo: number }>;
  conflicts: string[];
  verdict: CompareVerdict;
}

/** «mismo» sólo si el modelo lo sostiene con dos detalles bien ubicados y ningún conflicto. */
export function confirmed(answer: ConfirmAnswer | null | undefined, frames: number, photos: number): boolean {
  if (!answer || answer.verdict !== "mismo") return false;
  if (Array.isArray(answer.conflicts) && answer.conflicts.some(item => String(item || "").trim())) return false;
  const placed = (Array.isArray(answer.details) ? answer.details : []).filter(
    item =>
      String(item?.what || "").trim().length >= 8 &&
      Number.isInteger(item?.frame) && item.frame >= 1 && item.frame <= frames &&
      Number.isInteger(item?.photo) && item.photo > frames && item.photo <= frames + photos,
  );
  return placed.length >= 2;
}

export interface RawListing {
  firstSheet: number;
  firstCell: number;
  lastSheet: number;
  lastCell: number;
  overlayText: string;
  neighborhood: string | null;
  bedrooms: number | null;
  price: number | null;
  commonExpenses: number | null;
  currency: "UYU" | "USD" | null;
  listingText: string;
  propertyCells: Array<{ sheet: number; cell: number }>;
}
