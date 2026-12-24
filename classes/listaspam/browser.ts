/**
 * The browser side of listaspam.com: one page over CDP that both solves the
 * Cloudflare challenge and reads the numbers.
 *
 * Reading through the browser is not optional on a server: measured 2026-12-24,
 * a `cf_clearance` obtained in a home Chrome is accepted from a home `curl` and
 * rejected (403) by the exact same request sent from a server through a tunnel to
 * that home, same IP, same User-Agent, same cookies — the difference is the TLS
 * fingerprint of the client. Going out with the client that solved the challenge
 * removes the variable, and the page is a 2.8 s navigation.
 */
import { spawn, ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "puppeteer-core";
import { DEFAULT_CDP_URL, saveClearance } from "./clearance";
import { looksLikeChallenge, CHALLENGE_TITLE } from "./parse";

const SOLVE_TIMEOUT_MS = Number(
  process.env.LISTASPAM_SOLVE_TIMEOUT_MS || 150_000,
);
const READ_TIMEOUT_MS = 45_000;
const IDLE_MS = 60_000;

let connection: Promise<{ browser: Browser; page: Page }> | null = null;
let ownChrome: ChildProcess | null = null;
let idleTimer: NodeJS.Timeout | null = null;

export function cdpUrl(): string {
  return process.env.LISTASPAM_CDP_URL || DEFAULT_CDP_URL;
}

/**
 * When the box itself has the good exit (or a proxy to it), the Chrome can live
 * here: LISTASPAM_CHROME=/opt/google/chrome/chrome. The profile and the proxy are
 * persisted so a clearance survives between runs.
 *
 * Launch flags measured 2026-12-24 under Xvfb: a real window, WebGL through
 * SwiftShader (Turnstile hangs without WebGL) and no QUIC (UDP is usually blocked
 * on a server, and the widget would wait on it forever).
 */
async function launchChrome(): Promise<void> {
  const binary = process.env.LISTASPAM_CHROME as string;
  const profile =
    process.env.LISTASPAM_PROFILE ||
    path.join(".scratch", "data", "listaspam", "profile");
  const port = Number(process.env.LISTASPAM_CDP_PORT || 9333);
  await mkdir(profile, { recursive: true });
  const args = [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-blink-features=AutomationControlled",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--disable-quic",
    "--window-size=1360,920",
    "--user-data-dir=" + path.resolve(profile),
    "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=" + port,
  ];
  if (process.env.LISTASPAM_PROXY)
    args.push("--proxy-server=" + process.env.LISTASPAM_PROXY);
  // A server has no display: the window is what beats the challenge, so it goes
  // inside Xvfb instead of going headless.
  const [command, prefix] = process.env.DISPLAY
    ? [binary, [] as string[]]
    : ["xvfb-run", ["-a", "--server-args=-screen 0 1360x920x24", binary]];
  ownChrome = spawn(command, [...prefix, ...args], {
    stdio: "ignore",
    detached: false,
  });
  ownChrome.on("exit", () => {
    ownChrome = null;
    connection = null;
  });
  for (let attempt = 0; attempt < 40; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (await reachable("http://127.0.0.1:" + port + "/json/version")) return;
  }
  throw new Error("el Chrome de LISTASPAM_CHROME no abrió el puerto de CDP");
}

async function reachable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1_000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function connect(): Promise<{ browser: Browser; page: Page }> {
  if (process.env.LISTASPAM_CHROME && !ownChrome) await launchChrome();
  const puppeteer = (await import("puppeteer-core")).default;
  let browser: Browser;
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
  // A background tab is frozen by Chrome (no rAF, throttled timers): neither the
  // challenge nor the lazy parts of the page progress in it.
  await page.bringToFront().catch(() => undefined);
  // Keep timers and rAF alive even if the window ends up behind another.
  const keepAlive = await page.createCDPSession();
  await keepAlive
    .send("Page.setWebLifecycleState", { state: "active" })
    .catch(() => undefined);
  await page.setViewport({ width: 1360, height: 920 }).catch(() => undefined);
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    Object.defineProperty(navigator, "languages", {
      get: () => ["es-UY", "es", "en"],
    });
  });
  // Runs of a killed process leave tabs behind and a browser full of them is a
  // frozen browser: ours are the only listaspam tabs, so they go.
  for (const other of await browser.pages()) {
    if (other !== page && /listaspam.com/.test(other.url()))
      await other.close().catch(() => undefined);
  }
  browser.on("disconnected", () => {
    connection = null;
  });
  return { browser, page };
}

async function session(): Promise<{ browser: Browser; page: Page }> {
  if (idleTimer) clearTimeout(idleTimer);
  if (!connection) connection = connect();
  try {
    const live = await connection;
    return live;
  } catch (error) {
    connection = null;
    throw error;
  }
}

function scheduleClose(): void {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => void closeBrowser(), IDLE_MS);
  idleTimer.unref?.();
}

export async function closeBrowser(): Promise<void> {
  const live = connection;
  connection = null;
  if (!live) return;
  try {
    const { browser, page } = await live;
    await page.close().catch(() => undefined);
    await browser.disconnect();
    if (ownChrome && process.env.LISTASPAM_KEEP_CHROME !== "1") {
      ownChrome.kill();
      ownChrome = null;
    }
  } catch {
    // nothing left to close
  }
}

async function clickWidget(page: Page): Promise<boolean> {
  try {
    const frame = page
      .frames()
      .find((item) => item.url().includes("challenges.cloudflare.com"));
    const box = frame
      ? await (await frame.frameElement())?.boundingBox()
      : null;
    // The widget lives in a closed shadow root, so `frames()` often misses it;
    // the sheet lays it out at a fixed, centred spot, so the fallback is that
    // same geometry read off the viewport.
    const width = await page.evaluate(() => window.innerWidth);
    const x = box ? box.x + 22 : width / 2 - 128;
    const y = box ? box.y + box.height / 2 : 285;
    await page.mouse.move(x - 60, y - 30, { steps: 8 });
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.down();
    await new Promise((resolve) =>
      setTimeout(resolve, 70 + Math.random() * 60),
    );
    await page.mouse.up();
    return true;
  } catch {
    return false;
  }
}

/** Wait until the page is the real site, then keep the clearance on disk. */
export async function solveInBrowser(): Promise<string> {
  const { page } = await session();
  const deadline = Date.now() + SOLVE_TIMEOUT_MS;
  let title = "";
  let attempt = 0;
  try {
    while (Date.now() < deadline) {
      attempt += 1;
      // A clearance the edge already forgot keeps it looping: from the third
      // attempt the site's cookies go, so the next pass is a clean one.
      if (attempt >= 3) {
        const stale = await page
          .cookies("https://www.listaspam.com/")
          .catch(() => []);
        if (stale.length)
          await page.deleteCookie(...stale).catch(() => undefined);
      }
      await page
        .goto("https://www.listaspam.com/", {
          waitUntil: "domcontentloaded",
          timeout: READ_TIMEOUT_MS,
        })
        .catch(() => null);
      // Reloading on a short timer restarts the challenge; one pass gets 40 s.
      for (let tick = 0; tick < 20 && Date.now() < deadline; tick++) {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        title = await page.title().catch(() => "");
        const body = await page
          .evaluate(() => document.body?.innerText.length || 0)
          .catch(() => 0);
        // The title is momentarily empty while the real page paints, so the body
        // size decides and the title only vetoes.
        if (body > 1_500 && !CHALLENGE_TITLE.test(title)) {
          const userAgent = await page.evaluate(() => navigator.userAgent);
          const cookies = (
            await page.cookies("https://www.listaspam.com/")
          ).filter((cookie) => cookie.name === "cf_clearance");
          if (!cookies.length)
            throw new Error(
              "la página cargó sin desafío pero no dejó cf_clearance",
            );
          await saveClearance({ userAgent, cookies });
          return title;
        }
        // Interactive Turnstile: clicking early restarts it, so only late.
        if (tick === 12 || tick === 19) await clickWidget(page);
      }
    }
    throw new Error(
      `listaspam.com no soltó el desafío en ${Math.round(SOLVE_TIMEOUT_MS / 1000)}s (intentos ${attempt}, último título "${title}")`,
    );
  } finally {
    scheduleClose();
  }
}

/** Navigate and return the HTML; `null` when the challenge came back instead. */
export async function readPage(url: string): Promise<string | null> {
  const { page } = await session();
  try {
    await page.bringToFront().catch(() => undefined);
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: READ_TIMEOUT_MS,
    });
    // The number data paints after the document; wait for its skeleton.
    await page
      .waitForFunction(
        () =>
          !!document.querySelector(".n_reports") ||
          /just a moment|un momento/i.test(document.title),
        { timeout: 15_000 },
      )
      .catch(() => undefined);
    const html = await page.content();
    return looksLikeChallenge(html) ? null : html;
  } finally {
    scheduleClose();
  }
}
