// Paridad del abanico de escenarios entre sus dos copias.
//
// El job `currency-scenarios` guarda el abanico con classes/scenarios/fan.ts y el navegador lo
// recalcula con app/utils/scenarioFan.ts cuando el lector saca un evento. Si una copia cambia sola,
// la curva que el lector ve con todos los eventos puestos deja de ser la que se guardó y se puntúa,
// sin que falle nada. Mismo patrón que tests/market_outlier_parity.test.ts.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as backend from "../../classes/scenarios/fan";

const ts = createRequire(resolve(__dirname, "parity.js"))("typescript");

function loadApp(): typeof backend {
  const source = readFileSync(resolve(__dirname, "../../app/utils/scenarioFan.ts"), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} as typeof backend };
  new Function("module", "exports", outputText)(module, module.exports);
  return module.exports;
}

const app = loadApp();

describe("scenarioFan: copia del backend = copia del app", () => {
  const random = backend.seededRandom(7);
  const prices = [40];
  for (let i = 0; i < 520; i++) prices.push(prices[i]! * Math.exp((random() - 0.5) * 0.012));

  it("mismos rendimientos sin tendencia", () => {
    expect(backend.demeanedLogReturns(prices)).toEqual(app.demeanedLogReturns(prices));
  });

  it("mismo abanico, con y sin eventos, con varias semillas y bloques", () => {
    const returns = backend.demeanedLogReturns(prices);
    const events = [
      { id: "fomc", day: 4, probability: 0.6, impactPct: 1.2 },
      { id: "copom", day: 19, probability: 0.35, impactPct: -0.9 },
    ];
    for (const seed of [1, 20261217]) {
      for (const block of [5, 10]) {
        const input = { returns, horizon: 63, events, paths: 400, block, seed };
        expect(backend.scenarioFan(input)).toEqual(app.scenarioFan(input));
        expect(backend.scenarioFan({ ...input, events: [] })).toEqual(
          app.scenarioFan({ ...input, events: [] }),
        );
      }
    }
    expect(backend.FAN_DEFAULTS).toEqual(app.FAN_DEFAULTS);
  });

  it("mismos días hábiles y bandas", () => {
    expect(backend.nextBusinessDays("2026-12-17", 30)).toEqual(app.nextBusinessDays("2026-12-17", 30));
    expect(backend.businessDayIndex("2026-12-17", "2027-01-08", 63)).toEqual(
      app.businessDayIndex("2026-12-17", "2027-01-08", 63),
    );
    const day = { day: 1, p10: 0.98, p25: 0.99, p50: 1, p75: 1.01, p90: 1.02 };
    for (const ratio of [0.97, 0.985, 1, 1.015, 1.03]) {
      expect(backend.bandOf(ratio, day)).toBe(app.bandOf(ratio, day));
    }
  });
});
