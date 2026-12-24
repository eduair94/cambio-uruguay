/**
 * The listaspam.com clearance: a `cf_clearance` cookie plus the User-Agent it was
 * issued to, on disk.
 *
 * Measured 2026-12-24: listaspam answers its Cloudflare challenge (403) to every
 * plain client, to FlareSolverr, to crawl4ai, to headless Chrome and to a fresh
 * Chrome on a datacenter address; the whole datacenter ASN of our proxy pools is
 * even hard-banned (`error code: 1005`). What passes is a **headed real Chrome on
 * a residential address**, and once the challenge is solved that same browser keeps
 * reading the site for as long as the cookie lives. So the jar is worth keeping:
 * it costs one solve and saves every read that follows.
 *
 * The jar is bound to the address and to the browser that solved it (and, in
 * practice, to its TLS fingerprint), which is why the reader goes out through the
 * browser too — see `browser.ts`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Cookie } from "puppeteer-core";

export const DEFAULT_CDP_URL = "http://127.0.0.1:19222";
export const CLEARANCE_TTL_MS = 20 * 60_000;

export interface ClearanceJar {
  userAgent: string;
  ip: string | null;
  savedAt: number;
  cookies: Cookie[];
}

export function clearanceFile(): string {
  return (
    process.env.LISTASPAM_COOKIES_FILE ||
    path.join(".scratch", "data", "listaspam", "clearance.json")
  );
}

export async function publicIp(): Promise<string | null> {
  try {
    const res = await fetch("https://api.ipify.org", {
      signal: AbortSignal.timeout(8_000),
    });
    return res.ok ? (await res.text()).trim() : null;
  } catch {
    return null;
  }
}

export async function loadJar(): Promise<ClearanceJar | null> {
  try {
    return JSON.parse(await readFile(clearanceFile(), "utf8")) as ClearanceJar;
  } catch {
    return null;
  }
}

export async function saveClearance(input: {
  userAgent: string;
  cookies: Cookie[];
}): Promise<ClearanceJar> {
  const jar: ClearanceJar = {
    ...input,
    ip: await publicIp(),
    savedAt: Date.now(),
  };
  await mkdir(path.dirname(clearanceFile()), { recursive: true });
  await writeFile(clearanceFile(), JSON.stringify(jar, null, 1), {
    mode: 0o600,
  });
  return jar;
}

export function cookieHeader(jar: ClearanceJar): string {
  return jar.cookies
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

/** A jar is only useful for the same address and the same browser build. */
export async function jarIsFresh(jar: ClearanceJar | null): Promise<boolean> {
  if (!jar) return false;
  if (!Array.isArray(jar.cookies) || !jar.cookies.length || !jar.userAgent)
    return false;
  if (Date.now() - jar.savedAt > CLEARANCE_TTL_MS) return false;
  const ip = await publicIp();
  return !ip || !jar.ip || ip === jar.ip;
}
