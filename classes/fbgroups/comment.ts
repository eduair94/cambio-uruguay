// The two pages the reply job (reply.ts) touches with the `backup-1` session: a group's rules
// (/about) and a post, where it writes one comment. Each in its own tab, always closed. A wall
// (login, checkpoint, «temporarily blocked») throws FacebookSessionError, as every reader does;
// Facebook refusing the comment itself («you can't comment right now») is reported, not thrown,
// so the job pauses the replies and nothing else.
import type { Browser, Page } from "puppeteer-core";
import { FacebookSessionError, facebookBlockReason, sleep } from "../facebook/browser";

/** What the group's admins forbid, read from its rules. */
export interface GroupRules {
  rulesText: string | null;
  /** Promotion, spam, links or advertising banned: the job never comments there. */
  promoBanned: boolean;
}

/**
 * The rules section of an /about page. Facebook's own rule template is «No publiques promociones ni
 * spam», which most buy-and-sell groups adopt; a comment with a link to our site is promotion by any
 * reading, so the word alone decides (owner, 2026-12-12: «sólo si las reglas lo permiten»).
 */
export function rulesOf(text: string): GroupRules {
  const at = text.search(/Reglas de los administradores|Reglas del grupo|Normas del grupo|Group rules|Rules from the admins/i);
  const rules = at >= 0 ? text.slice(at, at + 2_500) : "";
  return {
    rulesText: rules || null,
    promoBanned: /promoci|autopromo|spam|publicidad|propaganda|enlace|links?\b|p[aá]ginas externas|sitios web|comerci/i.test(rules),
  };
}

/** Facebook saying no to a comment, in place: a pause for the replies, not a wall for the session. */
const COMMENT_REFUSED = /no puedes comentar|no puedes publicar|you can(?:'|’)t comment|you can(?:'|’)t post|limitamos la frecuencia|we limit how often|tu comentario no se pudo|couldn(?:'|’)t post your comment|this content isn(?:'|’)t available|este contenido no est[aá] disponible|los comentarios est[aá]n desactivados|comments? (?:are|have been) turned off/i;

async function visibleText(page: Page): Promise<string> {
  return String(await page.evaluate(() => (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 20_000)).catch(() => ""));
}

async function open(browser: Browser, url: string): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 900 });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await sleep(5_000);
  const reason = facebookBlockReason(page.url(), await page.evaluate(() => {
    // The posts' own words are left out (buy-and-sell groups pin anti-phishing warnings).
    const copy = document.body?.cloneNode(true) as HTMLElement | undefined;
    copy?.querySelectorAll("[role=\"feed\"], [role=\"article\"]").forEach(node => node.remove());
    return (copy?.textContent || "").replace(/\s+/g, " ").slice(0, 4_000);
  }).catch(() => ""));
  if (reason) {
    await page.close().catch(() => undefined);
    throw new FacebookSessionError("Facebook frenó la sesión", reason);
  }
  return page;
}

export async function readGroupRules(browser: Browser, groupId: string): Promise<GroupRules> {
  const page = await open(browser, `https://www.facebook.com/groups/${groupId}/about`);
  try {
    return rulesOf(await visibleText(page));
  } finally {
    await page.close().catch(() => undefined);
  }
}

export type CommentResult = "posted" | "no-box" | "refused" | "unconfirmed";

/**
 * Bumped whenever the way the box is found changes: the reply job rehearses again (types without
 * sending) before its next real comment. 2: scoped to the post's dialog (the first version took the
 * first comment box of the whole page, which could be under a home-feed post behind the dialog).
 */
export const COMMENT_FINDER_VERSION = 3;

/** The post's own comment box: the textbox whose label invites a comment. */
const BOX = "div[role=\"textbox\"][contenteditable=\"true\"]";

type Box = NonNullable<Awaited<ReturnType<Page["$"]>>>;

export interface CommentOptions {
  submit: boolean;
  /** The post's own text, to find its dialog when nothing in it links to the post. */
  postText?: string | null;
}

/** The post id of a group permalink (`/groups/<g>/posts/<id>/` or `/permalink/<id>/`). */
export function postIdOfUrl(url: string): string | null {
  return /\/(?:posts|permalink)\/(\d{6,25})/.exec(url)?.[1] ?? null;
}

/**
 * The start of the post's own words, letters and digits only (emojis are images on the page), to
 * recognise the post's dialog when it has no link to itself: an anonymous post's date link gets its
 * href only on hover (measured 2026-12-13, «InventivePeacock5919» in Alquileres en Montevideo). Too
 * short to tell one post from another: null.
 */
export function postSnippet(text: string | null | undefined): string | null {
  const words = (text ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  // Cut at 40 characters, on a word boundary: the page may wrap or truncate a longer text.
  const snippet = words.length > 40 ? words.slice(0, 41).replace(/\s\S*$/, "").trim() : words;
  return snippet.length >= 15 ? snippet : null;
}

/**
 * Where THIS post's comment box may be, in the page. A group permalink opens the post as a dialog
 * over the account's home feed (measured 2026-12-12: behind it sat a relative's post with its own
 * comment box, and Facebook had even rewritten that post's date link to the permalink's URL), so
 * when a dialog holds the post only that dialog counts: the one that links to the post or, when none
 * does (anonymous posts), the one that shows the post's own words. Without a dialog, only a main
 * region with no feed in it (the permalink page itself) that links to the post. Anything else: nowhere.
 */
function scopeScript(): string {
  return `(() => {
    const linksTo = (node, id) => Array.from(node.querySelectorAll("a[href]")).some(a => new RegExp("/(?:posts|permalink)/" + id + "(?:\\\\D|$)").test(a.getAttribute("href") || ""));
    const words = node => (node.innerText || "").toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ");
    window.__cuPostScope = (id, snippet) => {
      const all = Array.from(document.querySelectorAll("[role=dialog]"));
      const dialogs = all.filter(node => linksTo(node, id));
      if (dialogs.length) return dialogs[dialogs.length - 1];
      const showing = snippet ? all.filter(node => node.querySelector("[role=textbox]") && words(node).includes(snippet)) : [];
      if (showing.length) return showing[showing.length - 1];
      if (document.querySelector("[role=dialog] [role=textbox]")) return null;
      const main = document.querySelector("[role=main]");
      return main && !main.querySelector("[role=feed]") && linksTo(main, id) ? main : null;
    };
  })()`;
}

/** The post's own comment box ("Comentar como…", "Escribe un comentario…"), never a reply box. */
async function commentBox(page: Page, postId: string, snippet: string | null): Promise<Box | null> {
  await page.evaluate(scopeScript());
  const handle = await page.evaluateHandle((selector: string, id: string, snippet: string | null) => {
    const scope = (window as unknown as { __cuPostScope: (id: string, snippet: string | null) => Element | null }).__cuPostScope(id, snippet);
    if (!scope) return null;
    return Array.from(scope.querySelectorAll<HTMLElement>(selector)).find(box => /^(?:comentar|escrib[ea] un comentario|comment|write a comment)/i.test((box.getAttribute("aria-label") || "").trim())) ?? null;
  }, BOX, postId, snippet);
  return handle.asElement() as Box | null;
}

/**
 * The post's comment box. Facebook draws it late, and on some loads only after the post's
 * "Comentar" button is pressed: measured 2026-12-12, the same post had a box on one load and none
 * five seconds into the next. So: wait for it, then press that post's button once and wait again.
 */
async function findCommentBox(page: Page, postId: string, snippet: string | null): Promise<Box | null> {
  const wait = async (ms: number): Promise<Box | null> => {
    for (const end = Date.now() + ms; ; ) {
      const box = await commentBox(page, postId, snippet);
      if (box || Date.now() >= end) return box;
      await sleep(1_000);
    }
  };
  const box = await wait(10_000);
  if (box) return box;
  const pressed = await page.evaluate((id: string, snippet: string | null) => {
    const scope = (window as unknown as { __cuPostScope: (id: string, snippet: string | null) => Element | null }).__cuPostScope(id, snippet);
    const button = scope
      ? Array.from(scope.querySelectorAll<HTMLElement>("[role=\"button\"]")).find(node => /^(?:comentar|comment)\b/i.test((node.getAttribute("aria-label") || node.textContent || "").trim()))
      : undefined;
    button?.click();
    return !!button;
  }, postId, snippet).catch(() => false);
  return pressed ? wait(8_000) : null;
}

/**
 * Writes `text` as a comment on the post at `url`. Types like a person (a pause per character), sends
 * with Enter and confirms by finding `marker` (the link) on the page. `submit: false` types and stops:
 * the dry run that proves the box is found, leaving an unsent draft that closing the tab discards.
 */
export async function commentOnPost(browser: Browser, url: string, text: string, marker: string, options: CommentOptions): Promise<CommentResult> {
  const page = await open(browser, url);
  try {
    if (COMMENT_REFUSED.test(await visibleText(page))) return "refused";
    const postId = postIdOfUrl(url);
    const box = postId ? await findCommentBox(page, postId, postSnippet(options.postText)) : null;
    if (!box) return "no-box";
    await box.click();
    await sleep(800 + Math.random() * 1_200);
    await page.keyboard.type(text, { delay: 35 + Math.random() * 40 });
    await sleep(1_500 + Math.random() * 1_500);
    if (!options.submit) return "unconfirmed";
    await page.keyboard.press("Enter");
    await sleep(8_000);
    const after = await visibleText(page);
    const reason = facebookBlockReason(page.url(), after);
    if (reason) throw new FacebookSessionError("Facebook frenó la sesión", reason);
    if (COMMENT_REFUSED.test(after)) return "refused";
    return after.includes(marker) ? "posted" : "unconfirmed";
  } finally {
    await page.close().catch(() => undefined);
  }
}
