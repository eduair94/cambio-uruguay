import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const ROOT = path.join(__dirname, "..", "..");
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");

describe("used-car job wiring", () => {
  it("runs the daily and hourly jobs through the same exclusive wrapper", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const apps = require(path.join(ROOT, "ecosystem.config.js")).apps
      .filter((app: { name: string }) => app.name === "currency-autos" || app.name === "currency-autos-hourly");
    expect(apps).toHaveLength(2);
    for (const app of apps) {
      expect(app).toMatchObject({ script: "scripts/run-autos.sh", interpreter: "bash", autorestart: false, exec_mode: "fork" });
    }
    expect(apps.find((app: { name: string }) => app.name === "currency-autos-hourly").args).toBe("--fast");
  });
  it("reads the price guide as its own single daily job, started on deploy", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const guide = require(path.join(ROOT, "ecosystem.config.js")).apps.find((app: { name: string }) => app.name === "currency-autos-guide");
    expect(guide).toMatchObject({ script: "dist/sync_autos_guide.js", autorestart: false, exec_mode: "fork", cron_restart: "13 5 * * *" });
    expect(read("scripts/deploy-backend.sh")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-autos-guide\b[^)]*\)/);
  });
  it("reads Latin NCAP once a week before the daily publish, started on deploy", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const ncap = require(path.join(ROOT, "ecosystem.config.js")).apps.find((app: { name: string }) => app.name === "currency-autos-ncap");
    expect(ncap).toMatchObject({ script: "dist/sync_autos_ncap.js", autorestart: false, exec_mode: "fork", cron_restart: "23 5 * * 1" });
    expect(read("scripts/deploy-backend.sh")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-autos-ncap\b[^)]*\)/);
    expect(read("sync_autos_ncap.ts").split("\n").find(line => line.startsWith("import"))).toBe('import "./sentry_job";');
  });
  it("reads the 0 km adverts once a day away from the used sweep, started on deploy", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const job = require(path.join(ROOT, "ecosystem.config.js")).apps.find((app: { name: string }) => app.name === "currency-autos-0km");
    expect(job).toMatchObject({ script: "dist/sync_autos_new.js", autorestart: false, exec_mode: "fork", cron_restart: "11 3 * * *" });
    expect(read("scripts/deploy-backend.sh")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-autos-0km\b[^)]*\)/);
    expect(read("sync_autos_new.ts").split("\n").find(line => line.startsWith("import"))).toBe('import "./sentry_job";');
  });
  it("starts both on deploy and redeploys when the wrapper changes", () => {
    const deploy = read("scripts/deploy-backend.sh");
    expect(deploy).toMatch(/OTHER_APPS=\([^)]*\bcurrency-autos\b[^)]*\)/);
    expect(deploy).toMatch(/OTHER_APPS=\([^)]*\bcurrency-autos-hourly\b[^)]*\)/);
    expect(read(".github/workflows/deploy.yml")).toContain("'scripts/run-autos.sh'");
  });
  it("locks and execs the compiled entrypoint, waiting for the full sweep but not the hourly one", () => {
    const wrapper = read("scripts/run-autos.sh");
    expect(wrapper).toContain("flock -n -E 75 9");
    expect(wrapper).toContain('flock -w "$FULL_LOCK_WAIT_SECONDS" -E 75 9');
    expect(wrapper).toContain('exec node dist/sync_autos.js "$@"');
  });
});
