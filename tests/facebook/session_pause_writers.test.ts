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
  "classes/fbgroups/reply.ts",
];

/** Telling a lost session apart, by class or by name. */
const HANDLES = /instanceof FacebookSessionError|\.name\s*===?\s*["']FacebookSessionError["']/;
/** A bare rethrow passes it on and does not count. */
const RETHROW = /^\s*if \((?:error instanceof FacebookSessionError|\(?error(?: as Error)?\)?\.name\s*===?\s*["']FacebookSessionError["'])\) throw error;/;

/** Lines that handle a FacebookSessionError. */
function handlers(source: string): number[] {
  return source
    .split("\n")
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => HANDLES.test(line) && !RETHROW.test(line))
    .map(({ index }) => index);
}

/** Whether the handler at `site` writes the pause in its own next lines (`pauseInstance(` is the same function injected, classes/fbgroups/run.ts). */
function pausedAfter(lines: readonly string[], site: number): boolean {
  return /pause(?:Facebook)?Instance\(/.test(lines.slice(site, site + 7).join("\n"));
}

describe("every Facebook reader writes the shared pause when its session is lost", () => {
  for (const file of READERS) {
    it(file, () => {
      const lines = fs.readFileSync(path.join(ROOT, file), "utf8").split("\n");
      const sites = handlers(lines.join("\n"));
      expect(sites.length).toBeGreaterThan(0);
      for (const site of sites) expect(pausedAfter(lines, site), `${file}:${site + 1}`).toBe(true);
    });
  }

  it("recognises a handler however it tells the error apart, and not a bare rethrow", () => {
    expect(handlers('} catch (error) {\n  if ((error as Error).name === "FacebookSessionError") {\n    note = 1;\n  }')).toEqual([1]);
    expect(handlers("} catch (error) {\n  if (error instanceof FacebookSessionError) {\n")).toEqual([1]);
    expect(handlers("  if (error instanceof FacebookSessionError) throw error;\n")).toEqual([]);
  });

  it("a pause written before the handler does not count for it", () => {
    const source = 'pauseFacebookInstance(x, 6, "login");\n} catch (error) {\n  if (error instanceof FacebookSessionError) {\n    note = 1;\n  }\n}';
    expect(pausedAfter(source.split("\n"), handlers(source)[0]!)).toBe(false);
  });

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
    // Reading every file under classes/ takes a few seconds on a loaded machine.
  }, 60_000);
});
