// Bajar un video y sacarle cuadros, con el ffmpeg del sistema (/usr/local/bin/ffmpeg en el VPS,
// verificado 2026-12-01). Nada de esto se guarda: el video y los cuadros viven en un directorio
// temporal que se borra al terminar el video, pase lo que pase.
//
// Dos usos de los cuadros:
//  - HOJAS: un cuadro cada `everySec` segundos, en grilla de `cols`×`rows`, para que el modelo vea
//    el video entero en ~25 imágenes en vez de 125 (un video de 4 minutos cada 2 s).
//  - CUADROS SUELTOS a un segundo dado, más grandes, para comparar contra las fotos de un aviso.
import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TIKTOK_HEADERS } from "../rentals/sources/tiktok/page";

export const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

/** Un video del segmento pesa 5-6 MB; 80 MB es otra cosa y no se baja. */
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;

export interface SheetLayout {
  everySec: number;
  cols: number;
  rows: number;
  /** Ancho de cada celda en px. */
  cellWidth: number;
}

export const DEFAULT_LAYOUT: SheetLayout = { everySec: 2, cols: 3, rows: 2, cellWidth: 400 };

/** Segundo del video que muestra la celda `cell` (orden de lectura) de la hoja `sheet`. */
export function cellSecond(layout: SheetLayout, sheet: number, cell: number): number {
  return (sheet * layout.cols * layout.rows + cell) * layout.everySec;
}

function run(cmd: string, args: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise(resolve => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", chunk => { if (stdout.length < 100_000) stdout += String(chunk); });
    child.stderr.on("data", chunk => { if (stderr.length < 20_000) stderr += String(chunk); });
    child.on("error", error => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: stderr + String(error) }); });
    child.on("close", code => { clearTimeout(timer); resolve({ code: code ?? -1, stdout, stderr }); });
  });
}

export async function ffmpegAvailable(): Promise<boolean> {
  return (await run(FFMPEG, ["-version"], 15_000)).code === 0;
}

export async function withTempDir<T>(work: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "rental-reactions-"));
  try {
    return await work(dir);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/**
 * El archivo del video, o null. Un playAddr vencido contesta 403: es "no se pudo", no un error del
 * job. `cookie`: el `playAddr` de la PÁGINA del video exige las cookies que esa página puso (el de la
 * inserción del creador no; ver classes/tiktok/detail.ts).
 */
export async function downloadVideo(playAddr: string, dest: string, fetchImpl: typeof fetch = fetch, cookie?: string | null): Promise<boolean> {
  try {
    const response = await fetchImpl(playAddr, {
      headers: {
        "user-agent": TIKTOK_HEADERS["user-agent"]!,
        referer: "https://www.tiktok.com/",
        ...(cookie ? { cookie } : {}),
      },
      redirect: "follow",
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) return false;
    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_VIDEO_BYTES) return false;
    const data = Buffer.from(await response.arrayBuffer());
    if (data.length < 50_000 || data.length > MAX_VIDEO_BYTES) return false;
    await writeFile(dest, data);
    return true;
  } catch {
    return false;
  }
}

export async function videoDuration(file: string): Promise<number | null> {
  const out = await run(FFPROBE, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], 30_000);
  const seconds = Number(out.stdout.trim());
  return out.code === 0 && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

/** Las hojas, en orden. La última puede tener celdas vacías (negras). */
export async function extractSheets(file: string, dir: string, layout: SheetLayout = DEFAULT_LAYOUT): Promise<Buffer[]> {
  const pattern = join(dir, "sheet_%03d.jpg");
  const filter = `fps=1/${layout.everySec},scale=${layout.cellWidth}:-2,tile=${layout.cols}x${layout.rows}`;
  const out = await run(FFMPEG, ["-v", "error", "-y", "-i", file, "-vf", filter, "-q:v", "4", pattern], 180_000);
  if (out.code !== 0) return [];
  const names = (await readdir(dir)).filter(name => /^sheet_\d+\.jpg$/.test(name)).sort();
  return Promise.all(names.map(name => readFile(join(dir, name))));
}

/**
 * El audio del video, mono a 16 kHz en MP3 (lo que pide un modelo de voz: ~0,4 MB por minuto, así
 * que 30 minutos entran holgados en los 25 MB de la API de OpenAI). null si ffmpeg no pudo o el video
 * no tiene audio.
 */
export async function extractAudio(file: string, dir: string): Promise<string | null> {
  const out = join(dir, "audio.mp3");
  const result = await run(FFMPEG, ["-v", "error", "-y", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", out], 180_000);
  if (result.code !== 0) return null;
  try {
    return (await stat(out)).size > 1_000 ? out : null;
  } catch {
    return null;
  }
}

/** Un cuadro a `second`, `width` px de ancho; null si ffmpeg no pudo. */
export async function extractFrame(file: string, dir: string, second: number, width = 540): Promise<Buffer | null> {
  const dest = join(dir, `frame_${Math.round(second * 10)}.jpg`);
  const out = await run(
    FFMPEG,
    ["-v", "error", "-y", "-ss", String(Math.max(0, second)), "-i", file, "-frames:v", "1", "-vf", `scale=${width}:-2`, "-q:v", "3", dest],
    60_000,
  );
  if (out.code !== 0) return null;
  try {
    return await readFile(dest);
  } catch {
    return null;
  }
}
