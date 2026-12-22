import { beforeEach, describe, expect, it, vi } from "vitest";

const saveContacts = vi.hoisted(() => vi.fn(async (_contacts: unknown[]) => 1));
vi.mock("../../classes/advertcontacts/store", () => ({ saveAdvertContacts: saveContacts }));

import { repairStoredFacebookTitles, reviewStoredFacebookTitles } from "../../classes/retail/fbTitleStore";

const keycaps = (digits: string) => [...digits].map((digit) => `${digit}\uFE0F\u20E3`).join("");
const DIRTY = `Máquina cortacésped en Neptunia ${keycaps("099123456")}`; // invented number
const CLEAN = "Máquina cortacésped en Neptunia";

/** The two calls the repair makes, recorded. */
const fakeModel = (rows: unknown[]) => {
  const calls = { filters: [] as unknown[], writes: [] as any[] };
  const model = {
    find: (filter: unknown) => {
      calls.filters.push(filter);
      return { lean: async () => rows };
    },
    bulkWrite: async (ops: unknown[]) => void calls.writes.push(ops),
  };
  return { model: model as any, calls };
};

describe("reviewStoredFacebookTitles", () => {
  it("returns only the titles that carry a contact, with what each should say", () => {
    const rows = [
      { listingId: "fb:1", title: DIRTY },
      { listingId: "fb:2", title: "Bordeadora Husqvarna 128R 28 cc" },
      { listingId: "fb:3", title: undefined as unknown as string },
    ];
    expect(reviewStoredFacebookTitles(rows)).toEqual([{ listingId: "fb:1", from: DIRTY, to: CLEAN }]);
  });

  it("finds nothing left to do in what it already cleaned", () => {
    expect(reviewStoredFacebookTitles([{ listingId: "fb:1", title: CLEAN }])).toEqual([]);
  });
});

describe("repairStoredFacebookTitles", () => {
  beforeEach(() => void saveContacts.mockClear());

  it("saves the number before forgetting it, and rewrites nothing if it could not", async () => {
    const rows = [{ listingId: "fb:123456789", title: DIRTY, lastSeen: "2026-12-01" }, { listingId: "fb:223456789", title: "Tractor 42" }];
    const { model, calls } = fakeModel(rows);
    saveContacts.mockRejectedValueOnce(new Error("sin base"));
    await expect(repairStoredFacebookTitles(model, "2026-11-22")).rejects.toThrow("sin base");
    expect(calls.writes).toEqual([]);

    expect(await repairStoredFacebookTitles(model, "2026-11-22")).toBe(1);
    expect(saveContacts.mock.calls.at(-1)![0]).toEqual([
      expect.objectContaining({ advertId: "fb:123456789", phones: ["+59899123456"], observedAt: "2026-12-01T12:00:00.000Z" }),
    ]);
    expect(calls.writes).toHaveLength(1);
  });

  it("reads Marketplace rows of the window and rewrites only the title, only if it did not change", async () => {
    const { model, calls } = fakeModel([{ listingId: "fb:1", title: DIRTY }, { listingId: "fb:2", title: "Tractor 42" }]);
    expect(await repairStoredFacebookTitles(model, "2026-11-22")).toBe(1);
    expect(calls.filters).toEqual([{ source: "facebook", lastSeen: { $gte: "2026-11-22" } }]);
    expect(calls.writes).toEqual([
      [{ updateOne: { filter: { listingId: "fb:1", title: DIRTY }, update: { $set: { title: CLEAN } } } }],
    ]);
  });

  it("writes nothing when every title is clean", async () => {
    const { model, calls } = fakeModel([{ listingId: "fb:2", title: "Tractor 42" }]);
    expect(await repairStoredFacebookTitles(model, "2026-11-22")).toBe(0);
    expect(calls.writes).toEqual([]);
  });
});
