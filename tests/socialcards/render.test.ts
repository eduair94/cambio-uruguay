import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { CARD_HEIGHT, CARD_WIDTH, renderCardPng, renderCardSvg } from "../../classes/socialcards/render";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

describe("social card render", () => {
  it("draws a data card on plain paper as a 1200×675 PNG", async () => {
    const png = await renderCardPng({
      card: { v: 1, k: "Dólar hoy · lunes 30/11", t: "Dónde conviene cambiar hoy", r: [["BROU", "$ 41,30"]] },
      background: null,
    });
    expect(png.subarray(0, 4).equals(PNG_MAGIC)).toBe(true);
    expect(png.readUInt32BE(16)).toBe(CARD_WIDTH);
    expect(png.readUInt32BE(20)).toBe(CARD_HEIGHT);
  }, 60_000);

  it("sets the figures as text, never as part of a picture", async () => {
    const svg = await renderCardSvg({
      card: { v: 1, t: "El dólar hoy", r: [["Más barato para comprar", "$ 40,05", "Gales"]] },
      background: null,
    });
    // Satori draws glyphs as paths; the check is that the layout produced one path per glyph run
    // and no embedded raster when there is no background.
    expect(svg).toContain("<path");
    expect(svg).not.toContain("<image");
  }, 60_000);

  it("never relies on baseline alignment, which Satori does not implement", () => {
    // On 30/11/2026 the casa name sat to the right of the price with `alignItems: "baseline"`:
    // Satori dropped it to the bottom of the line, it read like a subscript, and the BROU row (no
    // name) had a different shape. Every row is now label line + figure line.
    const source = fs.readFileSync(path.join(__dirname, "../../classes/socialcards/render.ts"), "utf8");
    expect(source).not.toMatch(/alignItems:\s*["']baseline["']/);
  });
});
