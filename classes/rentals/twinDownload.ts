// Baja las fotos de una corrida de `sync_rental_twins.ts` sin pasarse con ningún servidor.
//
// No usa el ritmo de `net.ts` (una página cada 1,2 s por host): son imágenes de un CDN, y a ese ritmo
// una corrida leía unas 600 fotos por host, un mes de atraso. Acá van hasta tres a la vez por host,
// con una pausa entre una y otra; un navegador que abre un aviso pide seis a la vez.
import { sniffImageMime } from "../anthropic";
import { fetchBuffer, hostOf, sleep } from "./net";
import { photoPrint, smallPhotoUrl } from "./twinPhotos";
import type { PhotoOutcome } from "./twinStore";

const LANES = 3;
const PAUSE_MS = 250;
/**
 * Tantas fallas seguidas pueden ser el servidor o fotos borradas (InfoCasas contesta 403 por una que
 * no existe). Lo decide una foto que ya se leyó: si contesta, son las fotos y se sigue; si no, se deja
 * el servidor por esta corrida y esas fallas no se anotan.
 */
const HOST_DOWN_AFTER = 20;
const PROBES = 3;
const SAVE_EVERY = 200;
const SAVE_EVERY_MS = 30_000;

export interface DownloadOptions {
  deadline: number;
  save: (rows: PhotoOutcome[]) => Promise<void>;
  /** Fotos ya leídas y todavía publicadas, para saber si un servidor sigue contestando. */
  knownGood?: Iterable<string>;
  /** Para las pruebas. */
  fetchPhoto?: (url: string, onFailure: (reason: string) => void) => Promise<Buffer | null>;
  pauseMs?: number;
}

export interface HostResult { tried: number; read: number; unreadable: number; failed: number; down: boolean }

const fetchPhotoDefault: NonNullable<DownloadOptions["fetchPhoto"]> = (url, onFailure) =>
  fetchBuffer(smallPhotoUrl(url), { timeoutMs: 15_000, retries: 1, unthrottled: true, onFailure });

/** El servidor al que se le pide de verdad: la versión chica puede estar en otro que la publicada. */
const servedBy = (url: string): string => hostOf(smallPhotoUrl(url));

export async function downloadPrints(urls: readonly string[], options: DownloadOptions): Promise<Map<string, HostResult>> {
  const { deadline, save, knownGood = [], fetchPhoto = fetchPhotoDefault, pauseMs = PAUSE_MS } = options;
  const byHost = new Map<string, string[]>();
  for (const url of urls) {
    const list = byHost.get(servedBy(url));
    if (list) list.push(url);
    else byHost.set(servedBy(url), [url]);
  }

  // Tres al azar entre todas: tres fijas que un día se borran darían por caído a un servidor sano.
  const probes = new Map<string, { seen: number; urls: string[] }>();
  for (const url of knownGood) {
    const host = servedBy(url);
    if (!byHost.has(host)) continue;
    const sample = probes.get(host) ?? { seen: 0, urls: [] };
    probes.set(host, sample);
    const place = sample.urls.length < PROBES ? sample.urls.length : Math.floor(Math.random() * (sample.seen + 1));
    if (place < PROBES) sample.urls[place] = url;
    sample.seen++;
  }
  const answers = async (host: string, justRead: string): Promise<boolean> => {
    for (const url of [justRead, ...(probes.get(host)?.urls ?? [])].filter(Boolean)) {
      const data = await fetchPhoto(url, () => undefined);
      if (data && sniffImageMime(data)) return true;
    }
    return false;
  };

  // Se guarda por tandas y por tiempo: una corrida cortada pierde a lo sumo medio minuto.
  let pending: PhotoOutcome[] = [];
  let savedAt = Date.now();
  const flush = async (): Promise<void> => {
    const rows = pending;
    pending = [];
    savedAt = Date.now();
    if (rows.length) await save(rows);
  };

  const results = new Map<string, HostResult>();
  const readHost = async (host: string, list: readonly string[]): Promise<void> => {
    const result: HostResult = { tried: 0, read: 0, unreadable: 0, failed: 0, down: false };
    results.set(host, result);
    const failures: PhotoOutcome[] = [];
    let next = 0;
    let streak = 0;
    /** La mejor prueba de que contesta: una foto leída en esta misma corrida. */
    let justRead = "";
    let checking: Promise<void> | null = null;
    const check = async (): Promise<void> => {
      if (await answers(host, justRead)) streak = 0;
      else {
        result.down = true;
        failures.splice(failures.length - streak, streak);
      }
      checking = null;
    };
    const lane = async (): Promise<void> => {
      while (next < list.length && !result.down && Date.now() < deadline) {
        if (checking) await checking;
        if (result.down || next >= list.length) break;
        const url = list[next++]!;
        result.tried++;
        let reason = "";
        const data = await fetchPhoto(url, why => { reason = why; });
        const gone = /^HTTP (?:404|410)$/.test(reason);
        // Una página de error servida con 200 no es una foto: se reintenta, no queda como ilegible.
        if (gone || (data && sniffImageMime(data))) {
          streak = 0;
          const print = data ? (photoPrint(data) ?? "") : "";
          if (print) {
            result.read++;
            justRead = url;
          } else result.unreadable++;
          pending.push({ url, print });
        } else {
          result.failed++;
          if (!result.down) failures.push({ url });
          if (++streak >= HOST_DOWN_AFTER && !checking && !result.down) await (checking = check());
        }
        if (pending.length >= SAVE_EVERY || Date.now() - savedAt >= SAVE_EVERY_MS) await flush();
        if (pauseMs) await sleep(pauseMs);
      }
    };
    await Promise.all(Array.from({ length: LANES }, lane));
    pending.push(...failures);
  };
  await Promise.all([...byHost].map(([host, list]) => readHost(host, list)));
  await flush();
  return results;
}
