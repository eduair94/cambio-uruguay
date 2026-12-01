import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { previousUsdUyu } from "../../classes/autos/rateFallback";
import type { ComputerMeta } from "../../classes/computadoras/types";

// CAMBIO-URUGUAY-BACKEND-22: la horaria de computadoras salía con 1 cada vez que la API de
// cotizaciones tardaba. Ahora usa la cotización de su última publicación si tiene ≤ 72 h.
describe("computadoras: cotización de respaldo", () => {
  const now = new Date("2026-12-01T02:03:00Z");
  const meta = (usdUyu: number, generatedAt: string) => ({ usdUyu, generatedAt }) as Pick<ComputerMeta, "usdUyu" | "generatedAt">;

  it("toma la cotización de la última publicación reciente", () => {
    expect(previousUsdUyu(meta(41.2, "2026-12-01T01:03:00Z"), now)).toEqual({ rate: 41.2, at: "2026-12-01T01:03:00Z" });
  });

  it("no la toma si es vieja o implausible", () => {
    expect(previousUsdUyu(meta(41.2, "2026-11-27T01:03:00Z"), now)).toBeNull();
    expect(previousUsdUyu(meta(0, "2026-12-01T01:03:00Z"), now)).toBeNull();
    expect(previousUsdUyu(null, now)).toBeNull();
  });

  it("el job la consulta antes de abortar", () => {
    const src = readFileSync(join(__dirname, "../../sync_computadoras.ts"), "utf8");
    const fallback = src.indexOf("previousUsdUyu(previousMeta, now)");
    const abort = src.indexOf("sin cotización del dólar: no se puede convertir");
    expect(fallback).toBeGreaterThan(0);
    expect(fallback).toBeLessThan(abort);
  });
});
