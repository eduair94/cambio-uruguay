import { beforeEach, describe, expect, it, vi } from "vitest";

// What the mocked APP DB saw, per collection.
const calls: Array<{ collection: string; method: string; args: unknown[] }> = [];
let failOn: string | null = null;
let alertRows: unknown[] = [];
let alertsThrow = false;

const collection = (name: string) => ({
  bulkWrite: async (...args: unknown[]) => {
    calls.push({ collection: name, method: "bulkWrite", args });
    if (failOn === name) throw new Error("boom");
    return { modifiedCount: 3 };
  },
  updateMany: async (...args: unknown[]) => {
    calls.push({ collection: name, method: "updateMany", args });
    if (failOn === name) throw new Error("boom");
    return { modifiedCount: name === "equiparlistings" ? 2 : 1 };
  },
  find: (...args: unknown[]) => {
    calls.push({ collection: name, method: "find", args });
    return {
      toArray: async () => {
        if (alertsThrow) throw new Error("down");
        return alertRows;
      },
    };
  },
});

vi.mock("../../classes/appdb", () => ({ appConnection: () => ({ db: { collection } }), appModel: () => ({}) }));
vi.mock("../../classes/models/FbItemPhoto", () => ({
  FbItemPhotoModel: {
    updateMany: async (...args: unknown[]) => {
      calls.push({ collection: "fbitemphotos", method: "updateMany", args });
      return { modifiedCount: 1 };
    },
  },
}));

// vi.mock is hoisted above the imports, so store.ts loads with the mocks in place.
import {
  LISTING_ROW_COLLECTIONS, dropPhotos, loadWatchedItemIds, markListingRows, markListingRowsIn, markListingRowsUpdate,
} from "../../classes/fbphotos/store";

beforeEach(() => {
  calls.length = 0;
  failOn = null;
  alertRows = [];
  alertsThrow = false;
});

describe("markListingRowsUpdate", () => {
  it("sets the state and the date it began on an unavailable item", () => {
    expect(markListingRowsUpdate({ state: "sold", since: "2026-12-07T12:00:00.000Z" })).toEqual({
      $set: { unavailable: { state: "sold", since: "2026-12-07T12:00:00.000Z" } },
    });
  });

  it("removes the mark when the item is live again", () => {
    expect(markListingRowsUpdate(null)).toEqual({ $unset: { unavailable: "" } });
  });
});

describe("markListingRows", () => {
  it("marks every row of the id in the four directories that keep their rows", async () => {
    const modified = await markListingRows("123456", { state: "reserved", since: "2026-12-07T12:00:00.000Z" });
    expect(LISTING_ROW_COLLECTIONS).toEqual(["equiparlistings", "movilidadlistings", "cortacespedlistings", "contenedorlistings", "tecnologialistings", "carpartlistings"]);
    expect(calls.map(call => call.collection)).toEqual([...LISTING_ROW_COLLECTIONS]);
    for (const call of calls) {
      expect(call.method).toBe("updateMany");
      expect(call.args[0]).toEqual({ listingId: { $in: ["fb:123456", "fb-123456"] } });
      expect(call.args[1]).toEqual({ $set: { unavailable: { state: "reserved", since: "2026-12-07T12:00:00.000Z" } } });
    }
    expect(modified).toBe(6);
  });

  it("a failing collection fails the call, after trying the others", async () => {
    failOn = "movilidadlistings";
    await expect(markListingRows("123456", null)).rejects.toThrow("boom");
    expect(calls.map(call => call.collection)).toEqual([...LISTING_ROW_COLLECTIONS]);
  });
});

describe("markListingRowsIn", () => {
  it("writes every mark of one directory in a single unordered bulk write, by row id", async () => {
    const modified = await markListingRowsIn("cortacespedlistings", [
      { id: "123456", mark: { state: "sold", since: "2026-12-07T12:00:00.000Z" } },
      { id: "654321", mark: { state: "paused", since: null } },
    ]);
    expect(modified).toBe(3);
    expect(calls).toEqual([
      {
        collection: "cortacespedlistings",
        method: "bulkWrite",
        args: [
          [
            { updateMany: { filter: { listingId: { $in: ["fb:123456", "fb-123456"] } }, update: { $set: { unavailable: { state: "sold", since: "2026-12-07T12:00:00.000Z" } } } } },
            { updateMany: { filter: { listingId: { $in: ["fb:654321", "fb-654321"] } }, update: { $set: { unavailable: { state: "paused", since: null } } } } },
          ],
          { ordered: false },
        ],
      },
    ]);
  });

  it("does not touch the database without marks", async () => {
    expect(await markListingRowsIn("equiparlistings", [])).toBe(0);
    expect(calls).toEqual([]);
  });

  it("a failing write is thrown to the caller", async () => {
    failOn = "equiparlistings";
    await expect(markListingRowsIn("equiparlistings", [{ id: "123456", mark: { state: "sold", since: null } }])).rejects.toThrow("boom");
  });
});

describe("loadWatchedItemIds", () => {
  it("reads the item ids of the active listing watches", async () => {
    alertRows = [{ filters: { item: "123456" } }, { filters: { item: "7890123" } }, { filters: {} }, { filters: { item: "not-an-id" } }];
    const watched = await loadWatchedItemIds();
    expect([...watched]).toEqual(["123456", "7890123"]);
    expect(calls[0].collection).toBe("rentalalerts");
    expect(calls[0].args[0]).toEqual({ kind: "listing-watch", active: true });
  });

  it("an unreachable alert collection means nobody watches, this run", async () => {
    alertsThrow = true;
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    expect((await loadWatchedItemIds()).size).toBe(0);
    log.mockRestore();
  });
});

describe("dropPhotos", () => {
  it("empties the photos of the records it keeps", async () => {
    await dropPhotos(["1", "2"]);
    expect(calls).toEqual([{ collection: "fbitemphotos", method: "updateMany", args: [{ id: { $in: ["1", "2"] } }, { $set: { photos: [] } }] }]);
  });

  it("does nothing without ids", async () => {
    await dropPhotos([]);
    expect(calls).toEqual([]);
  });
});
