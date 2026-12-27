// `app/utils/pcBuilder.ts` repite a propósito lo que decide el job: el control de presupuesto de la
// página SON los pasos de la grilla, y el índice que calcula el navegador al cambiar una pieza tiene
// que dar lo mismo que el que publicó el armado. Si uno de los dos se mueve solo, la página muestra
// un puntaje distinto al tocar «Cambiar» sin cambiar nada.
import { describe, expect, it } from "vitest";
import * as app from "../../app/utils/pcBuilder";
import { PC_IMPORT_KG } from "../../app/utils/pcImport";
import { BUILD_BUDGETS, BUILD_MODES, BUILD_USES, buildGrid, GPU_SUPPORTED_FROM, HUNGRY_CPU_WATTS } from "../../classes/computadoras/builds";
import { ABROAD_ROLES } from "../../classes/computadoras/abroad";
import { ABROAD_ID, BUILD_GRID_ID, PARTS_ANALYSIS_ID } from "../../classes/computadoras/types";
import { offerId, readOffers } from "../../classes/computadoras/offers";
import { machineIndexOf, PERFORMANCE_WEIGHTS, ramIndex } from "../../classes/computadoras/performance";
import type { Drive, PartOffer } from "../../classes/computadoras/types";
import { tableOf } from "./partTable";
import { COMPUTER_KWH_UYU } from "../../app/utils/computerServer";
import { SERVER_KWH_UYU } from "../../classes/computadoras/server";

it("el kWh con que el job ordena «Servidor que más rinde por su costo» es el del sitio", () => {
  // Si UTE ajusta, se cambia SERVER_KWH_UYU en el mismo commit que householdBills.ts.
  expect(Math.abs(SERVER_KWH_UYU / COMPUTER_KWH_UYU - 1)).toBeLessThan(0.02);
});

describe("el armador del sitio es espejo del job", () => {
  it("mismos presupuestos, usos, modos y documentos", () => {
    expect([...app.PC_BUDGETS]).toEqual([...BUILD_BUDGETS]);
    expect([...app.PC_USES].sort()).toEqual([...BUILD_USES].sort());
    expect([...app.PC_MODES].sort()).toEqual([...BUILD_MODES].sort());
    expect(app.PC_BUILDS_ID).toBe(BUILD_GRID_ID);
    expect(app.PC_ANALYSIS_ID).toBe(PARTS_ANALYSIS_ID);
    expect(app.PC_ABROAD_ID).toBe(ABROAD_ID);
    // Sólo se compara lo que se puede traer: una pieza sin peso no entraría nunca en un paquete.
    expect(Object.keys(PC_IMPORT_KG).sort()).toEqual([...ABROAD_ROLES].sort());
    expect(app.PC_HUNGRY_CPU_WATTS).toBe(HUNGRY_CPU_WATTS);
    expect(app.PC_GPU_SUPPORTED_FROM).toBe(GPU_SUPPORTED_FROM);
  });

  it("mismo índice para cualquier combinación de memoria y disco", () => {
    expect(app.PC_WEIGHTS).toEqual(PERFORMANCE_WEIGHTS);
    for (const gb of [4, 8, 16, 24, 32, 64, 128]) expect(app.pcRamIndex(gb)).toBe(ramIndex(gb));
    for (const drive of Object.keys(app.PC_DRIVE_INDEX) as Drive["type"][]) {
      const parts = { cpu: { score: 61 }, gpu: { score: 48 }, ram: { facts: { gb: 16 } }, storage: { facts: { driveType: drive } } } as unknown as app.PcParts;
      expect(app.pcScore(parts)).toBe(machineIndexOf({ cpu: 61, gpu: 48, ramGb: 16, drive }));
    }
  });

  it("los identificadores y los modelos que escribe el job pasan por la dirección", () => {
    const id = offerId("facebook:1234567890");
    const query = app.pcBuilderQuery({ piezas: id, tengo: "gpu:rtx-3060-12gb,ram:ddr4:16,storage:nvme:1000,case:basico" });
    expect(query.piezas).toEqual([id]);
    expect(query.tengo).toHaveLength(4);
  });

  it("lo que arma el job no tiene nada que objetar según las reglas de la página", () => {
    let serial = 0;
    const offer = (title: string, price: number): PartOffer => readOffers([{ id: `store:thot:${serial++}`, source: "store", sellerId: "store:thot", sellerName: "Thot", title, url: "https://thotcomputacion.com.uy/p", image: null, price, currency: "USD", condition: "new", category: null, day: "2026-12-23" }], 42).offers[0]!;
    const market = [
      offer("Procesador AMD Ryzen 5 5600G AM4", 180), offer("Procesador AMD Ryzen 7 7700 AM5", 330), offer("Procesador Intel Core i9-14900K", 700),
      offer("Motherboard Gigabyte A520M K V2", 77), offer("Motherboard Gigabyte B650M K AM5", 150), offer("Motherboard MSI Z790 DDR5 LGA 1700", 260),
      offer("Placa de video MSI RTX 4060 8GB", 420), offer("Placa de video Palit RTX 5070 12GB", 900),
      offer("Memoria RAM Kingston 16GB DDR4 3200", 200), offer("Memoria RAM Kingston 32GB DDR5 5600", 420), offer("SSD NVMe Kingston NV3 1TB", 150),
      offer("Fuente Corsair CX650 650W 80 Plus Bronze", 80), offer("Fuente Gigabyte 850W 80 Plus Gold", 110), offer("Gabinete Marvo CA-123", 42),
      offer("Cooler para CPU Deepcool AG400", 32), offer("Water Cooler Deepcool LE720 360mm", 95),
    ];
    const grid = buildGrid(market, tableOf(market), "2026-12-23T18:00:00Z");
    const stored = market as unknown as app.PcStoredOffer[];
    let checked = 0;
    for (const uso of app.PC_USES) {
      for (const presupuesto of app.PC_BUDGETS) {
        const query = app.pcBuilderQuery({ uso, presupuesto: String(presupuesto), modo: "nuevo" });
        const { slots } = app.pcBuilderAnswer(stored, grid as app.PcBuildGrid, query);
        if (!slots) continue;
        checked++;
        const parts = app.pcPartsOf(slots);
        const build = app.pcGridBuild(grid as app.PcBuildGrid, uso, "nuevo", presupuesto)!;
        expect(app.pcIssues(parts).filter((issue) => issue.level === "error")).toEqual([]);
        expect(app.pcMissing(parts)).toEqual([]);
        expect(app.pcScore(parts)).toBe(build.score);
        expect(app.pcTotals(slots).usd).toBe(build.totalUsd);
      }
    }
    expect(checked).toBeGreaterThan(80);
  });
});
