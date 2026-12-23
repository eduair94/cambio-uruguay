import { describe, expect, it, vi } from "vitest";
import { keeper } from "../../classes/incubadoras/keeper";
import type { ProjectSheet } from "../../classes/incubadoras/types";

interface Note {
  hash: string;
  day: string;
  text: string;
}
const sheet = (slug: string): ProjectSheet => ({ source: "cie-ort", slug, name: slug, text: slug }) as ProjectSheet;
const note = (hash: string, day: string, text = "guardada"): Note => ({ hash, day, text });

const setup = (over: { reviewed?: Record<string, Note>; answers?: (Note | null)[]; budget?: number; staleBefore?: string } = {}) => {
  const answers = over.answers ?? [];
  const ask = vi.fn(async (item: ProjectSheet) => (answers.length ? answers.shift()! : note(item.slug, "2026-12-23", "nueva")));
  return {
    ask,
    notes: keeper<Note>({
      hashOf: item => item.slug,
      dayOf: item => item.day,
      reviewed: over.reviewed ?? {},
      ask,
      budget: over.budget ?? 5,
      staleBefore: over.staleBefore,
    }),
  };
};

describe("lo que ya se pagó", () => {
  it("no se pregunta de nuevo mientras la ficha no cambie", async () => {
    const { notes, ask } = setup({ reviewed: { "cie-ort:b": note("b", "2026-12-01", "revisada") } });
    expect((await notes.recordFor(sheet("a"), note("a", "2026-12-01")))?.text).toBe("guardada");
    expect((await notes.recordFor(sheet("b"), null))?.text).toBe("revisada");
    expect(ask).not.toHaveBeenCalled();
  });

  it("entre la guardada y la revisada gana la más nueva, y el mismo día la revisada", async () => {
    const reviewed = { "cie-ort:a": note("a", "2026-12-10", "revisada") };
    expect((await setup({ reviewed }).notes.recordFor(sheet("a"), note("a", "2026-12-11")))?.text).toBe("guardada");
    expect((await setup({ reviewed }).notes.recordFor(sheet("a"), note("a", "2026-12-10")))?.text).toBe("revisada");
  });

  it("si la ficha cambió se pregunta, y sin respuesta sigue la anterior", async () => {
    const old = note("texto viejo", "2026-12-01");
    expect((await setup().notes.recordFor(sheet("a"), old))?.text).toBe("nueva");
    const { notes } = setup({ answers: [null] });
    expect(await notes.recordFor(sheet("a"), old)).toBe(old);
    expect(notes.pending).toEqual(["a"]);
  });

  it("una vieja se renueva con el presupuesto que haya, y no queda pendiente si no alcanza", async () => {
    const options = { staleBefore: "2026-01-01", budget: 1 };
    const { notes } = setup(options);
    expect((await notes.recordFor(sheet("a"), note("a", "2025-06-01")))?.text).toBe("nueva");
    expect((await notes.recordFor(sheet("b"), note("b", "2025-06-01")))?.text).toBe("guardada");
    expect(notes.pending).toEqual([]);
  });

  it("el tope cuenta también las preguntas sin respuesta: se pagaron igual", async () => {
    const { notes, ask } = setup({ answers: [null, null, null], budget: 2 });
    for (const slug of ["a", "b", "c"]) await notes.recordFor(sheet(slug), null);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(notes.asked).toBe(2);
    expect(notes.pending).toEqual(["a", "b", "c"]);
  });
});
