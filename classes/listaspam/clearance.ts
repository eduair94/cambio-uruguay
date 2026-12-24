/**
 * Cloudflare clearance for listaspam.com.
 *
 * Measured 2026-12-24: listaspam answers its challenge sheet (HTTP 403,
 * `Cf-Mitigated: challenge`, the branded "¡Hola! Completa el captcha") to every
 * plain HTTP client and even to FlareSolverr, from the VPS and through the
 * proxy in `proxy.txt`. Headless Chrome loses too. What works is a *headed* real
 * Chrome on a residential address: it is the only thing Cloudflare accepts here,
 * and CF binds `cf_clearance` to that address and the User-Agent.
 *
 * So: solve once in that browser, keep the jar on disk, and let the daily work
 * spend plain HTTP until the clearance dies (about half an hour) or the public
 * address changes. When it dies, solve again.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser, Cookie, Page } from "puppeteer-core";

export const DEFAULT_CDP_URL = "http://127.0.0.1:19222";
export const CLEARANCE_TTL_MS = 20 * 60_000;
const SOLVE_TIMEOUT_MS = 150_000;

const CHALLENGE_TITLE =
  /just a moment|un momento|attention required|stuck looping|verifica que eres humano|listaspam security/i;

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

function cdpUrl(): string {
  return process.env.LISTASPAM_CDP_URL || DEFAULT_CDP_URL;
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

async function saveJar(jar: ClearanceJar): Promise<void> {
  await mkdir(path.dirname(clearanceFile()), { recursive: true });
  await writeFile(clearanceFile(), JSON.stringify(jar, null, 1));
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

/**
 * Click the Turnstile checkbox when Cloudflare decides the challenge is
 * interactive. The widget lives in a cross-origin frame, so the click goes at
 * page coordinates taken from that frame's box (the checkbox sits top-left).
 */
async function clickTurnstile(page: Page): Promise<void> {
  try {
    const frame = page
      .frames()
      .find((item) => item.url().includes("challenges.cloudflare.com"));
    if (!frame) return;
    const box = await (await frame.frameElement())?.boundingBox();
    if (!box) return;
    await page.mouse.move(box.x - 40, box.y - 20, { steps: 6 });
    await page.mouse.move(box.x + 18, box.y + 18, { steps: 3 });
    await page.mouse.down();
    await new Promise((resolve) => setTimeout(resolve, 90));
    await page.mouse.up();
  } catch {
    // a re-rendered widget is not an error
  }
}

async function solve(): Promise<ClearanceJar> {
  const puppeteer = (await import("puppeteer-core")).default;
  let browser: Browser | null = null;
  try {
    browser = await puppeteer.connect({
      browserURL: cdpUrl(),
      defaultViewport: null,
    });
  } catch (error) {
    throw new Error(
      `no pude conectar al Chrome de LISTASPAM_CDP_URL=${cdpUrl()}: ${(error as Error).message}`,
    );
  }

  const page = await browser.newPage();
  try {
    // A background tab is frozen by Chrome (no rAF, throttled timers) and the
    // challenge never finishes in it.
    await page.bringToFront();
    await page.setViewport({ width: 1280, height: 900 });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      Object.defineProperty(navigator, "languages", {
        get: () => ["es-UY", "es", "en"],
      });
    });

    const deadline = Date.now() + SOLVE_TIMEOUT_MS;
    let title = "";
    while (Date.now() < deadline) {
      await page.bringToFront().catch(() => undefined);
      await page
        .goto("https://www.listaspam.com/", {
          waitUntil: "domcontentloaded",
          timeout: 60_000,
        })
        .catch(() => null);
      // Reloading on a short timer restarts the challenge; one pass gets 40s.
      for (let tick = 0; tick < 20; tick++) {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        title = await page.title().catch(() => "");
        const body = await page
          .evaluate(() => document.body?.innerText.length || 0)
          .catch(() => 0);
        // The title is momentarily empty while the real page paints, so the
        // body size decides and the title only vetoes.
        // When Cloudflare asks for interaction, the widget is drawn and a real
        // click on it is what unblocks it.
        // Late only: clicking while it is still auto-solving restarts the widget.
        if (tick === 12 || tick === 19) await clickTurnstile(page);
        if (body > 1_500 && !CHALLENGE_TITLE.test(title)) {
          const cookies = (
            await page.cookies("https://www.listaspam.com/")
          ).filter((cookie) => cookie.name === "cf_clearance");
          if (!cookies.length)
            throw new Error(
              "la página cargó sin desafío pero no dejó cf_clearance",
            );
          const jar: ClearanceJar = {
            userAgent: await page.evaluate(() => navigator.userAgent),
            ip: await publicIp(),
            savedAt: Date.now(),
            cookies,
          };
          await saveJar(jar);
          return jar;
        }
      }
    }
    throw new Error(
      `listaspam.com no soltó el desafío en ${SOLVE_TIMEOUT_MS / 1000}s (último título: "${title}")`,
    );
  } finally {
    await page.close().catch(() => undefined);
    await browser.disconnect();
  }
}

let inFlight: Promise<ClearanceJar> | null = null;

/** One solve at a time, shared by every caller waiting on it. */
export function solveClearance(): Promise<ClearanceJar> {
  if (!inFlight) {
    inFlight = solve().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
