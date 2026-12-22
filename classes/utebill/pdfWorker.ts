// Abre el PDF de una factura en un hilo aparte (lo lanza `pdf.ts`), para que un archivo armado para
// colgar pdf.js se pueda cortar por tiempo y por memoria sin parar la API.
//
// Devuelve lo que hay dibujado, sin interpretarlo: el texto con su lugar, los rectángulos rellenos
// (las barras del gráfico de consumos son vectoriales) y, si una página es un escaneo, su imagen.
//
// Sólo importa paquetes, nunca archivos del repo: en los tests Node lo carga como .ts.
import { parentPort, workerData } from "node:worker_threads";
import jpeg from "jpeg-js";
import { getDocumentProxy, getResolvedPDFJS } from "unpdf";
import type { PdfPage, PdfWorkerInput } from "./pdf";

const { bytes, maxPages, maxImagePixels, imageLongSide } = workerData as PdfWorkerInput;
/** Con menos texto que esto la página es una foto o un escaneo. */
const TEXT_MIN_CHARS = 80;
/** Un logo o un código de barras no es una página escaneada. */
const SCAN_MIN_SIDE = 700;
const MAX_ITEMS = 4000;
/**
 * El texto sale de acá con topes porque `parse.ts` lo recorre con expresiones regulares en el hilo de la
 * API, donde nada lo corta: una sola línea de un millón de dígitos la trababa varios minutos. Un renglón
 * de la factura no llega a 200 caracteres.
 */
const MAX_LINE_CHARS = 400;
const MAX_TEXT_CHARS = 40_000;

const capText = (text: string): string =>
  text
    .slice(0, MAX_TEXT_CHARS)
    .split("\n")
    .map((line) => line.slice(0, MAX_LINE_CHARS))
    .join("\n");

type Raster = { width: number; height: number; kind?: number; data?: Uint8Array | Uint8ClampedArray };

/** El color de un píxel de los tres formatos en que pdf.js entrega una imagen. */
function pixelReader({
  data,
  width,
  height,
  kind,
}: Raster): ((x: number, y: number) => [number, number, number]) | null {
  if (!data) return null;
  if (kind === 1) {
    const stride = Math.ceil(width / 8);
    return (x, y) => {
      const on = (data[y * stride + (x >> 3)]! >> (7 - (x & 7))) & 1 ? 255 : 0;
      return [on, on, on];
    };
  }
  const channels = data.length / (width * height);
  if (channels !== 1 && channels !== 3 && channels !== 4) return null;
  return (x, y) => {
    const at = (y * width + x) * channels;
    return channels === 1 ? [data[at]!, data[at]!, data[at]!] : [data[at]!, data[at + 1]!, data[at + 2]!];
  };
}

/** La imagen achicada promediando píxeles (una letra chica sobrevive) y en JPEG. */
function toJpeg(image: Raster): Uint8Array | null {
  const read = pixelReader(image);
  if (!read) return null;
  const scale = Math.min(1, imageLongSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const out = Buffer.alloc(width * height * 4, 255);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * image.height) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * image.height) / height));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * image.width) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * image.width) / width));
      let [r, g, b] = [0, 0, 0];
      for (let sy = y0; sy < y1; sy++)
        for (let sx = x0; sx < x1; sx++) {
          const pixel = read(sx, sy);
          r += pixel[0];
          g += pixel[1];
          b += pixel[2];
        }
      const count = (y1 - y0) * (x1 - x0);
      out.set([r / count, g / count, b / count], (y * width + x) * 4);
    }
  }
  return jpeg.encode({ data: out, width, height }, 82).data;
}

async function readPage(pdf: any, number: number, OPS: Record<string, number>): Promise<PdfPage> {
  const page = await pdf.getPage(number);
  const content = await page.getTextContent();
  const items = (content.items as any[]).filter((item) => typeof item.str === "string").slice(0, MAX_ITEMS);
  const text = capText(items.map((item) => item.str + (item.hasEOL ? "\n" : "")).join(""));
  const operators = await page.getOperatorList();

  const rects: PdfPage["rects"] = [];
  let scan: Raster | null = null;
  const needsImage = text.replace(/\s/g, "").length < TEXT_MIN_CHARS;
  for (let i = 0; i < operators.fnArray.length; i++) {
    const args = operators.argsArray[i];
    if (operators.fnArray[i] === OPS.constructPath) {
      // [operación, trazos, [x0, y0, x1, y1]]
      const box = args?.[0] === OPS.fill ? args[2] : null;
      if (box?.length === 4 && rects.length < MAX_ITEMS) rects.push([box[0], box[1], box[2], box[3]]);
    } else if (needsImage && operators.fnArray[i] === OPS.paintImageXObject) {
      const key = String(args[0]);
      const objects = key.startsWith("g_") ? page.commonObjs : page.objs;
      const image = await new Promise<Raster | null>((resolve) => objects.get(key, resolve));
      if (!image?.data || Math.max(image.width, image.height) < SCAN_MIN_SIDE) continue;
      if (!scan || image.width * image.height > scan.width * scan.height) scan = image;
    }
  }
  return {
    text,
    items: items
      .filter((item) => item.str.trim())
      .map((item) => ({
        text: item.str.trim().slice(0, MAX_LINE_CHARS),
        x: item.transform[4],
        y: item.transform[5],
        width: item.width,
      })),
    rects,
    image: scan ? toJpeg(scan) : null,
  };
}

async function main() {
  const { OPS } = (await getResolvedPDFJS()) as any;
  const pdf = await getDocumentProxy(bytes, {
    verbosity: 0,
    maxImageSize: maxImagePixels,
    isOffscreenCanvasSupported: false,
  } as any);
  const pages: PdfPage[] = [];
  for (let number = 1; number <= Math.min(pdf.numPages, maxPages); number++)
    pages.push(await readPage(pdf, number, OPS));
  parentPort!.postMessage({ pages });
}

// El motivo es una palabra fija: el mensaje de pdf.js puede citar el archivo.
main().catch((error) =>
  parentPort!.postMessage({ error: error?.name === "PasswordException" ? "encrypted" : "corrupt" })
);
