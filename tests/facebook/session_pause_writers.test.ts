import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

// A wall seen by ANY Facebook reader pauses that session for every reader (classes/facebook/
// instances.ts, `pauseFacebookInstance`). This ratchet lists the places that handle a lost session
// and fails when one of them stops writing the shared pause, or when a new one appears without it.
const ROOT = path.resolve(__dirname, "../..");
const READERS = [
  "classes/facebook/search.ts",
  "classes/autos/sources/facebookBrowser.ts",
  "sync_armadores.ts",
  "sync_computadoras.ts",
  "sync_rentals_detail.ts",
  "sync_fb_photos.ts",
  "classes/fbgroups/run.ts",
];

/** Lines that handle a FacebookSessionError (a bare rethrow passes it on and does not count). */
function handlers(source: string): number[] {
  const lines = source.split("\n");
  return lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => /instanceof FacebookSessionError/.test(line) && !/^\s*if \(error instanceof FacebookSessionError\) throw error;/.test(line))
    .map(({ index }) => index);
}

describe("every Facebook reader writes the shared pause when its session is lost", () => {
  for (const file of READERS) {
    it(file, () => {
      const lines = fs.readFileSync(path.join(ROOT, file), "utf8").split("\n");
      const sites = handlers(lines.join("\n"));
      expect(sites.length).toBeGreaterThan(0);
      for (const site of sites) {
        const around = lines.slice(Math.max(0, site - 2), site + 7).join("\n");
        // `pauseInstance(` is the same function injected (classes/fbgroups/run.ts).
        expect(around, `${file}:${site + 1}`).toMatch(/pause(?:Facebook)?Instance\(/);
      }
    });
  }

  it("no other file handles a lost session without being on the list", () => {
    const listed = new Set(READERS);
    const walk = (dir: string): string[] =>
      fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(entry => {
        const rel = dir ? `${dir}/${entry.name}` : entry.name;
        return entry.isDirectory() ? walk(rel) : entry.name.endsWith(".ts") ? [rel] : [];
      });
    // The readers live at the root (pm2 entrypoints) and under classes/.
    const roots = fs.readdirSync(ROOT).filter(name => /^sync_.*\.ts$/.test(name));
    const unlisted = [...roots, ...walk("classes")]
      .filter(file => !listed.has(file) && handlers(fs.readFileSync(path.join(ROOT, file), "utf8")).length > 0);
    expect(unlisted).toEqual([]);
  });
});
