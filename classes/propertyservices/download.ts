import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { SERVICE_MAX_BYTES, SERVICE_SOURCE } from "./types";

const TRANSIENT_STATUS = new Set([429, 500, 502, 503, 504]);
// A longer server-requested pause defers this run rather than retrying too early.
function retryDelay(header: string | null, attempt: number): number | null {
  const backoff = 1500 * 2 ** attempt;
  const value = header?.trim() || "";
  const date = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*[, ]/i.test(value) ? Date.parse(value) : NaN;
  const requested = /^\d+$/.test(value) ? Number(value) * 1000 : Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
  return requested > 60_000 ? null : Math.max(backoff, requested);
}

const confined = (value: string) => {
  const path = resolve(value), root = resolve(process.cwd());
  if (!path.startsWith(root + require("node:path").sep)) throw new Error("OSM file must stay inside this worktree");
  return path;
};
export async function sourceFileHash(file: string): Promise<string> {
  confined(file);
  const size = (await stat(file)).size;
  if (size < 1_000_000 || size > SERVICE_MAX_BYTES) throw new Error("Invalid OSM source size");
  const expected = (await readFile(`${file}.md5`, "utf8")).match(/^[a-f0-9]{32}\b/i)?.[0].toLowerCase();
  if (!expected) throw new Error("The source file requires its official adjacent .md5 checksum");
  const hash = createHash("sha256"), md5 = createHash("md5");
  for await (const chunk of createReadStream(file)) { hash.update(chunk); md5.update(chunk); }
  if (md5.digest("hex") !== expected) throw new Error("OSM local source checksum mismatch");
  return hash.digest("hex");
}
/** One fixed official source. No arbitrary URL or redirects to unrelated hosts. */
export async function downloadServicePbf(): Promise<{ file: string; sourceSha256: string; fetchedAt: string }> {
  const directory = confined(join(process.cwd(), ".sdd-property-services-source"));
  await mkdir(directory, { recursive: true });
  const file = join(directory, `uruguay-${process.pid}-${Date.now()}.osm.pbf`);
  const controller = new AbortController();
  const deadline = Date.now() + 5 * 60_000;
  const budgetError = () => new Error("Geofabrik download time budget exceeded");
  const timer = setTimeout(() => controller.abort(budgetError()), 5 * 60_000);
  try {
    const headers = { "User-Agent": "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/acerca)" };
    const assertBudget = () => {
      if (controller.signal.aborted || Date.now() >= deadline) throw budgetError();
    };
    async function pause(delay: number): Promise<void> {
      assertBudget();
      if (delay >= deadline - Date.now()) throw budgetError();
      await new Promise<void>((done, fail) => {
        const stop = () => { clearTimeout(wait); controller.signal.removeEventListener("abort", stop); fail(budgetError()); };
        const wait = setTimeout(() => {
          controller.signal.removeEventListener("abort", stop);
          try { assertBudget(); done(); } catch (error) { fail(error); }
        }, delay);
        controller.signal.addEventListener("abort", stop, { once: true });
      });
    }
    async function request(url: string): Promise<Response> {
      const visited = new Set<string>();
      for (let redirects = 0; ; redirects++) {
        const target = new URL(url);
        // Since December 2026 Geofabrik answers some hops with a Location on plain `http://` of its
        // own host (CAMBIO-URUGUAY-BACKEND-1S, 2026-12-06). Only that exact host on the default
        // port is upgraded back to TLS; the allowlist below still decides the rest, and nothing is
        // ever requested over plain HTTP.
        if (redirects > 0 && target.protocol === "http:" && target.hostname === "download.geofabrik.de" && !target.port) {
          target.protocol = "https:";
        }
        if (target.origin !== "https://download.geofabrik.de" || target.username || target.password ||
          target.href.includes("?") || target.href.includes("#") ||
          // Both layouts are official: the country file at the top of `/south-america/` (until
          // November 2026, now a 301) and inside its own `/south-america/uruguay/` folder (since
          // then). Only that folder and only Uruguay's own file names: another country never passes.
          !/^\/south-america\/(?:uruguay\/)?uruguay-(?:latest|\d{6})\.osm\.pbf(?:\.md5)?$/.test(target.pathname)) {
          // Name where it went (origin + path only: never credentials, query or fragment), or
          // the next weekly failure is as undiagnosable as CAMBIO-URUGUAY-BACKEND-1S was.
          const where = `${target.protocol}//${target.host}${target.pathname}`.replace(/[^\x21-\x7e]/g, "").slice(0, 160);
          throw new Error(`Geofabrik redirect destination is not an official Uruguay extract: ${where}`);
        }
        if (visited.has(target.href)) throw new Error("Geofabrik redirect loop");
        visited.add(target.href);
        let response: Response;
        for (let attempt = 0; ; attempt++) {
          assertBudget();
          try {
            response = await fetch(target.href, { headers, signal: controller.signal, redirect: "manual" });
          } catch (error) {
            if (attempt >= 2 || controller.signal.aborted) throw error;
            await pause(1500 * 2 ** attempt);
            continue;
          }
          if (!TRANSIENT_STATUS.has(response.status) || attempt >= 2) break;
          const delay = retryDelay(response.headers.get("retry-after"), attempt);
          await response.body?.cancel();
          if (delay === null) break;
          await pause(delay);
        }
        if (![301, 302, 303, 307, 308].includes(response.status)) {
          if (!response.ok) await response.body?.cancel();
          return response;
        }
        const location = response.headers.get("location");
        // Release every redirect body, including rejected destinations, before another request.
        await response.body?.cancel();
        if (!location || redirects >= 2) throw new Error("Geofabrik redirect limit or missing destination");
        url = new URL(location, target).href;
      }
    }
    const check = await request(`${SERVICE_SOURCE}.md5`);
    if (!check.ok) throw new Error(`Geofabrik checksum status ${check.status}`);
    const checksum = (await check.text()).match(/^[a-f0-9]{32}\b/i)?.[0].toLowerCase();
    if (!checksum) throw new Error("Geofabrik checksum missing");
    const response = await request(SERVICE_SOURCE);
    if (!response.ok || !response.body) throw new Error(`Geofabrik download status ${response.status}`);
    if (Number(response.headers.get("content-length")) > SERVICE_MAX_BYTES) throw new Error("OSM download exceeds size budget");
    let bytes = 0;
    const sha = createHash("sha256"), md5 = createHash("md5");
    const bound = new Transform({ transform(chunk, _encoding, callback) {
      bytes += chunk.length;
      if (bytes > SERVICE_MAX_BYTES) return callback(new Error("OSM download exceeds size budget"));
      sha.update(chunk); md5.update(chunk); callback(null, chunk);
    } });
    await pipeline(Readable.fromWeb(response.body as any), bound, createWriteStream(file), { signal: controller.signal });
    if (bytes < 1_000_000 || md5.digest("hex") !== checksum) throw new Error("OSM checksum/size mismatch; active data retained");
    return { file, sourceSha256: sha.digest("hex"), fetchedAt: new Date().toISOString() };
  } catch (error) { await rm(file, { force: true }); throw error; }
  finally { clearTimeout(timer); }
}
