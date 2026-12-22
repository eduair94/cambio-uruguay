// El contenido de un PDF subido por un desconocido, con topes: páginas, píxeles, memoria y tiempo.
import path from "node:path";
import { Worker } from "node:worker_threads";

export interface PdfItem {
  text: string;
  x: number;
  y: number;
  width: number;
}

export interface PdfPage {
  text: string;
  items: PdfItem[];
  /** Rectángulos rellenos: [x0, y0, x1, y1]. */
  rects: Array<[number, number, number, number]>;
  /** El JPEG de una página escaneada; `null` si la página tiene texto. */
  image: Uint8Array | null;
}

export interface PdfWorkerInput {
  bytes: Uint8Array;
  maxPages: number;
  maxImagePixels: number;
  imageLongSide: number;
}

export type PdfError = "encrypted" | "corrupt" | "timeout";

/** Una factura de UTE son una o dos páginas: lo que sigue no se abre. */
export const PDF_MAX_PAGES = 3;
export const PDF_TIMEOUT_MS = 8_000;
/** Un A4 a 400 ppp son 15 millones de píxeles. */
const MAX_IMAGE_PIXELS = 20_000_000;
const IMAGE_LONG_SIDE = 2_000;
const WORKER_MEMORY_MB = 256;

export const isPdf = (data: Buffer): boolean => data.subarray(0, 5).toString("latin1") === "%PDF-";

/** `dist/` lleva el .js; los tests y `npm run dev` corren el .ts, que Node carga quitándole los tipos. */
function startWorker(input: PdfWorkerInput): Worker {
  const typescript = __filename.endsWith(".ts");
  return new Worker(path.join(__dirname, `pdfWorker.${typescript ? "ts" : "js"}`), {
    workerData: input,
    // Sin las opciones del proceso padre (ts-node, vitest): el hilo sólo necesita Node.
    execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: WORKER_MEMORY_MB },
    // Lo que pdf.js quiera escribir no llega a los registros: puede citar el documento.
    stdout: true,
    stderr: true,
  });
}

/** Las primeras páginas del PDF, o por qué no se pudo. Nunca lanza. */
export async function readPdf(
  data: Buffer,
  timeoutMs = PDF_TIMEOUT_MS
): Promise<{ pages: PdfPage[] } | { error: PdfError }> {
  const worker = startWorker({
    bytes: new Uint8Array(data),
    maxPages: PDF_MAX_PAGES,
    maxImagePixels: MAX_IMAGE_PIXELS,
    imageLongSide: IMAGE_LONG_SIDE,
  });
  let timer: NodeJS.Timeout;
  try {
    return await new Promise((resolve) => {
      timer = setTimeout(() => resolve({ error: "timeout" }), timeoutMs);
      worker.once("message", resolve);
      // Se quedó sin memoria o no arrancó.
      worker.once("error", () => resolve({ error: "corrupt" }));
      worker.once("exit", () => resolve({ error: "corrupt" }));
    });
  } finally {
    clearTimeout(timer!);
    void worker.terminate();
  }
}
