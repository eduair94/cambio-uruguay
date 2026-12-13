import fs from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";
import { FacebookSessionError } from "../../classes/facebook/browser";
import { CLASSIFY_VERSION } from "../../classes/fbgroups/classify";
import { runFbGroups, skipReason, type FbGroupsDeps } from "../../classes/fbgroups/run";
import type { FbGroupPostRaw } from "../../classes/fbgroups/types";
import type { GroupState } from "../../classes/fbgroups/plan";

const blobs = (name: string) => (JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")) as unknown[]).map(blob => JSON.stringify(blob));
const FEED = blobs("feed.json");
const JOINS = blobs("joins.json");
const NOW = new Date("2026-12-12T15:00:00Z");
const callsOf = (fn: unknown) => (fn as { mock: { calls: unknown[][] } }).mock.calls;

const group = (id: string): GroupState => ({ id, name: id, kind: "alquiler", lastReadAt: "2026-12-12T10:00:00.000Z", postsPerDay: 20, newestPostId: null });

/** Deps where every group page serves `feeds[groupId]` (default: the fixture feed). */
function deps(over: Partial<FbGroupsDeps> & { groups?: GroupState[]; feeds?: Record<string, string[]>; known?: string[]; stored?: string[]; meta?: object | null } = {}) {
  const release = vi.fn();
  const disconnect = vi.fn();
  const visited: string[] = [];
  const store = {
    loadGroups: vi.fn(async () => over.groups ?? [group("900000000000001")]),
    saveJoinedGroups: vi.fn(async () => 2),
    knownPostIds: vi.fn(async () => new Set(over.known ?? [])),
    storedPostIds: vi.fn(async () => new Set(over.stored ?? over.known ?? [])),
    findCopyOf: vi.fn(async () => null),
    photoNeighbours: vi.fn(async () => []),
    upsertPost: vi.fn(async () => "new" as const),
    markGroupRead: vi.fn(async () => undefined),
    readMeta: vi.fn(async () => (over.meta === undefined ? { joinsReadAt: NOW.toISOString(), day: "2026-12-12", pages: 0, classifyVersion: CLASSIFY_VERSION } : over.meta)),
    saveMeta: vi.fn(async () => undefined),
    prunePosts: vi.fn(async () => ({ deleted: 0, photos: [] })),
    reclassifyPosts: vi.fn(async () => 0),
  };
  const bucket = { put: vi.fn(), remove: vi.fn(async () => undefined) };
  const base: FbGroupsDeps = {
    // The fixture's posts are from December 2025: a year before NOW.
    env: { API_ADMIN_TOKEN: "token", FB_GROUPS_MAX_AGE_DAYS: "400" },
    now: () => NOW,
    sleep: async () => undefined,
    random: () => 0,
    log: () => undefined,
    acquireSeat: async () => ({ instance: { id: "backup-1", cdpUrl: "http://cdp", healthUrl: "", lockDir: "/tmp/x", primary: false }, release }),
    connect: async () => ({ disconnect }) as never,
    scroll: vi.fn(async (_browser, url: string, options) => {
      visited.push(url);
      const id = /groups\/(\d+)\//.exec(url)?.[1];
      const texts = url.includes("/groups/joins/") ? JOINS : (over.feeds?.[id!] ?? FEED);
      texts.forEach(options.onText);
      return { scrolls: 0, exhausted: true, satisfied: !!options.enough?.(), initial: texts.length };
    }),
    store,
    bucket,
    mirror: vi.fn(async (postId: string, photos: unknown[]) => ({
      photos: (photos as unknown[]).map((_, index) => ({ name: `fbg/${postId}/h${index}.jpg`, fileId: "f", width: null, height: null, bytes: 1 })),
      failed: 0,
    })) as unknown as FbGroupsDeps["mirror"],
    pauseInstance: vi.fn(),
    notify: vi.fn(async () => true),
    ...over,
  };
  return { deps: base, store, release, disconnect, visited, bucket };
}

describe("skipReason", () => {
  const raw = (over: Partial<FbGroupPostRaw>): FbGroupPostRaw => ({
    postId: "1", url: null, createdAt: "2026-12-10T12:00:00.000Z", authorId: null, groupId: null, text: null, attachmentTitle: null, sale: null,
    marketplaceItemId: null, marketplaceItemFrom: null, itemLinkInText: null, images: [], ...over,
  });

  it("drops a post older than the window, however full", () => {
    expect(skipReason(raw({ createdAt: "2016-11-18T14:29:05.000Z", text: "Vendo equipo" }), NOW, 30)).toBe("old");
    expect(skipReason(raw({ text: "Vendo equipo" }), NOW, 30)).toBeNull();
  });

  it("drops a post with nothing in it: a shared group's card, a deleted share", () => {
    expect(skipReason(raw({}), NOW, 30)).toBe("empty");
    expect(skipReason(raw({ attachmentTitle: "El contenido no está disponible en este momento" }), NOW, 30)).toBe("empty");
    expect(skipReason(raw({ images: ["https://x/a.jpg"] }), NOW, 30)).toBeNull();
    expect(skipReason(raw({ sale: { priceText: "$U 2.000", location: null } }), NOW, 30)).toBeNull();
  });

  it("keeps a post with no date (it cannot be called old)", () => {
    expect(skipReason(raw({ createdAt: null, text: "Alquilo" }), NOW, 30)).toBeNull();
  });

  it("the run keeps none of a year-old feed with the default window, and says so", async () => {
    const t = deps({ env: { API_ADMIN_TOKEN: "token" } });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.skippedOld + summary.skippedEmpty).toBe(summary.posts);
    expect(t.store.upsertPost).not.toHaveBeenCalled();
  });
});

describe("runFbGroups: rules and raw pages", () => {
  it("sorts the stored posts again once when the rules changed, before reading", async () => {
    const t = deps({ meta: { joinsReadAt: NOW.toISOString(), day: "2026-12-12", pages: 0, classifyVersion: 1 } });
    t.store.reclassifyPosts.mockResolvedValueOnce(40);
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.reclassified).toBe(40);
    expect(t.store.saveMeta).toHaveBeenCalledWith({ classifyVersion: CLASSIFY_VERSION });
    expect(t.store.reclassifyPosts.mock.invocationCallOrder[0]!).toBeLessThan(t.store.loadGroups.mock.invocationCallOrder[0]!);
  });

  it("does not sort again when the stored posts carry the current rules", async () => {
    const t = deps({ meta: { joinsReadAt: NOW.toISOString(), day: "2026-12-12", pages: 0, classifyVersion: CLASSIFY_VERSION } });
    await runFbGroups(t.deps, { dryRun: false });
    expect(t.store.reclassifyPosts).not.toHaveBeenCalled();
  });

  it("scrolls a selling group deeper than the base", async () => {
    const t = deps();
    await runFbGroups(t.deps, { dryRun: false });
    const groupCall = callsOf(t.deps.scroll).find(call => String(call[1]).includes("/groups/9"))!;
    expect((groupCall[2] as { maxScrolls: number }).maxScrolls).toBe(6);
  });

  it("a dry run with --group reads that group and hands its raw texts to --dump", async () => {
    const writeDump = vi.fn();
    const t = deps({ writeDump });
    await runFbGroups(t.deps, { dryRun: true, group: "777777777777", dump: true });
    expect(t.visited.filter(url => !url.includes("/joins/"))).toEqual(["https://www.facebook.com/groups/777777777777/?sorting_setting=CHRONOLOGICAL"]);
    expect(writeDump).toHaveBeenCalledWith("777777777777", FEED);
    expect(t.store.reclassifyPosts).not.toHaveBeenCalled();
  });
});

describe("runFbGroups", () => {
  it("reads nothing without the backup-1 seat", async () => {
    const t = deps({ acquireSeat: async () => null });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.note).toMatch(/backup-1/);
    expect(t.visited).toEqual([]);
  });

  it("stores a group's posts by kind and copies photos only of what could be published", async () => {
    const t = deps();
    const summary = await runFbGroups(t.deps, { dryRun: false });
    // The fifth post has nothing in it (no text, title, photo or price): read, not kept.
    expect(summary).toMatchObject({ groups: 1, posts: 5, newPosts: 4, skippedEmpty: 1, withItemId: 2 });
    expect(summary.byKind).toMatchObject({ alquiler: 3, busco: 1, otro: 0 });
    const mirrored = callsOf(t.deps.mirror).map(call => call[0]);
    expect(mirrored.sort()).toEqual(["1000000000000001", "1000000000000002", "1000000000000003"]);
    expect(callsOf(t.deps.mirror)[0]![5]).toEqual({ prefix: "fbg", max: 6 });
    const stored = callsOf(t.store.upsertPost).map(call => call[0] as Record<string, unknown>);
    // Never the author's raw id; the photos' hashes come from their stored names.
    expect(JSON.stringify(stored)).not.toContain("700000000000001");
    expect(stored.find(doc => doc.postId === "1000000000000001")).toMatchObject({ kind: "alquiler", photoHashes: ["h0", "h1", "h2"], groupIds: ["900000000000001"] });
    // The link is gone from the sanitized text, but where the item id came from is kept.
    const linked = stored.find(doc => doc.postId === "1000000000000002")!;
    expect(String(linked.text)).not.toContain("marketplace/item");
    expect(linked).toMatchObject({ marketplaceItemFrom: "text", itemLinkInText: "500000000000002" });
    expect(t.release).toHaveBeenCalled();
    expect(t.disconnect).toHaveBeenCalled();
  });

  it("a wall pauses the session for every reader for a day and tells the owner once", async () => {
    const t = deps({ scroll: vi.fn(async () => { throw new FacebookSessionError("x", "checkpoint"); }) as never });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.sessionLost).toBe(true);
    expect(t.deps.pauseInstance).toHaveBeenCalledWith(expect.objectContaining({ id: "backup-1" }), 24, "checkpoint");
    expect(t.store.saveMeta).toHaveBeenCalledWith(expect.objectContaining({ pausedUntil: "2026-12-13T15:00:00.000Z" }));
    expect(t.deps.notify).toHaveBeenCalledTimes(1);
    expect(t.release).toHaveBeenCalled();
  });

  it("four empty groups in a row stop the run and pause the job for two hours", async () => {
    const groups = ["1", "2", "3", "4", "5"].map(n => group(`90000000000000${n}`));
    const feeds = Object.fromEntries(groups.map(g => [g.id, [] as string[]]));
    const t = deps({ groups, feeds });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.tripped).toBe(true);
    expect(t.visited).toHaveLength(4);
    expect(t.store.saveMeta).toHaveBeenCalledWith(expect.objectContaining({ pausedUntil: "2026-12-12T17:00:00.000Z" }));
  });

  it("stops scrolling where the stored posts begin, and does not copy their photos again", async () => {
    const t = deps({ known: ["1000000000000001"] });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    const options = (t.deps.scroll as ReturnType<typeof vi.fn>).mock.calls[0]![2];
    expect(options.enough()).toBe(true);
    expect(summary.newPosts).toBe(3);
    expect(callsOf(t.deps.mirror).map(call => call[0])).not.toContain("1000000000000001");
  });

  it("a post already stored from another group is not new: no second copy of its photos", async () => {
    const t = deps({ known: [], stored: ["1000000000000001"] });
    await runFbGroups(t.deps, { dryRun: false });
    expect(callsOf(t.deps.mirror).map(call => call[0])).not.toContain("1000000000000001");
    expect(callsOf(t.store.findCopyOf).map(call => call[1])).not.toContain("1000000000000001");
  });

  it("strips phones from the attachment's title and place too", async () => {
    const feed = FEED.map(text => text.replace("Departamento/condominio", "Departamento/condominio 099 123 456").replace('"text": "Montevideo"', '"text": "Montevideo 099123456"').replace('"text":"Montevideo"', '"text":"Montevideo 099123456"'));
    const t = deps({ feeds: { "900000000000001": feed } });
    await runFbGroups(t.deps, { dryRun: false });
    const stored = callsOf(t.store.upsertPost).map(call => call[0] as { postId: string; attachmentTitle: string | null; sale: { location: string | null } | null });
    const first = stored.find(doc => doc.postId === "1000000000000001")!;
    expect(first.attachmentTitle).toContain("Departamento");
    expect(JSON.stringify(first)).not.toMatch(/099\s?123\s?456|099123456/);
  });

  it("says once when there is no key for the author's fingerprint", async () => {
    const lines: string[] = [];
    const t = deps({ env: {}, log: line => { lines.push(line); } });
    await runFbGroups(t.deps, { dryRun: false });
    expect(lines.filter(line => /API_ADMIN_TOKEN/.test(line))).toHaveLength(1);
  });

  it("a notice that cannot be sent does not lose the pause", async () => {
    const t = deps({ scroll: vi.fn(async () => { throw new FacebookSessionError("x", "checkpoint"); }) as never, notify: vi.fn(async () => { throw new Error("telegram down"); }) });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.sessionLost).toBe(true);
    expect(t.store.saveMeta).toHaveBeenCalledWith(expect.objectContaining({ pausedUntil: "2026-12-13T15:00:00.000Z" }));
  });

  it("a group whose page does not load is marked read and the run goes on", async () => {
    const t = deps({ groups: [group("901"), group("902")], feeds: { "902": FEED } });
    const scroll = t.deps.scroll;
    t.deps.scroll = vi.fn(async (browser, url: string, options) => {
      if (url.includes("/groups/901/")) throw new Error("Navigation timeout of 30000 ms exceeded");
      return scroll(browser, url, options);
    }) as FbGroupsDeps["scroll"];
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary).toMatchObject({ groups: 1, groupFailures: 1, posts: 5 });
    // Read now, so it waits its turn again instead of heading every run's list.
    expect(t.store.markGroupRead).toHaveBeenCalledWith("901", { lastReadAt: NOW.toISOString() });
  });

  it("three groups in a row that do not load stop the run", async () => {
    const t = deps({ groups: ["901", "902", "903", "904"].map(group) });
    t.deps.scroll = vi.fn(async () => { throw new Error("Target closed"); }) as FbGroupsDeps["scroll"];
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(summary.groupFailures).toBe(3);
    expect(summary.note).toMatch(/tres grupos seguidos/);
  });

  it("a database error fails the run, after recording the pages it spent", async () => {
    const t = deps();
    t.store.upsertPost.mockRejectedValue(new Error("MongoServerError: not primary"));
    await expect(runFbGroups(t.deps, { dryRun: false })).rejects.toThrow(/not primary/);
    expect(t.store.saveMeta).toHaveBeenCalledWith(expect.objectContaining({ pages: 1 }));
    expect(t.release).toHaveBeenCalled();
  });

  it("a dry run writes nothing anywhere", async () => {
    const t = deps({ meta: null });
    await runFbGroups(t.deps, { dryRun: true });
    for (const write of [t.store.saveJoinedGroups, t.store.upsertPost, t.store.markGroupRead, t.store.saveMeta, t.store.prunePosts]) expect(write).not.toHaveBeenCalled();
    expect(t.deps.mirror).not.toHaveBeenCalled();
    expect(t.bucket.remove).not.toHaveBeenCalled();
  });

  it("a dry run honours the job's own pause and the daily cap", async () => {
    const paused = deps({ meta: { pausedUntil: "2026-12-12T16:00:00.000Z" } });
    expect((await runFbGroups(paused.deps, { dryRun: true })).note).toMatch(/pausa/);
    const spent = deps({ meta: { day: "2026-12-12", pages: 100 } });
    expect((await runFbGroups(spent.deps, { dryRun: true })).note).toMatch(/tope/);
    expect(paused.visited.concat(spent.visited)).toEqual([]);
  });

  it("the daily page cap counts the groups page too", async () => {
    const groups = ["1", "2", "3", "4", "5"].map(n => group(`90000000000000${n}`));
    const t = deps({ groups, meta: { day: "2026-12-12", pages: 97, joinsReadAt: null } });
    const summary = await runFbGroups(t.deps, { dryRun: false });
    expect(t.visited).toHaveLength(3);
    expect(t.visited[0]).toContain("/groups/joins/");
    expect(summary.pages).toBe(3);
    expect(t.store.saveMeta).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-12-12", pages: 100 }));
  });

  it("does nothing while paused, switched off or out of pages", async () => {
    expect((await runFbGroups(deps({ meta: { pausedUntil: "2026-12-12T16:00:00.000Z" } }).deps, { dryRun: false })).note).toMatch(/pausa/);
    expect((await runFbGroups(deps({ env: { FB_GROUPS_ENABLED: "0" } }).deps, { dryRun: false })).note).toMatch(/apagado/);
    expect((await runFbGroups(deps({ meta: { day: "2026-12-12", pages: 100 } }).deps, { dryRun: false })).note).toMatch(/tope/);
  });
});
