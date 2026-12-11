import { describe, expect, it } from "vitest";
import {
  FB_DIRECTORY_SOURCES,
  facebookItemIdOfRow,
  facebookSourceFilter,
  facebookSourceRows,
  freshCutoff,
  mergeListed,
  type FbDirectorySource,
} from "../../classes/fbphotos/sources";

// A directory row field named like this with digits trips gitleaks (generic-api-key) even in a
// test: the id goes in through a template (AGENTS.md, "El gate de secretos").
const ITEM = "1234567890";

describe("facebookItemIdOfRow", () => {
  it("finds the id wherever the directory keeps it", () => {
    expect(facebookItemIdOfRow({ url: "https://www.facebook.com/marketplace/item/1329047755356899/?ref=x" })).toBe("1329047755356899");
    expect(facebookItemIdOfRow({ listingId: "fb:1234567890" })).toBe("1234567890");
    expect(facebookItemIdOfRow({ key: `fb-${ITEM}` })).toBe(ITEM);
    expect(facebookItemIdOfRow({ sourceId: "1234567890" })).toBe("1234567890");
    expect(facebookItemIdOfRow({ listingId: `facebook:${ITEM}` })).toBe(ITEM);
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

describe("rental offers (rentallistings)", () => {
  const NOW = new Date("2026-12-10T12:00:00Z");
  const rentals = FB_DIRECTORY_SOURCES.find(source => source.collection === "rentallistings")!;
  const flat: FbDirectorySource = { collection: "equiparlistings", tier: 3, freshDays: 5 };

  it("is a source, fresh for as long as the directory shows an advert", () => {
    expect(rentals).toMatchObject({ offers: true, freshDays: 10 });
  });

  it("asks by the property's lastSeen (indexed) and by a fresh Facebook offer", () => {
    expect(facebookSourceFilter(rentals, NOW)).toEqual({
      lastSeen: { $gte: "2026-11-30" },
      offers: { $elemMatch: { source: "facebook", lastSeen: { $gte: "2026-11-30" } } },
    });
    expect(facebookSourceFilter(flat, NOW)).toEqual({ source: "facebook", lastSeen: { $gte: "2026-12-05" } });
    expect(facebookSourceFilter({ ...flat, freshDays: null }, NOW)).toEqual({ source: "facebook" });
  });

  it("lists each fresh Facebook offer of a property, never the others", () => {
    const doc = {
      offers: [
        { source: "facebook", url: `https://www.facebook.com/marketplace/item/${ITEM}/`, firstSeen: "2026-11-02", lastSeen: "2026-12-09" },
        { source: "facebook", url: "https://www.facebook.com/marketplace/item/9876543210/", lastSeen: "2026-11-01" },
        { source: "infocasas", url: "https://www.infocasas.com.uy/x/1", lastSeen: "2026-12-09" },
        null,
      ],
    };
    const rows = facebookSourceRows(rentals, doc, NOW);
    expect(rows).toHaveLength(1);
    expect([...mergeListed(rows.map(row => ({ tier: rentals.tier, row }))).values()]).toEqual([
      { id: ITEM, tier: 3, firstSeen: "2026-11-02", lastSeen: "2026-12-09" },
    ]);
    expect(facebookSourceRows(flat, doc, NOW)).toEqual([doc]);
  });
});
