import { describe, expect, it } from "vitest";
import { planDataPages, type StoredDataPage } from "../../classes/datapages/plan";
import type { BuiltDataPage } from "../../classes/datapages/types";

const page = (path: string, over: Partial<BuiltDataPage> = {}): BuiltDataPage => ({
  path,
  keys: {},
  strength: "publish",
  weight: 1,
  tile: { title: path, photo: null, value: "", note: "" },
  groups: [],
  page: { path } as BuiltDataPage["page"],
  ...over,
});
const stored = (docs: { path: string; contentHash: string; live: boolean }[]): StoredDataPage[] =>
  docs.map(({ path, contentHash, live }) => ({ path, contentHash, live }));
const first = (pages: BuiltDataPage[]) => planDataPages("f", pages, [], "2026-12-27");

describe("planDataPages", () => {
  it("writes only what changed", () => {
    const before = first([page("/a"), page("/b")]);
    expect(before.write.map((doc) => doc.path)).toEqual(["/a", "/b"]);
    const again = planDataPages("f", [page("/a"), page("/b", { weight: 2 })], stored(before.write), "2026-12-28");
    expect(again.write.map((doc) => [doc.path, doc.changedOn])).toEqual([["/b", "2026-12-28"]]);
    expect(again).toMatchObject({ unchanged: 1, live: 2, retire: [] });
  });

  it("a page with little data does not open, but one already open stays", () => {
    const weak = page("/a", { strength: "keep" });
    expect(first([weak]).write).toEqual([]);
    const plan = planDataPages("f", [weak], [{ path: "/a", contentHash: "x", live: true }], "2026-12-28");
    expect(plan.write.map((doc) => doc.live)).toEqual([true]);
    // Retired once, it needs the whole bar again.
    expect(planDataPages("f", [weak], [{ path: "/a", contentHash: "x", live: false }], "2026-12-28").write).toEqual([]);
  });

  it("retires the page that ran out of data and brings it back with it", () => {
    const [doc] = first([page("/a")]).write;
    const gone = planDataPages("f", [page("/b")], stored([doc!]), "2026-12-28");
    expect(gone.retire).toEqual(["/a"]);
    const back = planDataPages("f", [page("/a")], stored([{ ...doc!, live: false }]), "2026-12-29");
    expect(back.write.map((other) => other.path)).toEqual(["/a"]);
  });

  it("a run that loses 40 % of the family writes and retires nothing", () => {
    const all = Array.from({ length: 20 }, (_, index) => page(`/p${index}`));
    const before = stored(first(all).write);
    const thin = planDataPages("f", all.slice(0, 11), before, "2026-12-28");
    expect(thin).toMatchObject({ write: [], retire: [], live: 20 });
    expect(thin.refused).toContain("11");
    expect(planDataPages("f", all.slice(0, 12), before, "2026-12-28").refused).toBeNull();
  });
});
