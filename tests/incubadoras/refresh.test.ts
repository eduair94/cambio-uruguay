import { describe, expect, it, vi } from "vitest";
import { evaluationHash } from "../../classes/incubadoras/evaluate";
import type { Http } from "../../classes/incubadoras/http";
import { refreshSource, type RefreshDeps } from "../../classes/incubadoras/refresh";
import type { IdeaSource } from "../../classes/incubadoras/sources/source";
import type { EvaluationRecord, IncubatedProject } from "../../classes/incubadoras/types";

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
  hash: evaluationHash({ name: slug, text: sheetText(slug) }),
  model: "claude-opus-5-6",
  evaluatedAt: "2026-12-01",
  ...over,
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

async function run(slugs: string[], over: Partial<RefreshDeps> = {}, broken: string[] = []) {
  const saved: IncubatedProject[] = [];
  const evaluate = vi.fn(async (sheet: { slug: string }) => record(sheet.slug, { evaluatedAt: DAY }));
  const result = await refreshSource(fakeSource(slugs), {
    day: DAY,
    previous: [],
    reviewed: {},
    evaluate,
    onProject: async project => void saved.push(project),
    http: httpFailingOn(broken),
    checkSite: async () => "up",
    ...over,
  });
  return { result, saved, evaluate };
}

const stored = (slug: string, over: Partial<IncubatedProject> = {}): IncubatedProject => ({
  key: `cie-ort:${slug}`,
  source: "cie-ort",
  slug,
  name: slug,
  url: sheetUrl(slug),
  startYear: null,
  site: null,
  listed: true,
  evaluation: record(slug),
  score: 80,
  path: "probar",
  ...over,
});

describe("una corrida", () => {
  it("evalúa sólo lo que no tiene evaluación vigente", async () => {
    const { result, saved, evaluate } = await run(["guardada", "revisada", "nueva"], {
      previous: [stored("guardada")],
      reviewed: { "cie-ort:revisada": record("revisada") },
    });
    expect(evaluate.mock.calls.map(([sheet]) => sheet.slug)).toEqual(["nueva"]);
    expect(saved.map(project => [project.slug, project.score, project.path])).toEqual([
      ["guardada", 80, "probar"],
      ["revisada", 80, "probar"],
      ["nueva", 80, "probar"],
    ]);
    expect(saved[0]!.site).toEqual({ status: "up", checkedAt: DAY });
    expect(result).toMatchObject({ evaluated: 1, pending: [], counts: COUNTS });
  });

  it("con el texto cambiado y la IA caída deja publicada la evaluación anterior", async () => {
    const old = record("a", { hash: "vieja" });
    const { result, saved } = await run(["a"], { previous: [stored("a", { evaluation: old })], evaluate: async () => null });
    expect(saved[0]!.evaluation).toEqual(old);
    expect(result.pending).toEqual(["a"]);
  });

  it("no pasa del tope de evaluaciones pagas", async () => {
    const { result, saved, evaluate } = await run(["a", "b", "c"], { maxEvaluations: 2 });
    expect(evaluate).toHaveBeenCalledTimes(2);
    expect(result.pending).toEqual(["c"]);
    expect(saved[2]).toMatchObject({ slug: "c", evaluation: null, score: null, path: null });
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
