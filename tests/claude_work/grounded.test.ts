import { describe, expect, it } from "vitest";
import { groundedOf } from "../../classes/claude_work/grounded";
import { groundedHeadlines } from "../../classes/gemini";

const pages = ["https://www.bps.gub.uy/bpc/", "https://otro.uy/nota"];

describe("una búsqueda de la OMEN 15 en la forma de las demás", () => {
  it("sus fuentes son las páginas que vio, primero las que cita", () => {
    const reply = groundedOf({ value: { answer: "6864", sources: [{ url: "https://bps.gub.uy/bpc#hoy", says: "La BPC vale $ 6.864." }] }, pages: [...pages].reverse() });
    expect(reply).toMatchObject({ text: "6864", sourceUris: pages });
    expect(groundedHeadlines(reply!, 1)).toEqual([{ title: "La BPC vale $ 6.864.", source: "bps.gub.uy", link: pages[0] }]);
  });

  it("una dirección que no abrió no es una fuente", () => {
    const reply = groundedOf({ value: { answer: "6864", sources: [{ url: "https://inventada.uy", says: "x" }] }, pages });
    expect(reply).toMatchObject({ sourceUris: pages, supports: [] });
  });

  it("no encontrar nada es una respuesta: no se vuelve a preguntar en otro lado", () => {
    expect(groundedOf({ value: { answer: "SIN NOTICIAS", sources: [] }, pages })).toMatchObject({ text: "SIN NOTICIAS", supports: [] });
  });

  it("sin buscar o sin texto no hay respuesta", () => {
    expect(groundedOf({ value: { answer: "6864", sources: [] }, pages: [] })).toBeNull();
    expect(groundedOf({ value: { answer: " ", sources: [{ url: pages[0], says: "x" }] }, pages })).toBeNull();
    expect(groundedOf({ value: null, pages })).toBeNull();
  });
});
