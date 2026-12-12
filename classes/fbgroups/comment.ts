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

/** The post's own comment box: the textbox whose label invites a comment. */
const BOX = "div[role=\"textbox\"][contenteditable=\"true\"]";

/**
 * Writes `text` as a comment on the post at `url`. Types like a person (a pause per character), sends
 * with Enter and confirms by finding `marker` (the link) on the page. `submit: false` types and stops:
 * the dry run that proves the box is found, leaving an unsent draft that closing the tab discards.
 */
export async function commentOnPost(browser: Browser, url: string, text: string, marker: string, options: { submit: boolean }): Promise<CommentResult> {
  const page = await open(browser, url);
  try {
    if (COMMENT_REFUSED.test(await visibleText(page))) return "refused";
    const handle = await page.evaluateHandle((selector: string) => {
      const boxes = Array.from(document.querySelectorAll<HTMLElement>(selector));
      return boxes.find(box => /coment|comment|respuesta|reply/i.test(box.getAttribute("aria-label") || "")) ?? null;
    }, BOX);
    const box = handle.asElement() as Awaited<ReturnType<Page["$"]>>;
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
