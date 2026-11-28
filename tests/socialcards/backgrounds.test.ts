import { describe, expect, it } from "vitest";
import { imagePrompt, requestHash, validScene } from "../../classes/socialcards/backgrounds";

describe("validScene", () => {
  it("keeps one drawable scene, flattened to one line", () => {
    expect(validScene("A kitchen table in Montevideo,\n  with a stack of bills and a mate.")).toBe(
      "A kitchen table in Montevideo, with a stack of bills and a mate."
    );
  });

  it("refuses what is too short to draw or too long to be one scene", () => {
    expect(validScene("A coin.")).toBeNull();
    expect(validScene("x ".repeat(400))).toBeNull();
    expect(validScene(undefined)).toBeNull();
  });
});

describe("imagePrompt", () => {
  it("always carries the house style and the exclusions", () => {
    const p = imagePrompt("A bus stop on the Rambla at dawn.");
    expect(p).toMatch(/intaglio engraving/);
    expect(p).toMatch(/left 45% is empty/);
    expect(p).toMatch(/no text, letters, digits/);
    expect(p).toContain("A bus stop on the Rambla at dawn.");
  });
});

describe("requestHash", () => {
  it("changes when the post changes and only then", () => {
    const a = requestHash({ key: "x-guia:a", text: "uno" });
    expect(requestHash({ key: "x-guia:a", text: "uno" })).toBe(a);
    expect(requestHash({ key: "x-guia:a", text: "dos" })).not.toBe(a);
    expect(requestHash({ key: "dato:dolar:0", scene: "A counter." })).not.toBe(a);
  });
});
