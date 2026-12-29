import { describe, expect, it } from "vitest";
import { refuseInvertedRanges, safe } from "../src/output";

describe("inverted ranges", () => {
  it.each([
    { priceMinUsd: 20000, priceMaxUsd: 5000 },
    { yearMin: 2020, yearMax: 2010 },
    { minPriceUyu: 9, maxPriceUyu: 1 },
    { minPrice: 9, maxPrice: 1 },
    { ccMin: 600, ccMax: 100 },
  ])("are refused before asking the site: %o", async (input) => {
    let asked = false;
    const out = await safe(async () => {
      asked = true;
      return { text: "", data: {} };
    })(input);
    expect(out).toMatchObject({ isError: true });
    expect(JSON.stringify(out)).toContain("revisá el rango");
    expect(asked).toBe(false);
  });

  it.each([{ yearMin: 2020, yearMax: 2020 }, { priceMinUsd: 5 }, { minBedrooms: 3, maxPrice: 1 }, { administrator: 5, administrator2: 1 }, {}])("lets the rest pass: %o", (input) => {
    expect(() => refuseInvertedRanges(input)).not.toThrow();
  });
});
