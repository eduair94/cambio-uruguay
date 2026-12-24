import { describe, expect, it } from "vitest";
import { MissedRunError, missedRunIsTolerable } from "../../sync_movilidad";

// CAMBIO-URUGUAY-BACKEND-29: with the MercadoLibre bridge down for one hour the job kept the stored
// catalogue, as it should, and still exited 1.
describe("missedRunIsTolerable", () => {
  const now = new Date("2026-12-22T03:15:00Z");
  const outage = new MissedRunError("sólo 2 ítems con precio contra 8 guardados");
  it("lets an hourly run go while the last publication is recent", () => {
    expect(missedRunIsTolerable(outage, { fast: true, lastGoodAt: "2026-12-22T01:12:00Z", now })).toBe(true);
  });
  it("fails once the catalogue is hours old, in the daily run, and for any other error", () => {
    expect(missedRunIsTolerable(outage, { fast: true, lastGoodAt: "2026-12-21T20:12:00Z", now })).toBe(false);
    expect(missedRunIsTolerable(outage, { fast: true, lastGoodAt: null, now })).toBe(false);
    expect(missedRunIsTolerable(outage, { fast: false, lastGoodAt: "2026-12-22T01:12:00Z", now })).toBe(false);
    expect(missedRunIsTolerable(new Error("E11000"), { fast: true, lastGoodAt: "2026-12-22T01:12:00Z", now })).toBe(false);
  });
});
