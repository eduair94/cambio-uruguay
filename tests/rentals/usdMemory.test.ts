import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { liveOrRememberedUsdUyu, recallUsdUyu } from "../../classes/rentals/usdMemory";

let dir = "";
let file = "";
const at = (iso: string) => new Date(iso);
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "usd-memory-"));
  file = path.join(dir, "last_usd_uyu.json");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); vi.restoreAllMocks(); });

describe("liveOrRememberedUsdUyu", () => {
  it("stands in for a rates API that does not answer", () => {
    expect(liveOrRememberedUsdUyu(41.9, at("2026-12-23T22:00:00Z"), file)).toBe(41.9);
    expect(liveOrRememberedUsdUyu(0, at("2026-12-23T23:15:00Z"), file)).toBe(41.9);
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("reusing the rate never makes it younger", () => {
    liveOrRememberedUsdUyu(41.9, at("2026-12-20T00:00:00Z"), file);
    expect(liveOrRememberedUsdUyu(0, at("2026-12-22T23:00:00Z"), file)).toBe(41.9);
    expect(recallUsdUyu(at("2026-12-22T23:00:00Z"), file)?.at).toBe("2026-12-20T00:00:00.000Z");
    expect(liveOrRememberedUsdUyu(0, at("2026-12-23T01:00:00Z"), file)).toBe(0);
  });

  it("answers 0 without a file, with a broken one or with something that is not a dollar", () => {
    const now = at("2026-12-23T23:15:00Z");
    expect(liveOrRememberedUsdUyu(0, now, file)).toBe(0);
    fs.writeFileSync(file, "{");
    expect(liveOrRememberedUsdUyu(0, now, file)).toBe(0);
    fs.writeFileSync(file, JSON.stringify({ usdUyu: 4.19, generatedAt: now.toISOString() }));
    expect(liveOrRememberedUsdUyu(0, now, file)).toBe(0);
  });

  it("a disk that refuses the write does not cost the live rate", () => {
    expect(liveOrRememberedUsdUyu(41.9, at("2026-12-23T22:00:00Z"), path.join(dir, "no", "existe.json"))).toBe(41.9);
  });
});
