import { describe, expect, it, vi } from "vitest";
import type { FacebookItem } from "../../classes/facebook/item";
import { effectiveState } from "../../classes/fbphotos/state";
// vi.mock is hoisted above the imports, so store.ts loads with the mocks in place.
import { readUpdate } from "../../classes/fbphotos/store";

vi.mock("../../classes/appdb", () => ({ appConnection: () => ({}), appModel: () => ({}) }));
vi.mock("../../classes/models/FbItemPhoto", () => ({ FbItemPhotoModel: {} }));


const now = new Date("2026-12-07T12:00:00.000Z");
const item: FacebookItem = {
  id: "1",
  readAt: now.toISOString(),
  found: true,
  title: "Tractor",
  description: "Llamar al 099 123 456. Anda bien.",
  photos: [],
  attributes: [
    { name: "Marca", value: "", label: "Husqvarna" },
    { name: "Estado", value: "used_good", label: "Usado - Buen estado" },
  ],
  condition: "used_good",
  conditionLabel: "Usado - Buen estado",
  createdAt: null,
  isSold: false,
  isPending: false,
  isLive: true,
  isHidden: false,
};
const photo = { name: "fb/1/a.jpg", fileId: "f", width: 960, height: 720, bytes: 100 };
const fresh = { failures: 0, state: null, stateSince: null };

describe("readUpdate", () => {
  it("stores the photos, the sanitized description, the condition and the brand", () => {
    const update = readUpdate(item, [photo], { ...fresh, failures: 2 }, now);
    expect(update).toMatchObject({
      found: true, gone: false, photos: [photo], condition: "used_good", conditionLabel: "Usado - Buen estado", brand: "Husqvarna", failures: 0, nextTryAt: null,
    });
    expect(update.description).toContain("Anda bien");
    expect(update.description).not.toMatch(/099/);
  });
  it("counts a page without the listing as a failure and keeps the stored photos", () => {
    const update = readUpdate({ ...item, found: false }, null, { ...fresh, failures: 1 }, now);
    expect(update).toEqual({ readAt: item.readAt, found: false, failures: 2, nextTryAt: "2026-12-10T12:00:00.000Z" });
  });
  it("counts a live listing whose photos could not be copied as a failure", () => {
    expect(readUpdate(item, null, fresh, now).found).toBe(false);
  });
  it("marks a sold listing gone without touching its photos", () => {
    const update = readUpdate({ ...item, isSold: true }, null, fresh, now);
    expect(update).toMatchObject({ found: true, gone: true, state: "sold" });
    expect(update).not.toHaveProperty("photos");
  });

  it("records the state with `gone` meaning anything but live", () => {
    expect(readUpdate(item, [photo], fresh, now)).toMatchObject({ state: "live", gone: false, stateSince: now.toISOString() });
    expect(readUpdate({ ...item, isPending: true }, null, fresh, now)).toMatchObject({ state: "reserved", gone: true });
    expect(readUpdate({ ...item, isHidden: true }, null, fresh, now)).toMatchObject({ state: "paused", gone: true });
  });
  it("keeps stateSince when the state repeats and moves it when it changes", () => {
    const prev = { failures: 0, state: "sold" as const, stateSince: "2026-12-01T00:00:00.000Z" };
    const soldItem = { ...item, isSold: true };
    const reservedItem = { ...item, isPending: true };
    expect(readUpdate(soldItem, null, prev, now).stateSince).toBe("2026-12-01T00:00:00.000Z");
    expect(readUpdate(reservedItem, null, prev, now).stateSince).toBe(now.toISOString());
  });
  it("starts stateSince now when an earlier document had a state but no date", () => {
    const prev = { failures: 0, state: "live" as const, stateSince: null };
    expect(readUpdate(item, [photo], prev, now).stateSince).toBe(now.toISOString());
  });
  it("a failed read leaves state and stateSince untouched", () => {
    const prev = { failures: 0, state: "reserved" as const, stateSince: "x" };
    for (const update of [readUpdate({ ...item, found: false }, null, prev, now), readUpdate(item, null, prev, now)]) {
      expect(update).not.toHaveProperty("state");
      expect(update).not.toHaveProperty("stateSince");
      expect(update).not.toHaveProperty("title");
    }
  });
  it("stores the title for the watch notice, cut at 120 characters", () => {
    expect(readUpdate(item, [photo], fresh, now).title).toBe("Tractor");
    expect(readUpdate({ ...item, title: "x".repeat(300) }, [photo], fresh, now).title).toHaveLength(120);
    expect(readUpdate({ ...item, title: null }, [photo], fresh, now).title).toBeNull();
  });
  it("never cuts an emoji in half at the 120-character limit", () => {
    // 119 letters and then the emoji: slicing UTF-16 units would keep only its first surrogate.
    const title = readUpdate({ ...item, title: `${"x".repeat(119)}🚲🚲` }, [photo], fresh, now).title!;
    expect(title).toBe(`${"x".repeat(119)}🚲`);
    expect(title).not.toMatch(/[\uD800-\uDBFF]$/);
  });
});

describe("effectiveState", () => {
  it("legacy gone without state reads as paused", () => {
    expect(effectiveState({ gone: true })).toBe("paused");
    expect(effectiveState({ gone: false })).toBe("live");
    expect(effectiveState({})).toBe("live");
  });
  it("the stored state wins over `gone`", () => {
    expect(effectiveState({ state: "sold", gone: true })).toBe("sold");
    expect(effectiveState({ state: "live", gone: false })).toBe("live");
    expect(effectiveState({ state: null, gone: true })).toBe("paused");
  });
});
