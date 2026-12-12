import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A tiny in-memory collection with the Mongo semantics the store uses: upsert, $set, $setOnInsert,
// $addToSet with $each, $in on scalars and arrays, $ne, $gte/$lt, null matching an absent field,
// array fields matching a scalar, sort by one field and limit.
type Doc = Record<string, unknown>;
function memoryCollection(key: string) {
  const docs: Doc[] = [];
  const test = (value: unknown, condition: unknown): boolean => {
    if (condition === null) return value === null || value === undefined;
    if (condition && typeof condition === "object" && !Array.isArray(condition)) {
      const ops = condition as Record<string, unknown>;
      return Object.entries(ops).every(([op, arg]) => {
        if (op === "$in") return (arg as unknown[]).some(item => (Array.isArray(value) ? value.includes(item) : value === item));
        if (op === "$ne") return Array.isArray(value) ? !value.includes(arg) : value !== arg;
        if (op === "$gte") return String(value) >= String(arg);
        if (op === "$lt") return String(value) < String(arg);
        throw new Error(`op ${op}`);
      });
    }
    return Array.isArray(value) ? value.includes(condition) : value === condition;
  };
  const matches = (doc: Doc, filter: Doc) => Object.entries(filter).every(([field, condition]) => test(doc[field], condition));
  const applyUpdate = (doc: Doc, update: Record<string, Doc>, inserting: boolean) => {
    if (inserting) Object.assign(doc, update.$setOnInsert ?? {});
    Object.assign(doc, update.$set ?? {});
    for (const [field, value] of Object.entries(update.$addToSet ?? {})) {
      const items = value && typeof value === "object" && "$each" in (value as Doc) ? ((value as Doc).$each as unknown[]) : [value];
      const current = (doc[field] as unknown[] | undefined) ?? [];
      doc[field] = [...current, ...items.filter(item => !current.includes(item))];
    }
    for (const [field, value] of Object.entries(update.$inc ?? {})) doc[field] = ((doc[field] as number) ?? 0) + (value as number);
  };
  const query = (rows: Doc[]) => {
    let out = rows;
    const chain = {
      sort: (spec: Record<string, number>) => {
        const [[field, dir]] = Object.entries(spec);
        out = [...out].sort((a, b) => (String(a[field!]) < String(b[field!]) ? -dir! : dir!));
        return chain;
      },
      limit: (n: number) => { out = out.slice(0, n); return chain; },
      maxTimeMS: () => chain,
      lean: async () => out.map(doc => ({ ...doc })),
    };
    return chain;
  };
  return {
    docs,
    updateOne: vi.fn(async (filter: Doc, update: Record<string, Doc>, options?: { upsert?: boolean }) => {
      const doc = docs.find(item => matches(item, filter));
      if (doc) {
        applyUpdate(doc, update, false);
        return { modifiedCount: 1, upsertedCount: 0 };
      }
      if (!options?.upsert) return { modifiedCount: 0, upsertedCount: 0 };
      const created: Doc = { [key]: filter[key] };
      applyUpdate(created, update, true);
      docs.push(created);
      return { modifiedCount: 0, upsertedCount: 1 };
    }),
    find: (filter: Doc) => query(docs.filter(doc => matches(doc, filter))),
    // Awaited directly (driver collections) or through `.lean()` (models).
    findOne: (filter: Doc) => {
      const found = docs.find(doc => matches(doc, filter));
      const value = found ? { ...found } : null;
      return Object.assign(Promise.resolve(value), { lean: async () => value });
    },
    deleteMany: vi.fn(async (filter: Doc) => {
      const keep = docs.filter(doc => !matches(doc, filter));
      const deleted = docs.length - keep.length;
      docs.splice(0, docs.length, ...keep);
      return { deletedCount: deleted };
    }),
  };
}

const posts = memoryCollection("postId");
const groups = memoryCollection("id");
const metas = memoryCollection("key");
vi.mock("../../classes/models/FbGroupPost", () => ({ FbGroupPostModel: posts }));
vi.mock("../../classes/models/FbGroup", () => ({ FbGroupModel: groups }));
vi.mock("../../classes/appdb", () => ({ appConnection: () => ({ db: { collection: () => metas } }), appModel: () => ({}) }));

let store: typeof import("../../classes/fbgroups/store");
beforeAll(async () => {
  store = await import("../../classes/fbgroups/store");
});
import type { FbGroupKind, FbGroupPostDocument, FbGroupPostRaw, FbPostClass } from "../../classes/fbgroups/types";

const doc = (over: Partial<FbGroupPostDocument>): FbGroupPostDocument => ({
  postId: "p1", groupIds: ["g1"], groupKind: "alquiler", url: null, createdAt: null, firstSeen: "", lastSeen: "", authorKey: "k1",
  text: "Alquilo", attachmentTitle: null, sale: null, marketplaceItemId: null, marketplaceItemFrom: null, itemLinkInText: null, photos: [], photoHashes: [], kind: "alquiler",
  kindReason: "x", category: null, copyKeys: [], copyOf: null, suspectOf: null, ...over,
});

beforeEach(() => {
  posts.docs.splice(0);
  groups.docs.splice(0);
  metas.docs.splice(0);
});

describe("upsertPost", () => {
  it("one document per post, whichever groups it was read in, keeping the first sighting", async () => {
    expect(await store.upsertPost(doc({ groupIds: ["g1"] }), new Date("2026-12-10T10:00:00Z"))).toBe("new");
    expect(await store.upsertPost(doc({ groupIds: ["g2"], text: "otro" }), new Date("2026-12-11T10:00:00Z"))).toBe("seen");
    expect(posts.docs).toHaveLength(1);
    expect(posts.docs[0]).toMatchObject({ groupIds: ["g1", "g2"], firstSeen: "2026-12-10T10:00:00.000Z", lastSeen: "2026-12-11T10:00:00.000Z", text: "Alquilo" });
  });

  it("a copy adds its group to the original", async () => {
    await store.upsertPost(doc({ postId: "p1", groupIds: ["g1"], copyKeys: ["item:5"] }), new Date("2026-12-10T10:00:00Z"));
    const original = await store.findCopyOf(["item:5"], "p2");
    expect(original).toBe("p1");
    await store.upsertPost(doc({ postId: "p2", groupIds: ["g2"], copyKeys: ["item:5"], copyOf: original }), new Date("2026-12-11T10:00:00Z"));
    expect(posts.docs.find(item => item.postId === "p1")).toMatchObject({ groupIds: ["g1", "g2"], lastSeen: "2026-12-11T10:00:00.000Z" });
    // A copy is never the original of another copy.
    expect(await store.findCopyOf(["item:5"], "p3")).toBe("p1");
  });
});

describe("re-reading", () => {
  it("a copy read again keeps its original seen and adds the group to it", async () => {
    await store.upsertPost(doc({ postId: "p1", groupIds: ["g1"] }), new Date("2026-12-10T10:00:00Z"));
    await store.upsertPost(doc({ postId: "p2", groupIds: ["g2"], copyOf: "p1" }), new Date("2026-12-10T11:00:00Z"));
    // The job only looks for an original when a post is new: a re-read comes with copyOf null.
    await store.upsertPost(doc({ postId: "p2", groupIds: ["g3"], copyOf: null }), new Date("2026-12-20T10:00:00Z"));
    expect(posts.docs.find(item => item.postId === "p1")).toMatchObject({ groupIds: ["g1", "g2", "g3"], lastSeen: "2026-12-20T10:00:00.000Z" });
  });

  it("knows which posts are stored at all, whichever group they came from", async () => {
    await store.upsertPost(doc({ postId: "a", groupIds: ["g1"] }), new Date("2026-12-10T10:00:00Z"));
    expect([...(await store.storedPostIds(["a", "b"]))]).toEqual(["a"]);
    expect([...(await store.storedPostIds([]))]).toEqual([]);
  });

  it("counts a group's new posts with each read", async () => {
    await store.saveJoinedGroups([{ id: "g1", name: "Alquileres", joinState: "MEMBER" }], new Date("2026-12-12T10:00:00Z"));
    await store.markGroupRead("g1", { lastReadAt: "2026-12-12T10:00:00.000Z" }, 4);
    await store.markGroupRead("g1", { lastReadAt: "2026-12-12T12:00:00.000Z" }, 2);
    expect(groups.docs[0]).toMatchObject({ reads: 2, posts: 6 });
  });
});

describe("the reads of a group", () => {
  it("knows the posts it already stored for a group, recently", async () => {
    await store.upsertPost(doc({ postId: "old", groupIds: ["g1"] }), new Date("2026-11-01T10:00:00Z"));
    await store.upsertPost(doc({ postId: "new", groupIds: ["g1"] }), new Date("2026-12-11T10:00:00Z"));
    await store.upsertPost(doc({ postId: "other", groupIds: ["g2"] }), new Date("2026-12-11T10:00:00Z"));
    expect([...(await store.knownPostIds("g1", 7, new Date("2026-12-12T10:00:00Z")))]).toEqual(["new"]);
  });

  it("finds other authors' posts that share a photo", async () => {
    await store.upsertPost(doc({ postId: "p9", authorKey: "k2", photoHashes: ["h1"] }), new Date());
    expect(await store.photoNeighbours(["h1", "h5"])).toEqual([{ postId: "p9", authorKey: "k2", photoHashes: ["h1"] }]);
    expect(await store.photoNeighbours([])).toEqual([]);
  });

  it("saves the joined groups with their kind and never forgets one that did not come", async () => {
    await store.saveJoinedGroups([{ id: "900", name: "Compra venta inventada", joinState: "MEMBER" }], new Date("2026-12-11T10:00:00Z"));
    await store.saveJoinedGroups([{ id: "901", name: "Vecinos", joinState: null }], new Date("2026-12-12T10:00:00Z"));
    const loaded = await store.loadGroups();
    expect(loaded.map(group => [group.id, group.kind])).toEqual([["900", "compraventa"], ["901", "mixto"]]);
  });

  it("stops reading a group the groups page has not listed for more than 3 days (left, removed or deleted)", async () => {
    await store.saveJoinedGroups([{ id: "910", name: "Ya no", joinState: "MEMBER" }], new Date("2026-12-01T10:00:00Z"));
    await store.saveJoinedGroups([{ id: "911", name: "Sigue", joinState: "MEMBER" }], new Date("2026-12-12T10:00:00Z"));
    const loaded = (await store.loadGroups()).map(group => group.id);
    expect(loaded).toContain("911");
    expect(loaded).not.toContain("910");
  });
});

describe("what each group yields", () => {
  it("counts a group's stored posts and those that are not `otro`, for every group a post was seen in", async () => {
    await store.saveJoinedGroups([{ id: "920", name: "Vecinos del km 16", joinState: "MEMBER" }, { id: "921", name: "Gatos", joinState: "MEMBER" }], new Date());
    await store.upsertPost(doc({ postId: "y1", groupIds: ["920"], kind: "producto" }), new Date());
    await store.upsertPost(doc({ postId: "y2", groupIds: ["920", "921"], kind: "otro" }), new Date());
    const loaded = Object.fromEntries((await store.loadGroups()).map(group => [group.id, [group.stored, group.useful]]));
    expect(loaded["920"]).toEqual([2, 1]);
    expect(loaded["921"]).toEqual([1, 0]);
  });

  it("sorts stored posts again with new rules and says how many changed kind", async () => {
    await store.upsertPost(doc({ postId: "r1", groupKind: "compraventa", text: "mesa de vidrio $1300", kind: "otro", kindReason: "ninguna regla" }), new Date());
    await store.upsertPost(doc({ postId: "r2", groupKind: "compraventa", text: "Buen día a todos", kind: "otro", kindReason: "ninguna regla" }), new Date());
    // The rules themselves are classify.test.ts's: here, one that sees a price, and what it is handed.
    const seen: Array<[string | null, string]> = [];
    const rules = (post: FbGroupPostRaw, kind: FbGroupKind): FbPostClass => {
      seen.push([post.text, kind]);
      return post.text?.includes("$") ? { kind: "producto", reason: "precio" } : { kind: "otro", reason: "ninguna regla" };
    };
    expect(await store.reclassifyPosts(rules)).toBe(1);
    expect(seen).toContainEqual(["mesa de vidrio $1300", "compraventa"]);
    expect(posts.docs.find(item => item.postId === "r1")).toMatchObject({ kind: "producto", kindReason: "precio", category: null });
    expect(posts.docs.find(item => item.postId === "r2")).toMatchObject({ kind: "otro", kindReason: "ninguna regla" });
    expect(await store.reclassifyPosts(rules)).toBe(0);
  });
});

describe("prunePosts", () => {
  it("deletes only what nobody saw in 45 days and returns its photos", async () => {
    const photo = { name: "fbg/old/a.jpg", fileId: "f", width: null, height: null, bytes: 1 };
    await store.upsertPost(doc({ postId: "old", photos: [photo] }), new Date("2026-10-01T10:00:00Z"));
    await store.upsertPost(doc({ postId: "new" }), new Date("2026-12-01T10:00:00Z"));
    const result = await store.prunePosts(new Date("2026-12-12T10:00:00Z"));
    expect(result).toEqual({ deleted: 1, photos: [photo] });
    expect(posts.docs.map(item => item.postId)).toEqual(["new"]);
  });
});

describe("the job's state", () => {
  it("reads back what it saved", async () => {
    expect(await store.readMeta()).toBeNull();
    await store.saveMeta({ day: "2026-12-12", pages: 3 });
    await store.saveMeta({ pausedUntil: "2026-12-12T12:00:00.000Z" });
    expect(await store.readMeta()).toMatchObject({ day: "2026-12-12", pages: 3, pausedUntil: "2026-12-12T12:00:00.000Z" });
  });
});
