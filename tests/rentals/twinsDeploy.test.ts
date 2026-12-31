import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const ROOT = path.join(__dirname, "..", "..");
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const apps: Array<Record<string, any>> = require(path.join(ROOT, "ecosystem.config.js")).apps;
const appNamed = (name: string) => apps.find(entry => entry.name === name)!;

describe("currency-rental-twins wiring", () => {
  it("runs every two hours as a single fork, started on deploy", () => {
    expect(appNamed("currency-rental-twins")).toMatchObject({ script: "dist/sync_rental_twins.js", cron_restart: "3 */2 * * *", autorestart: false, exec_mode: "fork" });
    expect(read("scripts/deploy-backend.sh")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-rental-twins\b[^)]*\)/);
  });

  it("stays in the shadow: it never writes the directory and nothing served reads its groups", () => {
    const sources = ["classes/rentals/twinStore.ts", "classes/rentals/twinDownload.ts", "sync_rental_twins.ts"].map(read).join("\n");
    expect(sources.split("\n").filter(line => line.includes('"rentallistings"'))).toEqual([expect.stringContaining(".find(")]);
    for (const file of ["classes/rentals/reconcile.ts", "classes/rentals/dedupe.ts", "classes/rentals/store.ts", "sync_rentals.ts"]) expect(read(file)).not.toMatch(/twinStore|rentaltwingroups/);
  });
});
