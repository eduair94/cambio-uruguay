import { describe, expect, it, vi } from "vitest";
import type { Http } from "../../classes/incubadoras/http";
import type { Keeper } from "../../classes/incubadoras/keeper";
import { PageSlugs } from "../../classes/incubadoras/pageSlug";
import { refreshSource, type RefreshDeps } from "../../classes/incubadoras/refresh";
import type { IdeaSource } from "../../classes/incubadoras/sources/source";
import type { Dossier, EvaluationRecord, IncubatedProject } from "../../classes/incubadoras/types";

const DAY = "2026-12-23";
const sheetText = (slug: string) => `La empresa: texto de ${slug}`;
const record = (slug: string, over: Partial<EvaluationRecord> = {}): EvaluationRecord => ({
  sector: "agro",
  outOfScope: false,
  momentPassed: false,
  scores: { demanda: 2, ia: 3, espacio: 2, capital: 3, permisos: 2 },
  idea: "i",
  payer: "p",
  whyNow: "w",
  firstVersion: "f",
  hardPart: "h",
  cheapTest: "t",
  hash: slug,
  model: "claude-opus-5-6",
  evaluatedAt: "2026-12-01",
  ...over,
});

const dossier = (slug: string): Dossier => ({
  story: slug,
  reason: null,
  today: null,
  facts: [],
  archive: null,
  hash: slug,
  model: "claude-opus-5-6",
  researchedAt: DAY,
});

const COUNTS = { stopped: 3, finished: 9, active: null };
const sheetUrl = (slug: string) => `https://fuente.example/${slug}`;

/** Una fuente de mentira: la ficha es el identificador mismo, y «muda-…» no explica el proyecto. */
const fakeSource = (slugs: string[]): IdeaSource => ({
  id: "cie-ort",
  readList: async () => ({ urls: slugs.map(sheetUrl), counts: COUNTS }),
  parseSheet: (slug, url) =>
    slug.startsWith("muda")
      ? null
      : {
          source: "cie-ort",
          slug,
          name: slug,
          url,
          startYear: null,
          website: `https://${slug}.example`,
          accounts: [],
          record: [{ label: "Estado", value: "Suspendido" }],
          text: sheetText(slug),
          people: [],
        },
});

const httpFailingOn = (broken: string[]): Http =>
  ({
    get: async (url: string) => {
      const slug = url.split("/").pop()!;
      if (broken.includes(slug)) throw new Error("HTTP 500");
      return slug;
    },
  }) as unknown as Http;

const keeperOf = <T>(recordFor: Keeper<T>["recordFor"]) => ({ asked: 0, pending: [], recordFor: vi.fn(recordFor) });

async function run(slugs: string[], over: Partial<RefreshDeps> = {}, broken: string[] = []) {
  const saved: IncubatedProject[] = [];
  const evaluations = keeperOf<EvaluationRecord>(async sheet => record(sheet.slug));
  const dossiers = keeperOf<Dossier>(async sheet => dossier(sheet.slug));
  const result = await refreshSource(fakeSource(slugs), {
    day: DAY,
    previous: [],
    pageSlugs: new PageSlugs(),
    evaluations,
    dossiers,
    onProject: async project => void saved.push(project),
    http: httpFailingOn(broken),
    checkSite: async () => "up",
    ...over,
  });
  return { result, saved, evaluations, dossiers };
}

const stored = (slug: string, over: Partial<IncubatedProject> = {}): IncubatedProject => ({
  key: `cie-ort:${slug}`,
  source: "cie-ort",
  slug,
  pageSlug: slug,
  name: slug,
  url: sheetUrl(slug),
  startYear: null,
  website: null,
  accounts: [],
  record: [],
  site: null,
  listed: true,
  evaluation: record(slug),
  dossier: null,
  score: 80,
  path: "probar",
  ...over,
});

describe("una corrida", () => {
  it("junta la ficha, el puntaje, la investigación y el estado del sitio", async () => {
    const { result, saved } = await run(["a"]);
    expect(saved).toEqual([
      {
        key: "cie-ort:a",
        source: "cie-ort",
        slug: "a",
        pageSlug: "a",
        name: "a",
        url: sheetUrl("a"),
        startYear: null,
        website: "https://a.example/",
        accounts: [],
        record: [{ label: "Estado", value: "Suspendido" }],
        site: { status: "up", checkedAt: DAY },
        listed: true,
        evaluation: record("a"),
        dossier: dossier("a"),
        score: 80,
        path: "probar",
      },
    ]);
    expect(result).toEqual({ counts: COUNTS, urls: [sheetUrl("a")], failedSheets: [] });
  });

  it("le pasa a la IA lo que ya estaba guardado", async () => {
    const old = stored("a", { dossier: dossier("a") });
    const { evaluations, dossiers } = await run(["a"], { previous: [old] });
    expect(evaluations.recordFor).toHaveBeenCalledWith(expect.objectContaining({ slug: "a" }), old.evaluation);
    expect(dossiers.recordFor).toHaveBeenCalledWith(expect.objectContaining({ slug: "a" }), old.dossier);
  });

  it.each([null, record("a", { outOfScope: true })])("lo que no se publica no se investiga", async evaluation => {
    const { saved, dossiers } = await run(["a"], { evaluations: keeperOf(async () => evaluation) });
    expect(dossiers.recordFor).not.toHaveBeenCalled();
    expect(saved[0]).toMatchObject({ evaluation, dossier: null });
  });

  it("sin evaluación se guarda la ficha y espera", async () => {
    const { saved } = await run(["a"], { evaluations: keeperOf(async () => null) });
    expect(saved[0]).toMatchObject({ slug: "a", evaluation: null, score: null, path: null });
  });

  it("una ficha que no abre se saltea y las demás se guardan", async () => {
    const { result, saved } = await run(["a", "b"], {}, ["a"]);
    expect(result.failedSheets).toEqual([sheetUrl("a")]);
    expect(saved.map(project => project.slug)).toEqual(["b"]);
  });

  it("una ficha que no explica el proyecto no se publica ni cuenta como falla", async () => {
    const { result, saved } = await run(["muda-1", "b"]);
    expect(result.failedSheets).toEqual([]);
    expect(saved.map(project => project.slug)).toEqual(["b"]);
  });

  it("si falla más de la mitad de las fichas la fuente está caída", async () => {
    await expect(run(["a", "b", "c"], {}, ["a", "b"])).rejects.toThrow("fallaron 2 de 3");
  });

  it("un sitio que no se pudo comprobar conserva la última comprobación", async () => {
    const before = { status: "down" as const, checkedAt: "2026-12-16" };
    const { saved } = await run(["a"], { previous: [stored("a", { site: before })], checkSite: async () => null });
    expect(saved[0]!.site).toEqual(before);
  });

  it("una lista mucho más corta que la guardada corta sin tocar nada", async () => {
    const onProject = vi.fn();
    const previous = ["a", "b", "c", "d"].map(slug => stored(slug));
    await expect(run(["a", "b"], { previous, onProject })).rejects.toThrow("no se toca nada");
    expect(onProject).not.toHaveBeenCalled();
  });
});
