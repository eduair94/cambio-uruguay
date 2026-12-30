// The browser half of a Facebook reader, shared by every Marketplace job.
//
// It ATTACHES to the logged-in Chrome that pm2 `facebook_profile_browser` keeps alive on the 104
// box (CDP `:9224`; the trustpilot bridge on :9657 owns the same profile and only offers text
// search). It opens its own tabs, closes them, and disconnects without ever closing the browser:
// Chrome refuses a second instance on the same profile, so launching one would fight the lock.
// A login or checkpoint page ends the run — never retried, never "fixed" from here.
// The list readers (rentals, autos, retail) also take the profile lock (classes/facebook/lock.ts)
// for as long as they scroll, so two jobs never scroll the same session at once.
import type { Browser, HTTPResponse, Page } from "puppeteer-core";

/** Facebook stopped serving the session. `reason`: `login`, `checkpoint`, `ineligible` or `block-text:<pattern>`. */
export class FacebookSessionError extends Error {
  constructor(message: string, readonly reason: string = "login") {
    super(message);
  }
}

// The notices Facebook writes on an ordinary page when it throttles or restricts a session (ported
// from trustpilot's FacebookAgent, measured there on 2026-12-06). A redirect is not the only wall:
// «temporarily blocked» is shown in place, at the page's own URL.
const BLOCK_TEXT = [
  /temporalmente bloquead/i,
  /has ido demasiado r[aá]pido/i,
  /you(?:'|’)re temporarily blocked/i,
  /you(?:'|’)re going too fast/i,
  /it looks like you were misusing/i,
  /parece que hiciste un uso indebido/i,
  /tu cuenta (?:est[aá]|fue) (?:restringida|suspendida|inhabilitada)/i,
  /your account (?:has been|is) (?:restricted|suspended|disabled)/i,
  /confirma tu identidad|confirm your identity/i,
];

/**
 * Where Facebook sends an account it has taken Marketplace away from («Marketplace isn't available to
 * you»), with the session still valid everywhere else. Measured 2026-12-30: `backup-1` went from
 * «temporarily blocked» to this within an hour of readers that kept insisting.
 */
const MARKETPLACE_INELIGIBLE = /^\/marketplace\/ineligible(?:\/|$)/i;

/** Why Facebook stopped serving this session, or null. `url` is the final URL after redirects. */
export function facebookBlockReason(url: string, visibleText: string): string | null {
  let pathname = "";
  try {
    pathname = new URL(url).pathname;
  } catch {
    pathname = "";
  }
  if (/^\/(?:login(?:\.php)?|checkpoint)(?:[/?#]|$)/i.test(pathname)) return pathname.startsWith("/checkpoint") ? "checkpoint" : "login";
  if (MARKETPLACE_INELIGIBLE.test(pathname)) return "ineligible";
  const hit = BLOCK_TEXT.find(pattern => pattern.test(visibleText));
  return hit ? `block-text:${hit.source.slice(0, 40)}` : null;
}

/**
 * Whether Facebook answered an item page with «Esta publicación ya no está disponible»: it sends the
 * reader to the Marketplace front page with this parameter. It is a statement about the advert, not a
 * page that failed to load (measured 2026-12-25: of 135 adverts answered this way that a directory
 * still published, no harvest ever saw one again on a later day).
 */
export function facebookItemRemovedUrl(url: string): boolean {
  try {
    return new URL(url).searchParams.get("unavailable_product") === "1";
  } catch {
    return false;
  }
}

export const FB_ITEM_URL = (id: string): string => `https://www.facebook.com/marketplace/item/${id}/`;
export const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Whether the profile browser's health report lets a reader try. Only a session that is known to
 * be gone stops it: `invalid` (Facebook showed a login gate, or the profile has no session), no
 * session at all, or no browser. `error` means the monitor could not VALIDATE the session — on
 * 2026-10-05 it said so for twelve hours while every Marketplace read worked (`loginGates: 0`; the
 * failures were `FB_PROFILE_BROWSER_ID_MISMATCH` lookups from another use of the profile), and
 * requiring `valid` silently stopped the rentals detail job. A reader that does try still ends on
 * the first login or checkpoint page (`guard`), so trying costs one page, not the account.
 */
export function facebookSessionUsable(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const health = body as { sessionStatus?: unknown; sessionPresent?: unknown; browserConnected?: unknown };
  if (health.sessionPresent === false || health.browserConnected === false) return false;
  return health.sessionStatus === "valid" || health.sessionStatus === "error" || health.sessionStatus === "unknown";
}

/** Reads the profile browser's health endpoint. It answers 503 whenever it is not `valid`, so the
 * body is read whatever the status. */
export async function facebookSessionOk(healthUrl = process.env.FB_PROFILE_HEALTH_URL || process.env.AUTOS_FB_HEALTH_URL || "http://127.0.0.1:9246/health"): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(healthUrl, { signal: controller.signal });
    return facebookSessionUsable(await response.json());
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function connectFacebookBrowser(cdpUrl = process.env.FB_PROFILE_CDP_URL || process.env.AUTOS_FB_CDP_URL || "http://127.0.0.1:9224"): Promise<Browser> {
  const puppeteer = (await import("puppeteer-core")).default;
  return puppeteer.connect({ browserURL: cdpUrl, defaultViewport: { width: 1400, height: 900 } });
}

function guard(url: string): void {
  if (/facebook\.com\/(?:login|checkpoint)|\/login\.php/.test(url)) {
    throw new FacebookSessionError("la sesión de Facebook no es válida", /\/checkpoint/.test(url) ? "checkpoint" : "login");
  }
  if (facebookBlockReason(url, "") === "ineligible") {
    throw new FacebookSessionError("Facebook le quitó Marketplace a esta cuenta", "ineligible");
  }
}

/**
 * Left out of the wall check:
 *  - what the readers' posts say: buy/sell groups pin anti-phishing warnings in Facebook's own words
 *    («confirmá tu identidad», «tu cuenta fue suspendida»), and one of them would pause the session
 *    for every reader, on every read of that group;
 *  - the code Facebook writes inside <body>, ahead of the page. Measured on a blocked Marketplace
 *    search (2026-12-30): with it the notice starts at character 259.988 of the text, without it at 92.
 */
const NOT_A_NOTICE = "[role=\"feed\"], [role=\"article\"], script, style, noscript";

/** The start of what the page itself says to the reader, where Facebook writes its block notices. */
export async function facebookNoticeText(page: Page): Promise<string> {
  return String(await page.evaluate((skip: string) => {
    const body = document.body;
    if (!body) return "";
    const copy = body.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(skip).forEach(node => node.remove());
    return (copy.textContent || "").replace(/\s+/g, " ").slice(0, 4_000);
  }, NOT_A_NOTICE).catch(() => ""));
}

/** The block notices a page writes in place (no redirect), outside the posts: throws when one is there. */
async function guardText(page: Page): Promise<void> {
  const reason = facebookBlockReason(page.url(), await facebookNoticeText(page));
  if (reason) throw new FacebookSessionError("Facebook frenó la sesión", reason);
}

/**
 * Loads one page in a fresh tab and returns every JSON text it produced: the embedded
 * `application/json` scripts plus each GraphQL response body. The tab is always closed.
 */
export async function readFacebookPageTexts(browser: Browser, url: string, settleMs = 6_000): Promise<string[]> {
  return (await readFacebookPage(browser, url, settleMs)).texts;
}

/** The same read plus where the page ended up, which is how Facebook says an advert is gone. */
export async function readFacebookPage(browser: Browser, url: string, settleMs = 6_000): Promise<{ texts: string[]; url: string }> {
  const page: Page = await browser.newPage();
  const texts: string[] = [];
  const pending: Array<Promise<void>> = [];
  const onResponse = (response: HTTPResponse): void => {
    if (!response.url().includes("/api/graphql")) return;
    pending.push(response.text().then(text => { texts.push(text); }, () => undefined));
  };
  page.on("response", onResponse);
  try {
    await page.setViewport({ width: 1400, height: 900 });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    guard(page.url());
    await sleep(settleMs);
    guard(page.url());
    const embedded = (await page.evaluate(() =>
      Array.from(document.querySelectorAll("script[type=\"application/json\"]")).map(node => node.textContent || ""),
    )) as string[];
    await Promise.all(pending);
    return { texts: [...embedded, ...texts], url: page.url() };
  } finally {
    page.off("response", onResponse);
    await page.close().catch(() => undefined);
  }
}

export interface FacebookListScroll {
  /** Every JSON text the page produced (embedded scripts first, then each GraphQL body). */
  onText: (text: string) => void;
  /** How many distinct listings the caller has collected so far: the stop signal. */
  count: () => number;
  maxScrolls: number;
  /** Consecutive scrolls without a new listing that mean Facebook has nothing more to send. */
  stagnantRounds: number;
  /** Epoch ms; the list stops scrolling there and reports `exhausted: false`. */
  deadline: number;
  gapMs?: number;
  /**
   * The caller already has what it came for (e.g. a newest-first feed reached back far enough):
   * stop scrolling there, reported as `satisfied`, not `exhausted`.
   */
  enough?: () => boolean;
  /** What the page shows once its list is there. Default: a Marketplace item link. */
  readySelector?: string;
  /**
   * Read the page's text after loading and after the last scroll, and stop on a block notice. A list
   * that brings nothing is always checked: a blocked Marketplace answers at its own URL with «You’re
   * Temporarily Blocked» and no listings, which until 2026-12-30 read as a list with no results, so
   * every job kept going back to a session Facebook had asked to rest.
   */
  checkBlock?: boolean;
}

/**
 * Loads a Marketplace list (a search or a category feed) and scrolls to the BOTTOM until Facebook
 * stops sending listings. Two things measured on 2026-10-05 make this the only way to read a list
 * whole: the grid is virtualized (the DOM never holds more than ~45 item links, so counting
 * anchors stalls while the GraphQL stream keeps delivering), and scrolling by a screen height does
 * not reach the load-more trigger — three such scrolls read 20–26 cards of a search that, scrolled
 * to the bottom, delivered 288. The tab is always closed.
 */
export async function scrollFacebookList(
  browser: Browser,
  url: string,
  options: FacebookListScroll,
): Promise<{ scrolls: number; exhausted: boolean; satisfied: boolean; initial: number }> {
  const page: Page = await browser.newPage();
  const pending: Array<Promise<void>> = [];
  const onResponse = (response: HTTPResponse): void => {
    if (!response.url().includes("/api/graphql")) return;
    pending.push(response.text().then(options.onText, () => undefined));
  };
  page.on("response", onResponse);
  try {
    await page.setViewport({ width: 1400, height: 900 });
    // A tab opened over CDP can start hidden (`document.visibilityState`, seen 2026-10-15), and a
    // hidden tab does not render. That is the likely reason half the hourly rentals runs of 13–15/10
    // read every category list (bands, bedrooms, towns) at exactly its first 24 cards while their text
    // searches loaded whole, and the same lists from another process minutes later loaded hundreds.
    // In front, the tab is visible and focused; whether it ends the stuck runs is measured in the log
    // (`[rentals] facebook por lista`).
    await page.bringToFront().catch(() => undefined);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    guard(page.url());
    await page.waitForSelector(options.readySelector ?? "a[href*=\"/marketplace/item/\"]", { timeout: 30_000 }).catch(() => null);
    guard(page.url());
    if (options.checkBlock) await guardText(page);
    const embedded = (await page.evaluate(() =>
      Array.from(document.querySelectorAll("script[type=\"application/json\"]")).map(node => node.textContent || ""),
    )) as string[];
    embedded.forEach(options.onText);
    await Promise.all(pending.splice(0));
    // What the page brought before any scroll: a list that never grows past it was not loaded.
    const initial = options.count();
    if (!options.checkBlock && initial === 0) await guardText(page);
    let scrolls = 0;
    let stagnant = 0;
    let satisfied = !!options.enough?.();
    while (!satisfied && scrolls < options.maxScrolls && stagnant < options.stagnantRounds && Date.now() < options.deadline) {
      const before = options.count();
      // Bounce, then the bottom. Once the page sits at the bottom, scrollTo(bottom) does not move
      // it and fires no scroll event, so Facebook loads the next page only on its own slow timer.
      // Measured 2026-10-09 on the vehicles feed, 16 rounds: 78 cards (7 h back) without the
      // bounce, 128 (14 h back) with it.
      await page.evaluate(() => window.scrollBy(0, -600));
      await sleep(300);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await sleep(options.gapMs ?? 2_000);
      await Promise.all(pending.splice(0));
      scrolls++;
      stagnant = options.count() === before ? stagnant + 1 : 0;
      satisfied = !!options.enough?.();
    }
    guard(page.url());
    await Promise.all(pending.splice(0));
    if (options.checkBlock || options.count() === 0) await guardText(page);
    return { scrolls, exhausted: !satisfied && stagnant >= options.stagnantRounds, satisfied, initial };
  } finally {
    page.off("response", onResponse);
    await page.close().catch(() => undefined);
  }
}
