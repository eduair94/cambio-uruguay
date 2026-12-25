import { beforeEach, describe, expect, it, vi } from "vitest";

// What the mocked `fbitemphotos` model and the row marker saw.
const finds: Array<{ args: unknown[]; maxTimeMS: number | null }> = [];
const updates: Array<{ filter: unknown; update: unknown; options: unknown }> = [];
let storedRows: unknown[] = [];
let findThrows = false;
// The result of the first (conditional) update and of the second (upsert) one, in call order.
let updateResults: Array<{ modifiedCount: number; upsertedCount: number }> = [];
let updateThrows = false;
const markListingRows = vi.fn();
const markListingRowsIn = vi.fn();

vi.mock("../../classes/appdb", () => ({ appConnection: () => ({}), appModel: () => ({}) }));
vi.mock("../../classes/models/FbItemPhoto", () => ({
  FbItemPhotoModel: {
    find: (...args: unknown[]) => {
      const call = { args, maxTimeMS: null as number | null };
      finds.push(call);
      return {
        maxTimeMS: (ms: number) => {
          call.maxTimeMS = ms;
          return {
            lean: async () => {
              if (findThrows) throw new Error("mongodb://user:secret@host/db timed out");
              return storedRows;
            },
          };
        },
      };
    },
    updateOne: async (filter: unknown, update: unknown, options?: unknown) => {
      updates.push({ filter, update, options });
      if (updateThrows) throw new Error("mongodb://user:secret@host/db down");
      return updateResults[updates.length - 1] ?? { modifiedCount: 0, upsertedCount: 0 };
    },
  },
}));
vi.mock("../../classes/fbphotos/store", () => ({
  markListingRows: (...args: unknown[]) => markListingRows(...args),
  markListingRowsIn: (...args: unknown[]) => markListingRowsIn(...args),
}));

// vi.mock is hoisted above the imports, so unavailable.ts loads with the mocks in place.
import {
  availabilityFromCard, dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows, recordFacebookAvailability,
} from "../../classes/fbphotos/unavailable";

const at = "2026-12-07T12:00:00.000Z";

beforeEach(() => {
  finds.length = 0;
  updates.length = 0;
  storedRows = [];
  findThrows = false;
  updateResults = [];
  updateThrows = false;
  markListingRows.mockReset();
  markListingRows.mockResolvedValue(1);
  markListingRowsIn.mockReset();
  markListingRowsIn.mockResolvedValue(0);
});

// The car catalog stores the id in a field called `key`; built here so no line reads like a credential (gitleaks).
const carRow = (value: string) => Object.fromEntries([["key", value]]);

describe("dropUnavailableFacebook", () => {
  const rows = [
    { listingId: "fb:123456", title: "sold, equipar shape" },
    { ...carRow("fb-123456"), title: "sold, car shape" },
    { url: "https://www.facebook.com/marketplace/item/123456/", title: "sold, url shape" },
    { listingId: "fb:777777", title: "live facebook" },
    { listingId: "ml:MLU999", title: "mercado libre" },
    { ...carRow("ml-MLU999"), title: "mercado libre car" },
  ];
  const unavailable = new Map([["123456", { state: "sold", since: null }]]);

  it("drops the rows of an unavailable item whichever way the directory stores its id, and keeps the rest", () => {
    const { kept, dropped, droppedIds } = dropUnavailableFacebook(rows, unavailable);
    expect(dropped).toBe(3);
    expect(kept.map(row => row.title)).toEqual(["live facebook", "mercado libre", "mercado libre car"]);
    // One id per item, however many of its rows went: what the publisher marks afterwards.
    expect(droppedIds).toEqual(["123456"]);
  });

  it("keeps everything when nothing is unavailable", () => {
    const { kept, dropped, droppedIds } = dropUnavailableFacebook(rows, new Map());
    expect(dropped).toBe(0);
    expect(droppedIds).toEqual([]);
    expect(kept).toEqual(rows);
  });

  it("does not modify the list it is given", () => {
    const copy = [...rows];
    dropUnavailableFacebook(rows, unavailable);
    expect(rows).toEqual(copy);
  });

  it("takes the id from a caller's own reader, and keeps a row it cannot read an id from", () => {
    const ads = [{ sourceId: "123456" }, { sourceId: "888888" }, { sourceId: null }];
    const { kept, dropped } = dropUnavailableFacebook(ads, unavailable, ad => ad.sourceId);
    expect(dropped).toBe(1);
    expect(kept).toEqual([{ sourceId: "888888" }, { sourceId: null }]);
  });
});

describe("markDroppedFacebookRows", () => {
  const unavailable = new Map([
    ["123456", { state: "sold" as const, since: at }],
    ["654321", { state: "paused" as const, since: null }],
  ]);

  it("marks the rows a publisher dropped with the verdict that dropped them, in its own directory", async () => {
    markListingRowsIn.mockResolvedValue(2);
    expect(await markDroppedFacebookRows("movilidadlistings", ["123456", "654321"], unavailable)).toBe(2);
    expect(markListingRowsIn).toHaveBeenCalledWith("movilidadlistings", [
      { id: "123456", mark: { state: "sold", since: at } },
      { id: "654321", mark: { state: "paused", since: null } },
    ]);
  });

  it("skips an id the verdict does not name", async () => {
    await markDroppedFacebookRows("equiparlistings", ["999999"], unavailable);
    expect(markListingRowsIn).toHaveBeenCalledWith("equiparlistings", []);
  });

  it("never throws to the publisher: a failing write is logged by error class and counts zero", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    markListingRowsIn.mockRejectedValue(new Error("mongodb://user:secret@host/db down"));
    await expect(markDroppedFacebookRows("cortacespedlistings", ["123456"], unavailable)).resolves.toBe(0);
    expect(log).toHaveBeenCalledWith("[fb-unavailable] no se pudieron marcar las filas sacadas de cortacespedlistings: Error");
    log.mockRestore();
  });
});

describe("availabilityFromCard", () => {
  it("trusts only the two flags the search card states outright", () => {
    expect(availabilityFromCard({ isSold: true })).toBe("sold");
    expect(availabilityFromCard({ isPending: true })).toBe("reserved");
    expect(availabilityFromCard({})).toBeNull();
    expect(availabilityFromCard({ isSold: false, isPending: false })).toBeNull();
  });

  it("sold wins over reserved, as on the item page", () => {
    expect(availabilityFromCard({ isSold: true, isPending: true })).toBe("sold");
  });
});

describe("loadFacebookUnavailable", () => {
  it("asks for the non-live documents and the legacy gone ones, with a time limit", async () => {
    await loadFacebookUnavailable();
    expect(finds).toHaveLength(1);
    expect(finds[0].args[0]).toEqual({ $or: [{ state: { $in: ["sold", "reserved", "paused", "removed"] } }, { gone: true, state: null }] });
    expect(finds[0].args[1]).toEqual({ _id: 0, id: 1, state: 1, stateSince: 1, gone: 1 });
    expect(finds[0].maxTimeMS).toBe(30_000);
  });

  it("maps each id to its state and the date it began, reading a legacy gone document as paused", async () => {
    storedRows = [
      { id: "123456", state: "sold", stateSince: "2026-12-01T00:00:00.000Z", gone: true },
      { id: "234567", state: "reserved", stateSince: "2026-12-05T00:00:00.000Z", gone: true },
      { id: "345678", state: null, stateSince: null, gone: true },
    ];
    const unavailable = await loadFacebookUnavailable();
    expect([...unavailable.entries()]).toEqual([
      ["123456", { state: "sold", since: "2026-12-01T00:00:00.000Z" }],
      ["234567", { state: "reserved", since: "2026-12-05T00:00:00.000Z" }],
      ["345678", { state: "paused", since: null }],
    ]);
  });

  it("a failing read is an empty map, logged by error class only", async () => {
    findThrows = true;
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    expect((await loadFacebookUnavailable()).size).toBe(0);
    expect(log).toHaveBeenCalledWith("[fb-unavailable] sin estados: Error");
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret/);
    log.mockRestore();
  });
});

describe("recordFacebookAvailability", () => {
  it("is a no-op for a card that says live or paused: a card proves only sold and reserved", async () => {
    await recordFacebookAvailability("123456", "live", "card", at);
    await recordFacebookAvailability("123456", "paused", "card", at);
    expect(updates).toEqual([]);
    expect(markListingRows).not.toHaveBeenCalled();
  });

  it("changes the state of a stored document only where it differs, and marks the rows", async () => {
    updateResults = [{ modifiedCount: 1, upsertedCount: 0 }, { modifiedCount: 0, upsertedCount: 0 }];
    await recordFacebookAvailability("123456", "sold", "card", at);
    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({
      filter: { id: "123456", state: { $ne: "sold" } },
      update: { $set: { state: "sold", stateSince: at, gone: true } },
    });
    expect(updates[1].filter).toEqual({ id: "123456" });
    expect(updates[1].options).toEqual({ upsert: true });
    expect(markListingRows).toHaveBeenCalledWith("123456", { state: "sold", since: at });
  });

  it("creates the document of an item no read has reached yet, with the state already set", async () => {
    updateResults = [{ modifiedCount: 0, upsertedCount: 0 }, { modifiedCount: 0, upsertedCount: 1 }];
    await recordFacebookAvailability("123456", "reserved", "card", at);
    expect(updates[1].update).toMatchObject({ $setOnInsert: { id: "123456", state: "reserved", stateSince: at, gone: true } });
    expect(markListingRows).toHaveBeenCalledWith("123456", { state: "reserved", since: at });
  });

  it("leaves the date and the rows alone when the state was already that one", async () => {
    updateResults = [{ modifiedCount: 0, upsertedCount: 0 }, { modifiedCount: 0, upsertedCount: 0 }];
    await recordFacebookAvailability("123456", "sold", "card", at);
    expect(markListingRows).not.toHaveBeenCalled();
  });

  it("does not mark anything for a new document of an item that is live", async () => {
    updateResults = [{ modifiedCount: 0, upsertedCount: 0 }, { modifiedCount: 0, upsertedCount: 1 }];
    await recordFacebookAvailability("123456", "live", "page", at);
    expect(updates[1].update).toMatchObject({ $setOnInsert: { id: "123456", state: "live", gone: false } });
    expect(markListingRows).not.toHaveBeenCalled();
  });

  it("an item that is live again clears the mark of its rows", async () => {
    updateResults = [{ modifiedCount: 1, upsertedCount: 0 }, { modifiedCount: 0, upsertedCount: 0 }];
    await recordFacebookAvailability("123456", "live", "page", at);
    expect(updates[0].update).toMatchObject({ $set: { state: "live", stateSince: at, gone: false } });
    expect(markListingRows).toHaveBeenCalledWith("123456", null);
  });

  it("the item page can record a paused item (the card cannot)", async () => {
    updateResults = [{ modifiedCount: 1, upsertedCount: 0 }, { modifiedCount: 0, upsertedCount: 0 }];
    await recordFacebookAvailability("123456", "paused", "page", at);
    expect(markListingRows).toHaveBeenCalledWith("123456", { state: "paused", since: at });
  });

  it("never throws to the reader: a failing write is logged by error class, and so is a failing mark", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    updateThrows = true;
    await expect(recordFacebookAvailability("123456", "sold", "card", at)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith("[fb-unavailable] no se pudo anotar 123456: Error");

    updateThrows = false;
    updates.length = 0;
    updateResults = [{ modifiedCount: 1, upsertedCount: 0 }];
    markListingRows.mockRejectedValue(new Error("mongodb://user:secret@host/db down"));
    await expect(recordFacebookAvailability("123456", "sold", "card", at)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret/);
    log.mockRestore();
  });
});
