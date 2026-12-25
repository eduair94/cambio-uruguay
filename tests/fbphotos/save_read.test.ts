import { beforeEach, describe, expect, it, vi } from "vitest";

// A tiny in-memory `fbitemphotos`: enough of Mongo's update semantics (upsert, $set, $setOnInsert,
// `$ne`, `null` matching an absent field, `$or`) to run the photo job's write and a card reader's
// write against the same document, in the order a race would put them.
type Doc = Record<string, unknown>;
const docs = new Map<string, Doc>();
const rowMarks: Array<{ id: string; update: unknown }> = [];

const matches = (doc: Doc, filter: Record<string, unknown>): boolean =>
  Object.entries(filter).every(([field, condition]) => {
    if (field === "$or") return (condition as Array<Record<string, unknown>>).some(branch => matches(doc, branch));
    if (condition && typeof condition === "object" && "$ne" in condition) return doc[field] !== (condition as { $ne: unknown }).$ne;
    if (condition === null) return doc[field] === null || doc[field] === undefined;
    return doc[field] === condition;
  });

const apply = (filter: Record<string, unknown>, update: Record<string, Doc>, upsert: boolean) => {
  const doc = docs.get(filter.id as string);
  if (doc && matches(doc, filter)) {
    const before = { ...doc };
    Object.assign(doc, update.$set ?? {});
    return { before, modifiedCount: 1, upsertedCount: 0 };
  }
  if (!doc && upsert) {
    docs.set(filter.id as string, { ...(update.$setOnInsert ?? {}), ...(update.$set ?? {}) });
    return { before: null, modifiedCount: 0, upsertedCount: 1 };
  }
  return { before: null, modifiedCount: 0, upsertedCount: 0 };
};

vi.mock("../../classes/appdb", () => ({
  appConnection: () => ({
    db: {
      collection: () => ({
        updateMany: async (filter: { listingId: string }, update: unknown) => {
          rowMarks.push({ id: filter.listingId, update });
          return { modifiedCount: 1 };
        },
      }),
    },
  }),
  appModel: () => ({}),
}));
vi.mock("../../classes/models/FbItemPhoto", () => ({
  FbItemPhotoModel: {
    updateOne: async (filter: Record<string, unknown>, update: Record<string, Doc>, options?: { upsert?: boolean }) => {
      const result = apply(filter, update, !!options?.upsert);
      return { modifiedCount: result.modifiedCount, upsertedCount: result.upsertedCount };
    },
    findOneAndUpdate: (filter: Record<string, unknown>, update: Record<string, Doc>, options: { returnDocument?: string }) => ({
      lean: async () => {
        expect(options.returnDocument).toBe("before");
        return apply(filter, update, false).before;
      },
    }),
  },
}));

// vi.mock is hoisted above the imports, so the modules load with the mocks in place.
import type { FacebookItem } from "../../classes/facebook/item";
import { readUpdate, saveRead } from "../../classes/fbphotos/store";
import { recordFacebookAvailability } from "../../classes/fbphotos/unavailable";

const runStart = new Date("2026-12-07T12:00:00.000Z");
const cardAt = "2026-12-07T12:03:00.000Z";
const item: FacebookItem = {
  id: "123456",
  readAt: "2026-12-07T12:05:00.000Z",
  found: true,
  title: "Tractor",
  description: null,
  photos: [],
  attributes: [],
  condition: null,
  conditionLabel: null,
  createdAt: null,
  isSold: false,
  isPending: false,
  isLive: true,
  isHidden: false,
  removed: false,
};
const photo = { name: "fb/123456/a.jpg", fileId: "f", width: 960, height: 720, bytes: 100 };
const read = (flags: Partial<FacebookItem>, photos: typeof photo[] | null = null) => readUpdate({ ...item, ...flags }, photos, { failures: 0 }, runStart);

beforeEach(() => {
  docs.clear();
  rowMarks.length = 0;
});

describe("saveRead", () => {
  it("moves the state of a stored document and returns the state it left, with the new date", async () => {
    docs.set("123456", { id: "123456", state: "live", gone: false, stateSince: "2026-11-01T00:00:00.000Z" });
    const moved = await saveRead("123456", read({ isSold: true }), runStart);
    expect(moved).toEqual({ before: "live", since: runStart.toISOString() });
    expect(docs.get("123456")).toMatchObject({ state: "sold", gone: true, stateSince: runStart.toISOString(), found: true, title: "Tractor" });
  });

  it("keeps the date and returns null when the same state is read again", async () => {
    docs.set("123456", { id: "123456", state: "reserved", gone: true, stateSince: "2026-12-01T00:00:00.000Z" });
    expect(await saveRead("123456", read({ isPending: true }), runStart)).toBeNull();
    expect(docs.get("123456")).toMatchObject({ state: "reserved", stateSince: "2026-12-01T00:00:00.000Z", readAt: item.readAt });
  });

  // The race the run's snapshot could not see: the job loaded this item as live at the start of the
  // run, a card reader recorded it reserved while the run was reading, and then the page said
  // reserved too. One state change is one event (`<id>~reserved~<stateSince>`), so the date the card
  // wrote must survive, and the rows the card already marked need no second mark.
  it("a state another writer recorded between the run's snapshot and this write keeps its date", async () => {
    docs.set("123456", { id: "123456", state: "live", gone: false, stateSince: "2026-11-01T00:00:00.000Z" });
    await recordFacebookAvailability("123456", "reserved", "card", cardAt);
    expect(rowMarks).toHaveLength(4); // one per directory that keeps rows
    expect(await saveRead("123456", read({ isPending: true }), runStart)).toBeNull();
    expect(docs.get("123456")).toMatchObject({ state: "reserved", stateSince: cardAt });
    expect(rowMarks).toHaveLength(4); // no second mark
  });

  it("and a card that comes after the page read keeps the page's date", async () => {
    docs.set("123456", { id: "123456", state: "live", gone: false, stateSince: "2026-11-01T00:00:00.000Z" });
    expect(await saveRead("123456", read({ isPending: true }), runStart)).toEqual({ before: "live", since: runStart.toISOString() });
    await recordFacebookAvailability("123456", "reserved", "card", cardAt);
    expect(docs.get("123456")).toMatchObject({ state: "reserved", stateSince: runStart.toISOString() });
    expect(rowMarks).toHaveLength(0);
  });

  it("a legacy gone record read as paused moves to a dated paused, and reads as paused before it", async () => {
    docs.set("123456", { id: "123456", gone: true });
    expect(await saveRead("123456", read({ isHidden: true }), runStart)).toEqual({ before: "paused", since: runStart.toISOString() });
    expect(docs.get("123456")).toMatchObject({ state: "paused", stateSince: runStart.toISOString() });
  });

  it("dates a state stored without a date, without calling it a change", async () => {
    docs.set("123456", { id: "123456", state: "live", gone: false, stateSince: null });
    expect(await saveRead("123456", read({}, [photo]), runStart)).toEqual({ before: "live", since: runStart.toISOString() });
    expect(docs.get("123456")).toMatchObject({ state: "live", stateSince: runStart.toISOString() });
  });

  it("creates the record of an item never read, which was live for the directories", async () => {
    expect(await saveRead("123456", read({ isSold: true }), runStart)).toEqual({ before: "live", since: runStart.toISOString() });
    expect(docs.get("123456")).toMatchObject({ id: "123456", state: "sold", gone: true, stateSince: runStart.toISOString() });
  });

  it("a failed read stores the failure and never touches the state", async () => {
    docs.set("123456", { id: "123456", state: "reserved", gone: true, stateSince: "2026-12-01T00:00:00.000Z" });
    expect(await saveRead("123456", read({ found: false }), runStart)).toBeNull();
    expect(docs.get("123456")).toMatchObject({ state: "reserved", stateSince: "2026-12-01T00:00:00.000Z", found: false, failures: 1 });
  });
});
