// Las respuestas que el bot redactó y no envió (`status: "dry_run"`) salen en /estadisticas-reddit.
//
// Mientras la cuenta no pueda publicar, son lo único que deja ver si el bot contesta bien. El test
// fija que lleguen a la foto con su texto, ordenadas de la más nueva a la más vieja, y que no se
// cuenten como contestadas: una respuesta que Reddit nunca vio no es una respuesta.
import { describe, expect, it, vi } from "vitest";

const rows = [
  { status: "posted", sub: "uruguay", pagePath: "/a", postTitle: "A", postPermalink: "/r/a", postedAt: new Date("2026-08-20"), replyText: "publicada", commentScore: 1 },
  { status: "dry_run", sub: "uruguay", pagePath: "/b", postTitle: "B", postPermalink: "/r/b", createdAt: new Date("2026-11-10"), replyText: "borrador viejo" },
  { status: "dry_run", sub: "Burises", pagePath: "/c", postTitle: "C", postPermalink: "/r/c", createdAt: new Date("2026-11-18"), replyText: "borrador nuevo" },
  { status: "dry_run", sub: "uruguay", pagePath: "/d", postTitle: "D", postPermalink: "/r/d", createdAt: new Date("2026-11-19") },
  { status: "rejected", rejectReason: "judge", sub: "uruguay", createdAt: new Date("2026-11-19") },
];

const saved: Record<string, unknown>[] = [];

vi.mock("../classes/models/RedditBotReply", () => ({
  RedditBotReplyModel: { find: () => ({ select: () => ({ lean: async () => rows }) }) },
}));
vi.mock("../classes/models/RedditBotStats", () => ({
  RedditBotStatsModel: {
    findOne: () => ({ select: () => ({ lean: async () => null }) }),
    updateOne: async (_q: unknown, update: { $set: Record<string, unknown> }) => {
      saved.push(update.$set);
    },
  },
}));
vi.mock("../classes/redditbot/config", () => ({ botConfig: () => ({ username: "bot" }) }));

describe("redditstats — redactadas y no enviadas", () => {
  it("publica los borradores con texto, del más nuevo al más viejo, sin contarlos como contestados", async () => {
    const { refreshRedditStats } = await import("../classes/redditstats/refresh");
    await refreshRedditStats();
    const doc = saved.at(-1) as {
      drafts: Array<{ postTitle: string; replyText: string }>;
      totals: { answered: number; drafted: number };
      answers: unknown[];
    };

    expect(doc.drafts.map(d => d.postTitle)).toEqual(["C", "B"]);
    expect(doc.drafts[0]!.replyText).toBe("borrador nuevo");
    expect(doc.totals.drafted).toBe(2);
    expect(doc.totals.answered).toBe(1);
    expect(doc.answers).toHaveLength(1);
  });
});
