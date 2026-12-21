// El 21/12/2026 un cron que cualquier crontab acepta («46 0-6/2,10-22/2 * * *») cortó el deploy del
// backend entero: pm2 lee TODO ecosystem.config.js en cada `reload`, aunque lleve --only, y su
// lector de cron (croner 4) rechaza un paso y una coma en el mismo campo («Range with stepping
// cannot coexist with ,»). La API no recargó y ningún job nuevo llegó a registrarse.
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const config = createRequire(__filename)(join(process.cwd(), "ecosystem.config.js")) as {
  apps: { name: string; cron_restart?: string }[];
};

/** Por qué pm2 no podría leer este cron; null si puede. */
function rejectedByPm2(pattern: string): string | null {
  const fields = pattern.trim().split(/\s+/);
  if (fields.length !== 5) return `tiene ${fields.length} campos, no 5`;
  const mixed = fields.find((field) => field.includes(",") && field.includes("/"));
  return mixed ? `«${mixed}» mezcla paso y coma: escribir los valores uno por uno` : null;
}

describe("los cron de ecosystem.config.js los puede leer pm2", () => {
  it("reconoce el patrón que cortó el deploy", () => {
    expect(rejectedByPm2("46 0-6/2,10-22/2 * * *")).toContain("mezcla paso y coma");
    expect(rejectedByPm2("12-59/20 12-23 * * *")).toBeNull();
    expect(rejectedByPm2("57 2,14 * * *")).toBeNull();
  });

  it("ningún job usa un patrón que pm2 rechaza", () => {
    const crons = config.apps.filter((app) => app.cron_restart);
    expect(crons.length).toBeGreaterThan(50);
    const bad = crons
      .map((app) => ({ name: app.name, why: rejectedByPm2(app.cron_restart!) }))
      .filter((app) => app.why);
    expect(bad).toEqual([]);
  });
});
