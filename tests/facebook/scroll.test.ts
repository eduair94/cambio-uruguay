import type { Browser, HTTPResponse } from "puppeteer-core";
import { describe, expect, it, vi } from "vitest";
import { FacebookSessionError, scrollFacebookList } from "../../classes/facebook/browser";

/**
 * A fake tab whose every scroll makes Facebook send the next batch over GraphQL, as the real grid
 * does. `batches[0]` is what the page embeds on load.
 */
// `feedText` is what the posts of a feed say; Facebook's own notices live outside the feed. The page
// only leaves it out when the reader asks it to skip the feed (the selector it passes). `scriptText`
// is the code Facebook writes inside <body>, ahead of anything a person can read.
function fakeBrowser(batches: string[][], bodyText = "", feedText = "", scriptText = "", url = "https://www.facebook.com/marketplace/montevideo/vehicles") {
  let respond: ((response: HTTPResponse) => void) | null = null;
  let scrolled = 0;
  const page = {
    on: (_: string, handler: (response: HTTPResponse) => void) => { respond = handler; },
    off: () => undefined,
    setViewport: async () => undefined,
    bringToFront: vi.fn(async () => undefined),
    goto: async () => undefined,
    url: () => url,
    waitForSelector: vi.fn(async () => null),
    close: vi.fn(async () => undefined),
    // Two kinds of call: reading the embedded scripts (on load) and scrolling (each round).
    evaluate: async (fn: (...args: never[]) => unknown, skip?: string) => {
      if (String(fn).includes("application/json")) return [JSON.stringify(batches[0] ?? [])];
      if (/innerText|textContent/.test(String(fn))) {
        const code = skip?.includes("script") ? "" : scriptText;
        const posts = skip?.includes("role=\"feed\"") ? "" : feedText;
        return `${code} ${bodyText} ${posts}`.slice(0, 4_000);
      }
      // The bounce before each scroll to the bottom loads nothing by itself.
      if (!String(fn).includes("scrollTo")) return undefined;
      scrolled++;
      const batch = batches[scrolled];
      if (batch) respond?.({ url: () => "https://www.facebook.com/api/graphql/", text: async () => JSON.stringify(batch) } as unknown as HTTPResponse);
      return undefined;
    },
  };
  return { browser: { newPage: async () => page } as unknown as Browser, page };
}

const collect = () => {
  const seen = new Set<string>();
  return { seen, onText: (text: string) => { for (const id of JSON.parse(text) as string[]) seen.add(id); }, count: () => seen.size };
};

describe("scrollFacebookList", () => {
  it("scrolls until Facebook stops sending, reading cards from the stream", async () => {
    const { browser, page } = fakeBrowser([["1", "2"], ["3"], ["4"], [], []]);
    const list = collect();
    const run = await scrollFacebookList(browser, "https://x", { ...list, maxScrolls: 50, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 });
    expect([...list.seen]).toEqual(["1", "2", "3", "4"]);
    expect(run).toMatchObject({ initial: 2, exhausted: true, satisfied: false, scrolls: 4 });
    expect(page.close).toHaveBeenCalled();
    // A hidden tab never loads a category list past its first page.
    expect(page.bringToFront).toHaveBeenCalled();
  });

  it("stops as soon as the caller has enough, which is not the list running out", async () => {
    const { browser } = fakeBrowser([["1"], ["2"], ["3"], ["4"], ["5"]]);
    const list = collect();
    const run = await scrollFacebookList(browser, "https://x", {
      ...list, maxScrolls: 50, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0, enough: () => list.seen.has("3"),
    });
    expect([...list.seen]).toEqual(["1", "2", "3"]);
    expect(run).toMatchObject({ exhausted: false, satisfied: true, scrolls: 2 });
  });

  it("respects the scroll cap", async () => {
    const { browser } = fakeBrowser([["1"], ["2"], ["3"], ["4"], ["5"]]);
    const list = collect();
    const run = await scrollFacebookList(browser, "https://x", { ...list, maxScrolls: 2, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 });
    expect(list.seen.size).toBe(3);
    expect(run).toMatchObject({ exhausted: false, satisfied: false, scrolls: 2 });
  });
});

describe("scrollFacebookList outside Marketplace", () => {
  it("waits for the selector the caller names", async () => {
    const { browser, page } = fakeBrowser([["1"], []]);
    await scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 1, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0, readySelector: "[role=\"feed\"]" });
    expect(page.waitForSelector).toHaveBeenCalledWith("[role=\"feed\"]", expect.anything());
  });

  it("keeps the Marketplace selector by default", async () => {
    const { browser, page } = fakeBrowser([["1"], []]);
    await scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 1, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 });
    expect(page.waitForSelector).toHaveBeenCalledWith("a[href*=\"/marketplace/item/\"]", expect.anything());
  });

  it("stops on a block notice written in the page when asked to check", async () => {
    const { browser, page } = fakeBrowser([["1"], ["2"]], "Estás temporalmente bloqueado para usar esta función");
    const run = scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 3, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0, checkBlock: true });
    await expect(run).rejects.toBeInstanceOf(FacebookSessionError);
    await expect(run).rejects.toMatchObject({ reason: expect.stringMatching(/^block-text/) });
    expect(page.close).toHaveBeenCalled();
  });

  it("does not take a group post quoting a wall for the wall itself", async () => {
    // Buy/sell groups pin anti-phishing warnings that use Facebook's own words.
    const { browser } = fakeBrowser([["1"], []], "Grupo de compraventa", "Cuidado: nadie de Facebook te va a pedir que confirma tu identidad por mensaje");
    await expect(scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 1, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0, checkBlock: true })).resolves.toBeTruthy();
  });

  // 2026-12-29: both profile sessions were blocked in place and every hourly reader logged «0
  // tarjetas, leídas hasta el final» for hours, going back to the blocked page each time.
  it("stops on a block notice when a list brings nothing, without being asked to check", async () => {
    const { browser, page } = fakeBrowser([[], []], "You’re Temporarily Blocked It looks like you were misusing this feature by going too fast.");
    const run = scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 3, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 });
    await expect(run).rejects.toMatchObject({ reason: expect.stringMatching(/^block-text/) });
    expect(page.close).toHaveBeenCalled();
  });

  it("stops when Facebook sends the account to the page of those without Marketplace", async () => {
    const { browser, page } = fakeBrowser([[], []], "Marketplace isn't available to you", "", "", "https://www.facebook.com/marketplace/ineligible/?query=x");
    const run = scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 3, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 });
    await expect(run).rejects.toMatchObject({ reason: "ineligible" });
    // It leaves at once instead of waiting for a list that will not come.
    expect(page.waitForSelector).not.toHaveBeenCalled();
    expect(page.close).toHaveBeenCalled();
  });

  it("finds the notice behind the code Facebook writes in the page", async () => {
    // Measured on the real blocked page: the notice starts at character 259.988 of the body's text
    // with its scripts, and at 92 without them.
    const { browser } = fakeBrowser([[], []], "You’re Temporarily Blocked", "", "requireLazy([]);".repeat(1_000));
    const run = scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 3, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 });
    await expect(run).rejects.toBeInstanceOf(FacebookSessionError);
  });

  it("takes an empty list without a notice for what it is: a search with no results", async () => {
    const { browser } = fakeBrowser([[], [], []], "No encontramos publicaciones");
    await expect(scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 5, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 }))
      .resolves.toMatchObject({ exhausted: true, initial: 0 });
  });

  it("does not look for a notice on a list that brought cards, unless asked", async () => {
    const { browser } = fakeBrowser([["1"], []], "Estás temporalmente bloqueado");
    await expect(scrollFacebookList(browser, "https://x", { ...collect(), maxScrolls: 1, stagnantRounds: 2, deadline: Date.now() + 60_000, gapMs: 0 })).resolves.toBeTruthy();
  });
});
