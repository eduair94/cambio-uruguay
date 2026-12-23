import { describe, expect, it } from "vitest";
import { keeper } from "../../classes/incubadoras/keeper";
import type { ProjectSheet } from "../../classes/incubadoras/types";

interface Note {
  hash: string;
  day: string;
  text: string;
}
const sheet = (slug: string): ProjectSheet => ({ source: "cie-ort", slug, name: slug, text: slug }) as ProjectSheet;
const note = (hash: string, day: string, text = "guardada"): Note => ({ hash, day, text });
const notesWith = (reviewed: Record<string, Note> = {}) =>
  keeper<Note>({ hashOf: item => item.slug, dayOf: item => item.day, reviewed });

describe("lo que la IA ya escribió", () => {
  it("vale mientras la ficha no cambie, venga de la base o de la tanda revisada", () => {
    const notes = notesWith({ "cie-ort:b": note("b", "2026-12-01", "revisada") });
    expect(notes.recordFor(sheet("a"), note("a", "2026-12-01"))?.text).toBe("guardada");
    expect(notes.recordFor(sheet("b"), null)?.text).toBe("revisada");
    expect(notes.pending).toEqual([]);
  });

  it("entre la guardada y la revisada gana la más nueva, y el mismo día la revisada", () => {
    const notes = notesWith({ "cie-ort:a": note("a", "2026-12-10", "revisada") });
    expect(notes.recordFor(sheet("a"), note("a", "2026-12-11"))?.text).toBe("guardada");
    expect(notes.recordFor(sheet("a"), note("a", "2026-12-10"))?.text).toBe("revisada");
  });

  it("si la ficha cambió sigue la anterior y queda pendiente", () => {
    const old = note("texto viejo", "2026-12-01");
    const notes = notesWith();
    expect(notes.recordFor(sheet("a"), old)).toBe(old);
    expect(notes.recordFor(sheet("nueva"), null)).toBeNull();
    expect(notes.pending).toEqual(["cie-ort:a", "cie-ort:nueva"]);
  });
});
