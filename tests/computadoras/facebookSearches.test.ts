import { describe, expect, it } from "vitest";
import { FB_INTERIOR_QUERIES, facebookSearches } from "../../classes/computadoras/sources/facebook";
import { UY_INTERIOR_ANCHORS } from "../../classes/facebook/anchors";
import { marketplaceListUrl } from "../../classes/facebook/search";

describe("facebookSearches", () => {
  it("the daily run also reads every department capital as a town, last", () => {
    const searches = facebookSearches({ fast: false });
    const interior = searches.filter((search) => search.location !== "montevideo");
    const anchors = UY_INTERIOR_ANCHORS.filter((anchor) => anchor !== "canelones");
    expect(interior).toHaveLength(anchors.length * FB_INTERIOR_QUERIES.length);
    expect(new Set(interior.map((search) => search.location))).toEqual(new Set(anchors));
    // Last, so a cut by the clock costs these and not Montevideo's lists.
    expect(searches.slice(-interior.length)).toEqual(interior);
    for (const search of interior) {
      expect(search.narrow).toBe(true);
      expect(marketplaceListUrl(search)).toMatch(/\/search\?query=[^&]+&radius=40$/);
    }
  });

  it("the hourly run stays a rotating slice from Montevideo", () => {
    const searches = facebookSearches({ fast: true, rotation: 3 });
    expect(searches).toHaveLength(6);
    expect(searches.every((search) => search.location === "montevideo")).toBe(true);
  });
});
