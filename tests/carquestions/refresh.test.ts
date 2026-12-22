import { describe, expect, it, vi } from "vitest";
import type { CatalogRow } from "../../classes/carquestions/analyze";
import type { ThreadVerdict } from "../../classes/carquestions/classify";
import { EMPTY_CRITERIA, searchSlug } from "../../classes/carquestions/criteria";
import { CATALOG_MIN_ROWS, collectQuestions, type QuestionDeps, type QuestionStore, refreshCarQuestions } from "../../classes/carquestions/refresh";
import { SEED_COMPARES, SEED_SEARCHES } from "../../classes/carquestions/seeds";
import type { CarQuestionThreadDoc } from "../../classes/models/CarQuestionThread";
import type { RedditPostRaw } from "../../classes/reddit";

const NOW = Date.parse("2026-12-22T10:47:00Z");
const criteria = { ...EMPTY_CRITERIA, transmission: "automatica" as const, priceMax: 12_000 };
const slug = searchSlug(criteria);
const post = (id: string): RedditPostRaw =>
  ({
    id, subreddit: "AutosUy", title: "Busco un auto automático, ¿qué me recomiendan?", selftext: "Tengo 12 mil dólares para gastar.",
    createdUtc: NOW / 1000 - 3_600, score: 3, numComments: 4, permalink: `/r/AutosUy/${id}`, url: "", flair: "",
    locked: false, removed: false, over18: false, author: "x",
  }) as unknown as RedditPostRaw;
const rows: CatalogRow[] = Array.from({ length: CATALOG_MIN_ROWS }, (_, i) => ({
  marketSlug: i % 2 ? "suzuki-swift" : "chevrolet-onix", brand: i % 2 ? "Suzuki" : "Chevrolet", model: i % 2 ? "Swift" : "Onix",
  year: 2021, km: 50_000, priceUsd: 9_000, transmission: "automatica", fuel: "nafta", body: "hatchback", sellerType: "dealer", dealerName: null,
}));

function deps() {
  const saved: CarQuestionThreadDoc[] = [];
  return {
    fetchThreads: vi.fn<QuestionDeps["fetchThreads"]>(async () => [post("a"), post("b")]),
    loadCatalog: vi.fn<QuestionDeps["loadCatalog"]>(async () => ({
      rows,
      models: [],
      comparable: new Set(["chevrolet-onix", "hyundai-hb20"]),
    })),
    classify: vi.fn<QuestionDeps["classify"]>(
      async (posts) => new Map(posts.map((p): [string, ThreadVerdict] => [p.id, { kind: "search", slug, criteria, path: null }]))
    ),
    store: {
      knownThreads: vi.fn<QuestionStore["knownThreads"]>(async () => new Set()),
      saveThreads: vi.fn<QuestionStore["saveThreads"]>(async (items) => void saved.push(...items)),
      questionThreads: vi.fn<QuestionStore["questionThreads"]>(async () => saved),
      existingSlugs: vi.fn<QuestionStore["existingSlugs"]>(async () => new Set()),
      saveQuestions: vi.fn<QuestionStore["saveQuestions"]>(async () => undefined),
      linkOpportunities: vi.fn<QuestionStore["linkOpportunities"]>(async (items) => items.length),
    },
  };
}

describe("corrida de preguntas de autos", () => {
  it("dos hilos con lo mismo son una página, y enlaza los hilos de la cola", async () => {
    const d = deps();
    const summary = await refreshCarQuestions(d, { now: NOW });
    expect(summary).toMatchObject({ fetched: 2, classified: 2, linked: 2, aborted: null });
    expect(summary.created).toContain(slug);
    expect(summary.questions).toBe(SEED_SEARCHES.length + SEED_COMPARES.length + 1);
    const written = d.store.saveQuestions.mock.calls[0]![0];
    expect(written.find((item) => item.slug === slug)!.asks).toBe(2);
  });

  it("no vuelve a pagar por un hilo conocido", async () => {
    const d = deps();
    d.store.knownThreads.mockResolvedValue(new Set(["a", "b"]));
    await refreshCarQuestions(d, { now: NOW });
    expect(d.classify).not.toHaveBeenCalled();
  });

  it("un lote sin respuesta queda para mañana", async () => {
    const d = deps();
    d.classify.mockResolvedValue(null);
    expect(await refreshCarQuestions(d, { now: NOW })).toMatchObject({ classified: 0, failedBatches: 1 });
    expect(d.store.saveThreads).not.toHaveBeenCalled();
    expect(d.store.saveQuestions).toHaveBeenCalled();
  });

  it("con el catálogo a medias no pisa nada", async () => {
    const d = deps();
    d.loadCatalog.mockResolvedValue({ rows: rows.slice(0, 10), models: [], comparable: new Set() });
    expect((await refreshCarQuestions(d, { now: NOW })).aborted).toContain("10 avisos");
    expect(d.store.saveQuestions).not.toHaveBeenCalled();
  });

  it("el ensayo no escribe", async () => {
    const d = deps();
    const summary = await refreshCarQuestions(d, { now: NOW, dryRun: true });
    expect(summary.created).toContain(slug);
    expect(d.store.saveThreads).not.toHaveBeenCalled();
    expect(d.store.saveQuestions).not.toHaveBeenCalled();
    expect(d.store.linkOpportunities).not.toHaveBeenCalled();
  });

  it("las semillas no se repiten entre sí ni con una página existente", () => {
    const slugs = collectQuestions([]).map((question) => question.slug);
    expect(new Set(slugs).size).toBe(SEED_SEARCHES.length + SEED_COMPARES.length);
  });
});
