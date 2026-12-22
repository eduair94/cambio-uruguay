// De los archivos que subió la persona a una lectura: primero las reglas sobre el texto del PDF, que no
// mandan nada afuera; la IA, sólo si no alcanzan. No guarda, no cachea y no registra nada.
import { sniffImageMime } from "../anthropic";
import { readBillImages, readBillText } from "./ai";
import { parseUteBill } from "./parse";
import { isPdf, readPdf } from "./pdf";
import { emptyUteBillReading, type UteBillReading } from "./reading";

export const BILL_MAX_FILES = 3;
export const BILL_MAX_BYTES = 5_000_000;

/** `unavailable`: la IA hoy no puede (sin crédito, caída, tope del día). `unreadable`: el archivo no se abre. */
export type UteBillStatus = "ok" | "unavailable" | "unreadable";

export interface UteBillResult {
  status: UteBillStatus;
  /** Quién la leyó: las reglas o Claude. */
  source: "text" | "ai" | null;
  reading: UteBillReading;
}

export interface ReadDeps {
  /** Cuenta una lectura con IA contra el tope del día. */
  takeAiRead: () => Promise<boolean>;
}

/** Un PDF solo, o hasta tres imágenes: lo que sea que diga el nombre, mandan los bytes. */
export function billFilesError(files: Buffer[]): "count" | "size" | "type" | null {
  if (!files.length || files.length > BILL_MAX_FILES) return "count";
  if (files.some((file) => file.length > BILL_MAX_BYTES)) return "size";
  if (files.some(isPdf)) return files.length === 1 ? null : "count";
  return files.every((file) => sniffImageMime(file)) ? null : "type";
}

/** Con tarifa, potencia y consumo hay para calcular, si además están las franjas y suman el total. */
function enough({ tariff, contractedKw, kwhTotal, kwhPeak, kwhFlat, kwhValley }: UteBillReading): boolean {
  if (!tariff || contractedKw === null || kwhTotal === null) return false;
  if (tariff === "simple") return true;
  if (kwhPeak === null || kwhFlat === null || (tariff === "triple" && kwhValley === null)) return false;
  return Math.abs(kwhPeak + kwhFlat + (kwhValley ?? 0) - kwhTotal) <= Math.max(2, kwhTotal * 0.01);
}

/** Lo que leyeron las reglas, con los huecos completados por la IA. */
function complete(parsed: UteBillReading, ai: UteBillReading): UteBillReading {
  const filled = Object.fromEntries(
    Object.entries(ai).map(([key, value]) => [key, parsed[key as keyof UteBillReading] ?? value])
  );
  return { ...ai, ...filled, monthlyKwh: parsed.monthlyKwh.length ? parsed.monthlyKwh : ai.monthlyKwh };
}

const hasAny = (reading: UteBillReading): boolean =>
  Object.values(reading).some((value) => (Array.isArray(value) ? value.length > 0 : value !== null));

export async function readUteBill(files: Buffer[], deps: ReadDeps): Promise<UteBillResult> {
  let parsed = emptyUteBillReading();
  let ask = () => readBillImages(files);
  if (isPdf(files[0]!)) {
    const pdf = await readPdf(files[0]!);
    if ("error" in pdf) return { status: "unreadable", source: null, reading: parsed };
    parsed = parseUteBill(pdf.pages);
    if (enough(parsed)) return { status: "ok", source: "text", reading: parsed };
    const scans = pdf.pages.flatMap((page) => (page.image ? [Buffer.from(page.image)] : []));
    const text = pdf.pages.map((page) => page.text).join("\n");
    if (scans.length) ask = () => readBillImages(scans);
    else if (text.trim()) ask = () => readBillText(text);
    else return { status: "unreadable", source: null, reading: parsed };
  }
  const ai = (await deps.takeAiRead()) ? await ask() : null;
  // Sin IA queda lo que hayan leído las reglas, y la persona completa el resto.
  if (!ai) return { status: "unavailable", source: hasAny(parsed) ? "text" : null, reading: parsed };
  return { status: "ok", source: "ai", reading: complete(parsed, ai) };
}
