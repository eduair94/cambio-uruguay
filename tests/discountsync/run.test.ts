import { describe, expect, it, vi } from "vitest";
import { contentHash } from "../../classes/bankos/store";
import { refreshDiscounts, refreshFailed, type RefreshDeps } from "../../classes/discountsync/run";
import { officialAnswered } from "../../classes/kingui/sync";

const now = new Date("2026-12-22T14:46:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const snapshot = { data: {}, banks: [], counts: { brands: 2574, locations: 4960, banksWithDiscounts: 10 } } as any;

function fakeDeps(over: Partial<RefreshDeps> = {}) {
  return {
    readBankos: vi.fn(async () => snapshot),
    storeBankos: vi.fn(async () => ({ changed: false, changedAt: hoursAgo(40) })),
    bankosChangedAt: vi.fn(async () => hoursAgo(40)),
    crossGeneratedAt: vi.fn(async () => hoursAgo(6)),
    tenguiChanged: vi.fn(async () => false),
    refreshCross: vi.fn(async () => {}),
    touchCross: vi.fn(async () => {}),
    benefitsCheckedAt: vi.fn(async () => [hoursAgo(6).toISOString()]),
    refreshBenefits: vi.fn(async () => {}),
    log: vi.fn(),
    now: () => now,
    ...over,
  };
}
const down = async () => {
  throw new Error("timeout");
};

describe("la corrida de cada dos horas", () => {
  it("sin cambios sólo anota que miró", async () => {
    const deps = fakeDeps();
    expect(await refreshDiscounts(deps)).toEqual({ bankos: "same", cross: "same", benefits: "fresh" });
    expect(deps.refreshCross).not.toHaveBeenCalled();
    expect(deps.touchCross).toHaveBeenCalledWith(now);
  });
  it("cruza con el Bankos que acaba de leer", async () => {
    const deps = fakeDeps({ tenguiChanged: vi.fn(async () => true) });
    expect((await refreshDiscounts(deps)).cross).toBe("refreshed");
    expect(deps.refreshCross).toHaveBeenCalledWith(snapshot);
    expect(deps.touchCross).not.toHaveBeenCalled();
  });
  it("con Bankos caído sigue con Tengui y no lo da por fallado", async () => {
    const deps = fakeDeps({ readBankos: vi.fn(down), tenguiChanged: vi.fn(async () => true) });
    const summary = await refreshDiscounts(deps);
    expect(summary).toMatchObject({ bankos: "error", cross: "refreshed" });
    expect(deps.refreshCross).toHaveBeenCalledWith(null);
    expect(refreshFailed(summary)).toBe(false);
  });
  it("si Tengui no contesta no dice que miró", async () => {
    const deps = fakeDeps({ tenguiChanged: vi.fn(down) });
    expect((await refreshDiscounts(deps)).cross).toBe("error");
    expect(deps.touchCross).not.toHaveBeenCalled();
    expect(deps.refreshCross).not.toHaveBeenCalled();
  });
  it("sale mal cuando no anduvo ninguna app", async () => {
    const summary = await refreshDiscounts(fakeDeps({ readBankos: vi.fn(down), tenguiChanged: vi.fn(down) }));
    expect(refreshFailed(summary)).toBe(true);
  });
});

describe("huella de Bankos", () => {
  it("el orden de las claves no es un cambio; un descuento distinto sí", () => {
    const a = { brands: { x: { name: "A", offers: [1, 2] }, y: { name: "B" } } };
    const b = { brands: { y: { name: "B" }, x: { offers: [1, 2], name: "A" } } };
    expect(contentHash(a)).toBe(contentHash(b));
    expect(contentHash(a)).not.toBe(contentHash({ brands: { ...a.brands, y: { name: "C" } } }));
  });
});

describe("contraste con los emisores", () => {
  const report = (read: number, records: number) =>
    ({ pages: { bbva: { requested: 200, read } }, scotiabank: { records, listings: 0 } }) as any;
  it("alcanza con que conteste uno", () => {
    expect(officialAnswered(report(0, 0))).toBe(false);
    expect(officialAnswered(report(3, 0))).toBe(true);
    expect(officialAnswered(report(0, 400))).toBe(true);
  });
});
