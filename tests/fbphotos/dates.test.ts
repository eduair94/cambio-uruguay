import { describe, expect, it } from "vitest";
import { facebookCreatedAt } from "../../classes/facebook/graphql";
import { datesToWrite, type KnownDate } from "../../classes/fbphotos/dates";

// When each Marketplace item was published (docs/app/FB_FOTOS.md): which of the dates a reader just
// saw have to be written.
const now = new Date("2026-12-24T12:00:00Z");
const published = "2026-10-05T14:00:00.000Z";
const known = (over: Partial<KnownDate> = {}) =>
  new Map([["1", { id: "1", publishedAt: published, seenAt: new Date("2026-12-23T12:00:00Z"), ...over }]]);

describe("facebookCreatedAt", () => {
  it("reads Facebook's unix seconds and nothing else", () => {
    expect(facebookCreatedAt(1791208800)).toBe(new Date(1791208800 * 1000).toISOString());
    for (const bad of [null, undefined, 0, "", "ayer", Number.NaN]) expect(facebookCreatedAt(bad)).toBeNull();
  });
});

describe("datesToWrite", () => {
  it("writes an item it did not know, once", () => {
    const read = [{ id: "1", createdAt: published }, { id: "1", createdAt: published }];
    expect(datesToWrite(read, new Map(), now)).toEqual([{ id: "1", publishedAt: published, seenAt: now }]);
  });

  it("leaves alone a date it already has", () => {
    expect(datesToWrite([{ id: "1", createdAt: published }], known(), now)).toEqual([]);
  });

  it("writes a date that changed, and renews one the TTL would take", () => {
    const later = "2026-11-01T00:00:00.000Z";
    expect(datesToWrite([{ id: "1", createdAt: later }], known(), now)).toMatchObject([{ publishedAt: later }]);
    expect(datesToWrite([{ id: "1", createdAt: published }], known({ seenAt: new Date("2026-12-01T12:00:00Z") }), now)).toHaveLength(1);
  });

  it("a stored reading fills what is missing and never puts an older date back", () => {
    const read = [{ id: "1", createdAt: "2026-09-01T00:00:00.000Z" }, { id: "2", createdAt: published }];
    expect(datesToWrite(read, known(), now, true)).toEqual([{ id: "2", publishedAt: published, seenAt: now }]);
  });

  it("never writes an item without a date, nor one from the future", () => {
    expect(datesToWrite([{ id: "1" }, { id: "2", createdAt: null }, { id: "3", createdAt: "2027-01-05T00:00:00.000Z" }], new Map(), now)).toEqual([]);
  });
});
