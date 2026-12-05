import { describe, expect, it } from "vitest";
import { buildSalarioReal, change, shiftPeriod, type Obs } from "../../classes/salarioreal/build";
import { validateSnapshot } from "../../classes/salarioreal/validate";

/** Serie mensual desde `from` con el valor que devuelve f(i). */
function series(from: string, n: number, f: (i: number) => number): Obs[] {
  return Array.from({ length: n }, (_, i) => ({ periodo: shiftPeriod(from, -i), valor: f(i) }));
}

// 2018-01 .. 2026-09 = 105 meses; crece 0,1 % por mes salvo una caída en 2020.
const N = 105;
const real = series("2018-01", N, (i) => 100 * 1.001 ** i * (i >= 24 && i < 36 ? 0.97 : 1));
const nominal = series("2018-01", N, (i) => 100 * 1.005 ** i);
const ipcYoy = series("2018-01", N, () => ((1.005 / 1.001) ** 12 - 1) * 100);
const input = { general: real, privado: real.map((o) => ({ ...o, valor: o.valor * 1.02 })), publico: real, nominal, ipcYoy };
const SOURCES = [{ label: "INE", url: "https://www5.ine.gub.uy/x.xls", page: "https://www.gub.uy/ine" }];

describe("salario real", () => {
  it("corre los meses hacia atrás cruzando años", () => {
    expect(shiftPeriod("2026-01", 1)).toBe("2025-12");
    expect(shiftPeriod("2026-09", 12)).toBe("2025-09");
    expect(shiftPeriod("2025-12", -1)).toBe("2026-01");
  });

  it("la variación es contra el mismo mes y null si falta el mes de comparación", () => {
    const m = new Map([["2025-09", 100], ["2026-09", 101.25]]);
    expect(change(m, "2026-09", 12)).toBe(1.25);
    expect(change(m, "2026-08", 12)).toBeNull();
  });

  it("arma la foto: interanual, IPC oficial del mes, años completos", () => {
    const s = buildSalarioReal(input, SOURCES, new Date("2026-11-30T00:00:00Z"));
    expect(s.latest).toBe("2026-09");
    expect(s.general.yoy).toBeCloseTo((1.001 ** 12 - 1) * 100, 1);
    expect(s.nominalYoy).toBeCloseTo((1.005 ** 12 - 1) * 100, 1);
    expect(s.ipcYoy).toBeCloseTo(ipcYoy.at(-1)!.valor, 2);
    // el máximo es el último mes (la serie crece) y la brecha es cero
    expect(s.record.periodo).toBe("2026-09");
    expect(s.record.gapPct).toBe(0);
    // 2026 no está completo: el último año de la tabla es 2025
    expect(s.years.at(-1)!.year).toBe(2025);
    // 2020 tiene la caída de 3 %
    expect(s.years.find((y) => y.year === 2020)!.change!).toBeLessThan(0);
    expect(s.monthsDownLast12).toBe(0);
    expect(s.months[0].periodo).toBe("2018-01");
  });

  it("para octubre usa IMS e IPC oficiales aunque ya exista IPC de noviembre", () => {
    const nominal = [
      { periodo: "2025-10", valor: 503.77 },
      { periodo: "2026-10", valor: 533.71 },
    ];
    const general = [
      { periodo: "2025-10", valor: 144.63 },
      { periodo: "2026-10", valor: 146.11 },
    ];
    const ipcYoy = [
      { periodo: "2026-10", valor: 4.87351103 },
      { periodo: "2026-11", valor: 5.04031897 },
    ];
    const s = buildSalarioReal({ general, privado: general, publico: general, nominal, ipcYoy }, SOURCES);
    expect([s.latest, s.nominalYoy, s.ipcYoy, s.general.yoy]).toEqual(["2026-10", 5.94, 4.87, 1.02]);
    const complete = { ...s, months: buildSalarioReal(input, SOURCES).months };
    expect(validateSnapshot(complete, null)).toEqual({ ok: true });
    expect(validateSnapshot({ ...complete, nominalYoy: 6.12 }, null).ok).toBe(false);
  });

  it("sin IPC del mismo mes no lo inventa ni guarda la foto", () => {
    const s = buildSalarioReal({
      ...input,
      ipcYoy: [{ periodo: "2026-10", valor: 5.04 }],
    }, SOURCES);
    expect(s.nominalYoy).not.toBeNull();
    expect(s.ipcYoy).toBeNull();
    expect(validateSnapshot(s, null)).toEqual({ ok: false, reason: expect.stringContaining("IPC interanual") });
  });

  it("valida: rechaza serie corta, índice fuera de banda y planilla más vieja que la guardada", () => {
    const s = buildSalarioReal(input, SOURCES);
    expect(validateSnapshot(s, null)).toEqual({ ok: true });
    expect(validateSnapshot({ ...s, months: s.months.slice(0, 10) }, null).ok).toBe(false);
    expect(validateSnapshot({ ...s, general: { index: 9, yoy: 1 } }, null).ok).toBe(false);
    expect(validateSnapshot(s, { ...s, latest: "2026-10" }).ok).toBe(false);
  });
});
