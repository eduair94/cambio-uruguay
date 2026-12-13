import fs from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";
import { FacebookSessionError } from "../../classes/facebook/browser";
import { COMMENT_FINDER_VERSION, postIdOfUrl, postSnippet, rulesOf } from "../../classes/fbgroups/comment";
import { replyText, runReplies, type ReplyCandidate, type ReplyDeps, type ReplyRecord } from "../../classes/fbgroups/reply";
import { describeRequest, parseRequest } from "../../classes/fbgroups/requests";

// 15:00 UTC = 12:00 in Uruguay, inside the replies' hours.
const NOW = new Date("2026-12-12T15:00:00Z");
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

const candidate = (over: Partial<ReplyCandidate> = {}): ReplyCandidate => ({
  postId: "p1", groupIds: ["g1"], url: "https://www.facebook.com/groups/g1/posts/p1", authorKey: "a1", firstSeen: ago(30),
  text: "Busco apartamento 2 dormitorios en Pocitos hasta $ 25.000", ...over,
});

function deps(over: { candidates?: ReplyCandidate[]; replies?: ReplyRecord[]; rules?: { promoBanned: boolean; rulesCheckedAt: string | null } | null; meta?: object | null; result?: string } & Partial<ReplyDeps> = {}) {
  const saved: ReplyRecord[] = [];
  const release = vi.fn();
  const store = {
    candidates: vi.fn(async () => over.candidates ?? [candidate()]),
    replies: vi.fn(async () => over.replies ?? []),
    repliedPostIds: vi.fn(async (ids: readonly string[]) => new Set((over.replies ?? []).map(r => r.postId).filter(id => ids.includes(id)))),
    saveReply: vi.fn(async (record: ReplyRecord) => { saved.push(record); }),
    groupRules: vi.fn(async () => (over.rules === undefined ? { rulesText: null, promoBanned: false, rulesCheckedAt: ago(60) } : over.rules ? { rulesText: null, ...over.rules } : null)),
    saveGroupRules: vi.fn(async () => undefined),
    readMeta: vi.fn(async () => (over.meta === undefined ? { verifiedAt: ago(24 * 60), verifiedFinder: COMMENT_FINDER_VERSION } : over.meta) as never),
    saveMeta: vi.fn(async () => undefined),
  };
  const base: ReplyDeps = {
    env: {},
    now: () => NOW,
    random: () => 0,
    log: () => undefined,
    acquireSeat: async () => ({ instance: { id: "backup-1", cdpUrl: "http://cdp", healthUrl: "", lockDir: "/tmp/x", primary: false }, release }),
    connect: async () => ({ disconnect: vi.fn() }) as never,
    store,
    readRules: vi.fn(async () => ({ rulesText: "Reglas del grupo: sé amable", promoBanned: false })),
    comment: vi.fn(async () => (over.result ?? "posted") as never),
    pauseInstance: vi.fn(),
    notify: vi.fn(async () => true),
    ...over,
  };
  return { deps: base, store, saved, release };
}

const sentRecord = (minutesAgo: number, over: Partial<ReplyRecord> = {}): ReplyRecord => ({
  postId: `old${minutesAgo}`, groupId: "gx", authorKey: "ax", at: ago(minutesAgo), status: "posted", vertical: "alquiler", link: "", text: "", ...over,
});

describe("runReplies", () => {
  it("comments once with the filtered link, records it and tells the owner", async () => {
    const t = deps();
    const summary = await runReplies(t.deps, { dryRun: false });
    expect(summary).toMatchObject({ status: "posted", postId: "p1" });
    const [, url, text, marker, options] = (t.deps.comment as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(url).toBe("https://www.facebook.com/groups/g1/posts/p1");
    expect(text).toMatch(/apartamentos de 2 dormitorios en Pocitos hasta \$ 25\.000: https:\/\/cambio-uruguay\.com\/alquileres-uruguay\?department=Montevideo&neighborhood=Pocitos/);
    expect(marker).toBe("cambio-uruguay.com");
    expect(options).toMatchObject({ submit: true, postText: expect.stringContaining("Pocitos") });
    expect(t.saved).toMatchObject([{ postId: "p1", groupId: "g1", status: "posted", vertical: "alquiler" }]);
    expect(t.deps.notify).toHaveBeenCalledOnce();
    expect(t.release).toHaveBeenCalled();
  });

  it("never comments where the rules ban promotion, and remembers the post", async () => {
    const t = deps({ rules: { promoBanned: true, rulesCheckedAt: ago(60) } });
    const summary = await runReplies(t.deps, { dryRun: false });
    expect(t.deps.comment).not.toHaveBeenCalled();
    expect(summary.skippedByRules).toBe(1);
    expect(t.saved).toMatchObject([{ postId: "p1", status: "rules" }]);
  });

  it("re-reads rules older than a day before commenting", async () => {
    const t = deps({ rules: { promoBanned: false, rulesCheckedAt: ago(25 * 60) } });
    await runReplies(t.deps, { dryRun: false });
    expect(t.deps.readRules).toHaveBeenCalledWith(expect.anything(), "g1");
    expect(t.store.saveGroupRules).toHaveBeenCalled();
  });

  it("keeps a person's pace: the daily cap, the spacing and the hours", async () => {
    const full = deps({ replies: Array.from({ length: 10 }, (_, i) => sentRecord(60 + i)) });
    expect((await runReplies(full.deps, { dryRun: false })).note).toMatch(/tope/);
    const soon = deps({ replies: [sentRecord(20)] });
    expect((await runReplies(soon.deps, { dryRun: false })).note).toMatch(/espera/);
    const night = deps({ now: () => new Date("2026-12-13T03:00:00Z") });
    expect((await runReplies(night.deps, { dryRun: false })).note).toMatch(/horario/);
    for (const t of [full, soon, night]) expect(t.deps.comment).not.toHaveBeenCalled();
  });

  it("never answers the same post, the same author in 30 days or the same group twice a day", async () => {
    const post = deps({ replies: [sentRecord(120, { postId: "p1" })] });
    expect((await runReplies(post.deps, { dryRun: false })).note).toMatch(/ningún pedido/);
    const author = deps({ replies: [sentRecord(120, { authorKey: "a1" })] });
    expect((await runReplies(author.deps, { dryRun: false })).note).toMatch(/ningún pedido/);
    const group = deps({ replies: [sentRecord(120, { groupId: "g1" })] });
    expect((await runReplies(group.deps, { dryRun: false })).note).toMatch(/ningún pedido/);
  });

  it("skips what the parser does not understand", async () => {
    const t = deps({ candidates: [candidate({ text: "Busco alojamiento para esta noche cerca de Tres Cruces" })] });
    expect((await runReplies(t.deps, { dryRun: false })).note).toMatch(/ningún pedido/);
    expect(t.deps.comment).not.toHaveBeenCalled();
  });

  it("a refused comment pauses the replies for three days and tells the owner", async () => {
    const t = deps({ result: "refused" });
    await runReplies(t.deps, { dryRun: false });
    expect(t.store.saveMeta).toHaveBeenCalledWith(expect.objectContaining({ pausedUntil: new Date(NOW.getTime() + 72 * 3_600_000).toISOString() }));
    expect(t.deps.notify).toHaveBeenCalledWith(expect.stringMatching(/pausa 72 h/));
  });

  it("a wall pauses the session for every reader", async () => {
    const t = deps({ comment: vi.fn(async () => { throw new FacebookSessionError("x", "checkpoint"); }) });
    const summary = await runReplies(t.deps, { dryRun: false });
    expect(summary.note).toMatch(/checkpoint/);
    expect(t.deps.pauseInstance).toHaveBeenCalledWith(expect.objectContaining({ id: "backup-1" }), 24, "checkpoint");
    expect(t.release).toHaveBeenCalled();
  });

  it("does nothing while paused or switched off", async () => {
    expect((await runReplies(deps({ meta: { pausedUntil: ago(-60), verifiedAt: ago(60), verifiedFinder: COMMENT_FINDER_VERSION } }).deps, { dryRun: false })).note).toMatch(/pausa/);
    expect((await runReplies(deps({ env: { FB_GROUPS_REPLY_ENABLED: "0" } }).deps, { dryRun: false })).note).toMatch(/apagado/);
  });

  it("the first run ever rehearses: types without sending, then lets the next runs send", async () => {
    const t = deps({ meta: null, result: "unconfirmed" });
    const summary = await runReplies(t.deps, { dryRun: false });
    expect((t.deps.comment as ReturnType<typeof vi.fn>).mock.calls[0]![4]).toMatchObject({ submit: false });
    expect(summary).toMatchObject({ status: "dry-run", note: expect.stringMatching(/habilitadas/) });
    expect(t.store.saveMeta).toHaveBeenCalledWith({ verifiedAt: NOW.toISOString(), verifiedFinder: COMMENT_FINDER_VERSION });
    expect(t.saved).toEqual([]);
  });

  it("a new way of finding the box rehearses again before sending", async () => {
    const t = deps({ meta: { verifiedAt: ago(60) }, result: "unconfirmed" });
    await runReplies(t.deps, { dryRun: false });
    expect((t.deps.comment as ReturnType<typeof vi.fn>).mock.calls[0]![4]).toMatchObject({ submit: false });
    expect(t.saved).toEqual([]);
  });

  it("finds the post id the comment box must belong to", () => {
    expect(postIdOfUrl("https://www.facebook.com/groups/1158254596511432/posts/1482170897453132/")).toBe("1482170897453132");
    expect(postIdOfUrl("https://www.facebook.com/groups/1/permalink/1482170897453132/")).toBe("1482170897453132");
    expect(postIdOfUrl("https://www.facebook.com/")).toBeNull();
  });

  it("knows an anonymous post's dialog by its first words", () => {
    expect(postSnippet("Hola buenas, busco alquiler con dos dormitorios, en lo posible que acepten mascotas")).toBe("hola buenas busco alquiler con dos");
    expect(postSnippet("🏠 Busco apto 2 dorm. en Pocitos!!")).toBe("busco apto 2 dorm en pocitos");
    expect(postSnippet("Busco apto")).toBeNull();
    expect(postSnippet(null)).toBeNull();
  });

  it("a rehearsal that finds no box keeps the replies off", async () => {
    const t = deps({ meta: null, result: "no-box" });
    const summary = await runReplies(t.deps, { dryRun: false });
    expect(summary.note).toMatch(/sigue sin enviar/);
    expect(t.store.saveMeta).not.toHaveBeenCalled();
  });

  it("a dry run types without sending and stores nothing", async () => {
    const t = deps({ rules: null });
    const summary = await runReplies(t.deps, { dryRun: true });
    expect(summary.status).toBe("dry-run");
    expect((t.deps.comment as ReturnType<typeof vi.fn>).mock.calls[0]![4]).toMatchObject({ submit: false });
    expect(t.saved).toEqual([]);
    expect(t.store.saveGroupRules).not.toHaveBeenCalled();
  });
});

describe("rulesOf", () => {
  it("Facebook's own template bans it", () => {
    expect(rulesOf("Acerca de Reglas de los administradores 1 No publiques promociones ni spam").promoBanned).toBe(true);
    expect(rulesOf("Reglas del grupo: no se permiten enlaces externos").promoBanned).toBe(true);
  });
  it("rules about respect only, or no rules at all, allow it", () => {
    expect(rulesOf("Reglas del grupo 1 Sé amable y cordial 2 Nada de discursos de odio").promoBanned).toBe(false);
    expect(rulesOf("Acerca de este grupo Grupo para buscar alquiler").promoBanned).toBe(false);
  });
});

describe("replyText", () => {
  it("rotates the texts and says only what the link filters", () => {
    const request = parseRequest("Busco Volkswagen Gol del 2015 en adelante, hasta U$S 9.000")!;
    const texts = [0, 1, 2].map(variant => replyText(request, "L", variant));
    expect(new Set(texts).size).toBe(3);
    for (const text of texts) expect(text).toContain("Volkswagen Gol desde 2015 hasta US$ 9.000");
  });

  it("a rental reads as a sentence in every text, with or without a place", () => {
    for (const ask of ["Busco alquiler en Maldonado", "Busco alquiler con dos dormitorios, que acepten mascotas"]) {
      const request = parseRequest(ask)!;
      for (const variant of [0, 1, 2]) {
        const text = replyText(request, "L", variant);
        expect(text).toContain(describeRequest(request));
        expect(text).not.toMatch(/\b(?:los de|de) (?:en|de|que)\b/);
      }
    }
  });
});

describe("the link card", () => {
  it("names no domain before the link, so Facebook's card is the search's and not the home page's", () => {
    // Facebook previews the FIRST link of a comment: a bare «cambio-uruguay.com» before the
    // filtered search gave the 13/12/2026 comment the home page's card under a rentals search.
    const link = "https://cambio-uruguay.com/alquileres-uruguay?bedrooms=2";
    const asks = ["Busco alquiler con dos dormitorios en Pocitos", "Busco Volkswagen Gol del 2015 en adelante, hasta U$S 9.000"];
    for (const ask of asks) {
      for (const variant of [0, 1, 2]) {
        const text = replyText(parseRequest(ask)!, link, variant);
        const before = text.slice(0, text.indexOf(link));
        expect(before).not.toMatch(/[a-z0-9-]+\.(?:com|uy|net|org)\b|https?:\/\/|www\./i);
        expect(text.endsWith(link)).toBe(true);
      }
    }
  });
});

describe("the job is registered", () => {
  it("in pm2 and in the deploy's list, so it starts on the VPS", () => {
    const root = path.join(__dirname, "..", "..");
    expect(fs.readFileSync(path.join(root, "ecosystem.config.js"), "utf8")).toMatch(/name: "currency-fb-groups-reply"[\s\S]*?script: "dist\/sync_fb_groups_reply\.js"/);
    expect(fs.readFileSync(path.join(root, "scripts", "deploy-backend.sh"), "utf8")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-fb-groups-reply\b/);
  });
});
