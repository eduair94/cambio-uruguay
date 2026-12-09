import { describe, expect, it } from "vitest";
import {
  ANALYSIS_VERSION,
  buildItem,
  clusterPrompt,
  extractionPrompt,
  normalizeClusters,
  normalizeExtraction,
  rankItems,
  topicRefs,
  verdictFor,
} from "../../classes/tiktokdemand/analyze";
import type { TiktokDemandVideo, VideoAnalysis } from "../../classes/tiktokdemand/types";

const NOW = new Date("2026-12-09T12:00:00Z");

const video = (id: string, over: Partial<TiktokDemandVideo> = {}): TiktokDemandVideo => ({
  videoId: id,
  url: `https://www.tiktok.com/@cuenta/video/${id}`,
  handle: "cuenta",
  caption: "Cuánto cobro de aguinaldo",
  createTime: 1765000000,
  durationSec: 60,
  plays: 1000,
  likes: 10,
  comments: 1,
  shares: 1,
  saves: 10,
  country: "UY",
  suggestedSearches: ["aguinaldo uruguay"],
  hashtags: ["aguinaldo"],
  transcript: { language: "spa-ES", source: "ASR", text: "[0:05] el aguinaldo se cobra en diciembre" },
  transcriptStatus: "ok",
  readAt: NOW,
  firstSeenAt: NOW,
  analysis: null,
  ...over,
});

const analysis = (topics: VideoAnalysis["topics"]): VideoAnalysis => ({ version: ANALYSIS_VERSION, relevant: true, topics, analyzedAt: NOW });

describe("extraction", () => {
  it("prompts with the account, caption, suggested searches and transcript", () => {
    const prompt = extractionPrompt(video("7700000000000000001"));
    expect(prompt).toContain("@cuenta");
    expect(prompt).toContain("aguinaldo uruguay");
    expect(prompt).toContain("[0:05] el aguinaldo");
    expect(extractionPrompt(video("7700000000000000001", { transcript: null }))).toContain("(sin transcripción)");
  });

  it("keeps valid topics, drops question marks, caps topics and claims", () => {
    const read = normalizeExtraction(
      {
        relevant: true,
        topics: [
          { label: "Aguinaldo", question: "¿cuándo se cobra el aguinaldo?", claims: [{ text: "en diciembre", second: 5.7 }, { text: "", second: 1 }] },
          { label: "", question: "x", claims: [] },
          { label: "a", question: "b", claims: [] },
          { label: "c", question: "d", claims: [] },
          { label: "e", question: "f", claims: [] },
        ],
      },
      NOW,
    );
    expect(read.relevant).toBe(true);
    expect(read.topics).toHaveLength(3);
    expect(read.topics[0]).toEqual({ label: "Aguinaldo", question: "cuándo se cobra el aguinaldo", claims: [{ text: "en diciembre", second: 5 }] });
  });

  it("reads anything malformed, or relevant without topics, as not relevant", () => {
    expect(normalizeExtraction(null, NOW)).toMatchObject({ relevant: false, topics: [] });
    expect(normalizeExtraction({ relevant: true, topics: [] }, NOW).relevant).toBe(false);
    expect(normalizeExtraction({ relevant: false, topics: [{ label: "a", question: "b", claims: [] }] }, NOW).topics).toEqual([]);
  });
});

describe("clustering", () => {
  const videos = [
    video("7700000000000000001", { analysis: analysis([{ label: "Aguinaldo", question: "cuando se cobra el aguinaldo", claims: [] }]) }),
    video("7700000000000000002", {
      handle: "otra",
      plays: 50_000,
      saves: 900,
      analysis: analysis([
        { label: "Medio aguinaldo", question: "fecha de cobro del aguinaldo", claims: [{ text: "hasta el 18 de diciembre", second: 12 }] },
        { label: "Peajes", question: "cuanto sale el peaje", claims: [] },
      ]),
    }),
    video("7700000000000000003", { analysis: { version: ANALYSIS_VERSION, relevant: false, topics: [], analyzedAt: NOW } }),
  ];
  const refs = topicRefs(videos);

  it("numbers the topics of relevant videos only", () => {
    expect(refs.map(r => r.ref)).toEqual([0, 1, 2]);
    expect(clusterPrompt(refs)).toContain("1. Medio aguinaldo — fecha de cobro del aguinaldo");
  });

  it("puts every topic in exactly one group, even when Claude repeats, invents or forgets", () => {
    const clusters = normalizeClusters({ groups: [{ label: "Aguinaldo", query: "¿cuándo cobro el aguinaldo?", members: [0, 1, 1, 9] }, { label: "x", query: "y", members: [0] }] }, refs);
    expect(clusters).toEqual([
      { label: "Aguinaldo", query: "cuándo cobro el aguinaldo", members: [0, 1] },
      { label: "Peajes", query: "cuanto sale el peaje", members: [2] },
    ]);
    expect(normalizeClusters(null, refs)).toHaveLength(3);
  });

  it("scores reach, saves and accounts, and sinks what the site covers", () => {
    const [group] = normalizeClusters({ groups: [{ label: "Aguinaldo", query: "cuando cobro el aguinaldo", members: [0, 1] }] }, refs);
    const open = buildItem(group!, refs, { coverage: 0.2, bestPath: null });
    expect(open.verdict).toBe("nueva");
    expect(open.channels).toEqual(["otra", "cuenta"]);
    expect(open.plays).toBe(51_000);
    expect(open.videos[0]!.publishedAt).toBe("2025-12-06");
    expect(open.claims).toEqual([{ text: "hasta el 18 de diciembre", url: videos[1]!.url, second: 12 }]);
    expect(open.searches).toEqual(["aguinaldo uruguay"]);
    const covered = buildItem(group!, refs, { coverage: 0.9, bestPath: "/aguinaldo-uruguay" });
    expect(covered.verdict).toBe("cubierto");
    expect(covered.score).toBeLessThan(open.score);
    expect(rankItems([covered, open]).map(i => i.verdict)).toEqual(["nueva", "cubierto"]);
  });

  it("reads coverage with the search-demand thresholds", () => {
    expect([verdictFor(0), verdictFor(0.4), verdictFor(0.74), verdictFor(0.75)]).toEqual(["nueva", "integrar", "integrar", "cubierto"]);
  });
});
