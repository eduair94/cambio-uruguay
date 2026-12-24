import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildSnapshot, parseBarrioTable } from "../../classes/inerents/parse";
import { monthsBehind, refuseReasons } from "../../classes/inerents/refresh";
import { INE_RENT_ZONES, type IneRentSnapshot } from "../../classes/inerents/types";
import type { SheetRow } from "../../classes/lrm/xlsx";

const baked = JSON.parse(
  readFileSync(join(__dirname, "../../app/utils/ineBarrioRentsData.json"), "utf8")
) as IneRentSnapshot;

/** Una planilla como la del INE: el año sólo sobre su primer mes, "Setiembre" y las filas aparte. */
function sheet(value: (name: string, column: "B" | "C" | "D") => number, last = "Octubre"): SheetRow[] {
  const names = [...INE_RENT_ZONES, "Área rural", "Sin ubicar en barrios", "Total general"];
  const rows = [
    { B: "2025", C: "2026" },
    { A: "Barrio", B: last, C: "Setiembre", D: last },
    ...names.map((name) => ({
      A: name,
      B: String(value(name, "B")),
      C: String(value(name, "C")),
      D: String(value(name, "D")),
    })),
  ];
  return rows.map((cells, index) => ({ row: index + 1, cells }) as unknown as SheetRow);
}
const rowsInTotal = INE_RENT_ZONES.length + 2;
const average = parseBarrioTable(sheet((_, column) => ({ B: 20000.4, C: 21000, D: 22000.6 })[column]));
const contracts = parseBarrioTable(sheet((name) => (name === "Total general" ? rowsInTotal * 10 : 10)));

describe("las planillas del INE", () => {
  it("lee el último mes y el mismo mes de un año antes, sin las filas que no son un barrio", () => {
    const snapshot = buildSnapshot(average, contracts, "2026-12-23");
    expect(snapshot).toMatchObject({
      period: "2026-10",
      previousPeriod: "2025-10",
      montevideo: { average: 22001, contracts: rowsInTotal * 10, previousAverage: 20000 },
    });
    expect(snapshot.barrios.map((row) => row.name)).toEqual([...INE_RENT_ZONES]);
  });

  it("no arma nada si las filas no suman el total, un promedio se sale de escala o los meses difieren", () => {
    const short = parseBarrioTable(sheet((name) => (name === "Total general" ? 5 : 10)));
    expect(() => buildSnapshot(average, short, "x")).toThrow(/suman/);
    const wild = parseBarrioTable(sheet((name) => (name === "Pocitos" ? 220000 : 22000)));
    expect(() => buildSnapshot(wild, contracts, "x")).toThrow(/Pocitos fuera de escala/);
    const later = parseBarrioTable(sheet(() => 22000, "Noviembre"));
    expect(() => buildSnapshot(later, contracts, "x")).toThrow(/mismo mes/);
  });
});

describe("qué foto se guarda", () => {
  it("las zonas del job son las que la página conoce", () => {
    expect(baked.barrios.map((row) => row.name)).toEqual([...INE_RENT_ZONES]);
    expect(refuseReasons(baked, null)).toEqual([]);
    expect(refuseReasons({ ...baked, period: "2026-11" }, baked)).toEqual([]);
  });

  it("no pisa con una planilla más vieja, con menos contratos o con zonas renombradas", () => {
    expect(refuseReasons({ ...baked, period: "2026-09" }, baked)[0]).toMatch(/antes que la guardada/);
    const thin = { ...baked, montevideo: { ...baked.montevideo, contracts: 1000 } };
    expect(refuseReasons(thin, baked)[0]).toMatch(/1000 contratos/);
    const renamed = { ...baked, barrios: baked.barrios.map((r) => (r.name === "Pocitos" ? { ...r, name: "Pocitos Sur" } : r)) };
    expect(refuseReasons(renamed, baked)[0]).toMatch(/faltan: Pocitos; nuevas: Pocitos Sur/);
  });

  it("cuenta los meses de atraso de la planilla", () => {
    expect(monthsBehind("2026-10", new Date("2026-12-23T00:00:00Z"))).toBe(2);
    expect(monthsBehind("2026-10", new Date("2027-04-01T00:00:00Z"))).toBe(6);
  });
});
