import { describe, expect, it, vi } from "vitest";
import type { FacebookItem } from "../../classes/facebook/item";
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

describe("readUpdate", () => {
  it("stores the photos, the sanitized description, the condition and the brand", () => {
    const update = readUpdate(item, [photo], 2, now);
    expect(update).toMatchObject({
      found: true, gone: false, photos: [photo], condition: "used_good", conditionLabel: "Usado - Buen estado", brand: "Husqvarna", failures: 0, nextTryAt: null,
    });
    expect(update.description).toContain("Anda bien");
    expect(update.description).not.toMatch(/099/);
  });
  it("counts a page without the listing as a failure and keeps the stored photos", () => {
    const update = readUpdate({ ...item, found: false }, null, 1, now);
    expect(update).toEqual({ readAt: item.readAt, found: false, failures: 2, nextTryAt: "2026-12-10T12:00:00.000Z" });
  });
  it("counts a live listing whose photos could not be copied as a failure", () => {
    expect(readUpdate(item, null, 0, now).found).toBe(false);
  });
  it("marks a sold listing gone without touching its photos", () => {
    const update = readUpdate({ ...item, isSold: true }, null, 0, now);
    expect(update).toMatchObject({ found: true, gone: true });
    expect(update).not.toHaveProperty("photos");
  });
});
