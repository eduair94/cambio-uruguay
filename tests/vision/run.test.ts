import { describe, expect, it } from "vitest";
import type { PreparedPhoto } from "../../classes/vision/photos";
import { MAX_CONSECUTIVE_NO_ANSWER, runVisionQueue, type ModelAnswer, type VisionRunDeps } from "../../classes/vision/run";

// El corredor genérico: lo comparten `currency-photo-facts` (tests/photofacts/run.test.ts prueba sus
// cortes de reloj, de plata y de servicio a través de `runPhotoFacts`) y `currency-computadoras-photos`.
// Acá, lo que cada job inyecta: cuántas fotos hacen falta y cómo se lee la respuesta.
interface Subject {
  id: string;
  photos: number;
}

const prepared = (n: number): PreparedPhoto[] =>
  Array.from({ length: n }, (_, index) => ({ url: `u${index}`, index, data: Buffer.from([index]), mimeType: "image/jpeg", width: 960, height: 720, sha1: `s${index}`, dhash: null, resized: false }));

const answer = (raw: unknown): ModelAnswer => ({ raw, model: "claude-haiku-5-5", costUsd: 0.001, usage: { input: 3000, output: 100, cacheRead: 1500, cacheWrite: 0 } });

function deps(overrides: Partial<VisionRunDeps<Subject, { ok: number }>> = {}) {
  const saved: Array<[string, number, number]> = [];
  const failed: Array<[string, string, number]> = [];
  const base: VisionRunDeps<Subject, { ok: number }> = {
    subjects: [{ id: "a", photos: 3 }, { id: "b", photos: 1 }, { id: "c", photos: 0 }],
    prepare: async (subject) => ({ photos: prepared(subject.photos), skipped: { small: 0, duplicate: 0, unreadable: 0, failed: 0 } }),
    ask: async (subject) => answer({ id: subject.id }),
    normalize: (raw, photoCount) => ((raw as { id: string }).id === "b" ? null : { ok: photoCount }),
    save: async (row) => {
      saved.push([row.subject.id, row.result.ok, row.sent.length]);
    },
    fail: async (subject, reason, costUsd) => {
      failed.push([subject.id, reason, costUsd]);
    },
    minPhotos: 1,
    max: 10,
    deadline: Number.POSITIVE_INFINITY,
    monthlyUsd: 5,
    spentUsd: 0,
    ...overrides,
  };
  return { base, saved, failed };
}

describe("runVisionQueue", () => {
  it("la lectura de la respuesta y el mínimo de fotos son del job que la usa", async () => {
    const { base, saved, failed } = deps();
    const summary = await runVisionQueue(base);
    // `normalize` recibe cuántas fotos se mandaron: contra eso se valida cada índice que devuelve el modelo.
    expect(saved).toEqual([["a", 3, 3]]);
    // Una respuesta que no se puede leer se pagó igual; sin fotos utilizables no se pregunta ni se paga.
    expect(failed).toEqual([["b", "unreadable_answer", 0.001], ["c", "no_photos", 0]]);
    expect(summary).toMatchObject({ considered: 3, read: 1, failed: 1, noPhotos: 1, photosSent: 3, costUsd: 0.002, cacheReadTokens: 3000, stop: "done" });
  });

  it("con un mínimo de dos fotos, una sola no alcanza", async () => {
    const { base, saved, failed } = deps({ minPhotos: 2 });
    await runVisionQueue(base);
    expect(saved.map(([id]) => id)).toEqual(["a"]);
    expect(failed).toEqual([["b", "no_photos", 0], ["c", "no_photos", 0]]);
  });

  it("respuestas nulas seguidas cortan la corrida: es el servicio, no los avisos", async () => {
    const subjects = Array.from({ length: 6 }, (_, index) => ({ id: `s${index}`, photos: 2 }));
    const { base, failed } = deps({ subjects, ask: async () => null });
    const summary = await runVisionQueue(base);
    expect(summary.stop).toBe("model");
    expect(failed).toHaveLength(MAX_CONSECUTIVE_NO_ANSWER);
  });
});
