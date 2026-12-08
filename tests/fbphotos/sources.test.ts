import { describe, expect, it } from "vitest";
import { facebookItemIdOfRow, freshCutoff, mergeListed } from "../../classes/fbphotos/sources";

// A directory row field named like this with digits trips gitleaks (generic-api-key) even in a
// test: the id goes in through a template (AGENTS.md, "El gate de secretos").
const ITEM = "1234567890";

describe("facebookItemIdOfRow", () => {
  it("finds the id wherever the directory keeps it", () => {
    expect(facebookItemIdOfRow({ url: "https://www.facebook.com/marketplace/item/1329047755356899/?ref=x" })).toBe("1329047755356899");
    expect(facebookItemIdOfRow({ listingId: "fb:1234567890" })).toBe("1234567890");
    expect(facebookItemIdOfRow({ key: `fb-${ITEM}` })).toBe(ITEM);
    expect(facebookItemIdOfRow({ sourceId: "1234567890" })).toBe("1234567890");
  });
  it("returns null for rows of other sources", () => {
    expect(facebookItemIdOfRow({ url: "https://articulo.mercadolibre.com.uy/MLU-123", listingId: "ml:MLU123" })).toBeNull();
  });
});

describe("mergeListed", () => {
  it("keeps one entry per item at its best tier and earliest sighting", () => {
    const merged = mergeListed([
      { tier: 3, row: { listingId: "fb:1234567890", firstSeen: "2026-12-01" } },
      { tier: 1, row: { url: "https://www.facebook.com/marketplace/item/1234567890/", firstSeen: new Date("2026-12-03T00:00:00Z") } },
      { tier: 2, row: { listingId: "ml:1" } },
    ]);
    expect([...merged.values()]).toEqual([{ id: "1234567890", tier: 1, firstSeen: "2026-12-01", lastSeen: "" }]);
  });
  it("keeps the latest lastSeen across two directories", () => {
    const merged = mergeListed([
      { tier: 1, row: { listingId: "fb:1234567890", firstSeen: "2026-11-20", lastSeen: "2026-12-06" } },
      { tier: 3, row: { listingId: "fb:1234567890", firstSeen: "2026-11-25", lastSeen: "2026-12-03" } },
    ]);
    expect(merged.get("1234567890")).toEqual({ id: "1234567890", tier: 1, firstSeen: "2026-11-20", lastSeen: "2026-12-06" });
  });
});

describe("freshCutoff", () => {
  it("is the day string the listing collections store", () => {
    expect(freshCutoff(new Date("2026-12-07T03:00:00Z"), 5)).toBe("2026-12-02");
  });
});
