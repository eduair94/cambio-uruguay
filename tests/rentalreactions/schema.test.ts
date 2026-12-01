import { describe, expect, it } from "vitest";
import { confirmed, type ConfirmAnswer } from "../../classes/rentalreactions/schema";

const answer = (over: Partial<ConfirmAnswer> = {}): ConfirmAnswer => ({
  verdict: "mismo",
  conflicts: [],
  details: [
    { what: "zócalo de azulejos naranjas con rombos", frame: 1, photo: 6 },
    { what: "techo de chapa con vigas de madera", frame: 3, photo: 7 },
  ],
  ...over,
});

describe("confirmed", () => {
  it("links with two placed details and no conflict", () => {
    expect(confirmed(answer(), 3, 5)).toBe(true);
  });
  it("does not link on one detail, a conflict, or any other verdict", () => {
    expect(confirmed(answer({ details: answer().details.slice(0, 1) }), 3, 5)).toBe(false);
    expect(confirmed(answer({ conflicts: ["la ventana del video tiene marco de madera"] }), 3, 5)).toBe(false);
    expect(confirmed(answer({ verdict: "no_se" }), 3, 5)).toBe(false);
    expect(confirmed(null, 3, 5)).toBe(false);
  });
  it("does not count a detail that points at the wrong image or says nothing", () => {
    // photo 2 es un cuadro del video, no una foto del aviso; frame 9 no existe.
    expect(confirmed(answer({ details: [{ what: "zócalo de azulejos naranjas", frame: 1, photo: 2 }, { what: "techo de chapa", frame: 9, photo: 6 }] }), 3, 5)).toBe(false);
    expect(confirmed(answer({ details: [{ what: "piso", frame: 1, photo: 6 }, { what: "techo de chapa con vigas", frame: 2, photo: 7 }] }), 3, 5)).toBe(false);
  });
});
