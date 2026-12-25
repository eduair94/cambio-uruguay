import { describe, expect, it, vi } from "vitest";
import type { LoanLender } from "../../classes/loans/catalog";
import { LOAN_LENDERS } from "../../classes/loans/catalog";
import type { RawReading } from "../../classes/loans/reading";
import { dueLenders, refreshLoanRates, type RefreshDeps } from "../../classes/loans/refresh";
import { currentDoc, type LoanRatesDoc, type StoredRate } from "../../classes/loans/store";

const NOW = new Date("2026-12-24T09:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const lender = (id: string) => ({ id, name: id, website: `https://${id}.com.uy`, source: `https://${id}.com.uy/p` }) as LoanLender;
const rate = (id: string, scrapedAt: string): StoredRate => ({ teaPct: 30, teaMaxPct: null, isTea: true, plusVat: null, sourceUrl: `https://${id}.com.uy/p`, period: null, conflict: null, scrapedAt });
const doc = (over: Partial<LoanRatesDoc> = {}): LoanRatesDoc => ({ ...currentDoc(undefined), ...over });

describe("a quién le toca", () => {
  it("una vez por semana, y a los tres días si la lectura falló; primero los que nunca se miraron", () => {
    const stored = doc({
      rates: { fresca: rate("fresca", daysAgo(2)), vieja: rate("vieja", daysAgo(7)) },
      tried: { fresca: daysAgo(2), vieja: daysAgo(7), falló: daysAgo(1), reintento: daysAgo(3) },
    });
    const due = dueLenders(stored, NOW, ["fresca", "vieja", "falló", "reintento", "nueva"].map(lender));
    expect(due.map(({ id }) => id)).toEqual(["nueva", "vieja", "reintento"]);
  });
});

describe("la lectura", () => {
  const raw = (url: string): RawReading => ({ found: true, product: "personal", minPct: 40, maxPct: null, annualEffective: true, plusVat: true, url, period: null, otherPct: null, otherUrl: null });
  const deps = (over: Partial<RefreshDeps> = {}): RefreshDeps => ({
    ask: async ({ website }) => raw(`${website}/prestamos`),
    readPage: async () => "TEA 40 %",
    save: vi.fn(async () => undefined),
    now: () => NOW,
    log: () => undefined,
    ...over,
  });

  it("guarda después de cada prestamista", async () => {
    const stored = doc();
    const run = deps();
    const total = LOAN_LENDERS.length;
    expect(await refreshLoanRates(stored, run)).toEqual({ due: total, answered: total, updated: total });
    expect(run.save).toHaveBeenCalledTimes(total);
    expect(stored.rates.brou).toMatchObject({ teaPct: 40, scrapedAt: NOW.toISOString() });
    expect(stored.history.brou).toHaveLength(1);
  });

  it("una lectura que no se sostiene deja la anterior con su fecha", async () => {
    const before = rate("brou", daysAgo(9));
    const stored = doc({ rates: { brou: before } });
    expect(await refreshLoanRates(stored, deps({ readPage: async () => "sin cifras" }))).toMatchObject({ updated: 0 });
    expect(stored.rates).toEqual({ brou: before });
    expect(stored.tried.brou).toBe(NOW.toISOString());
  });

  it("si nadie contesta no se anota el intento: mañana se pregunta otra vez", async () => {
    const stored = doc();
    const run = deps({ ask: async () => null });
    expect(await refreshLoanRates(stored, run)).toMatchObject({ answered: 0, updated: 0 });
    expect(stored.tried).toEqual({});
    expect(run.save).not.toHaveBeenCalled();
  });
});

describe("lo guardado antes de comprobar cada cifra", () => {
  it("se aparta y no se publica", () => {
    const old = { rates: { bbva: { teaPct: 28 } } } as never;
    expect(currentDoc(old)).toMatchObject({ version: 2, rates: {}, unchecked: old });
    const checked = doc({ rates: { anda: rate("anda", daysAgo(1)) } });
    expect(currentDoc(checked)).toBe(checked);
  });
});
