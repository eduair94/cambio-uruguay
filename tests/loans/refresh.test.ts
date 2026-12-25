import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { baselineTable } from "../../classes/bcurates/table";
import type { LoanLender } from "../../classes/loans/catalog";
import { LOAN_LENDERS } from "../../classes/loans/catalog";
import type { RawReading } from "../../classes/loans/reading";
import { dueLenders, readLenderPage, refreshLoanRates, type RefreshDeps } from "../../classes/loans/refresh";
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
    capTables: [baselineTable()],
    now: () => NOW,
    log: () => undefined,
    ...over,
  });

  it("guarda después de cada prestamista", async () => {
    const stored = doc();
    const run = deps();
    const total = LOAN_LENDERS.length;
    expect(await refreshLoanRates(stored, run)).toEqual({ due: total, answered: total, updated: total });
    expect(run.save).toHaveBeenCalledTimes(total + 1);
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

  it("retira un tope guardado como tasa y lo vuelve a preguntar", async () => {
    const wrong = { ...rate("brou", daysAgo(1)), teaPct: 55.89, teaMaxPct: 154.55 };
    const entry = { date: "2026-12-23", teaPct: 55.89, teaMaxPct: 154.55, source: wrong.sourceUrl };
    const earlier = { ...entry, date: "2026-12-16", teaPct: 70.63, teaMaxPct: 131.97 };
    const stored = doc({ rates: { brou: wrong, itau: rate("itau", daysAgo(1)) }, history: { brou: [earlier, entry] }, tried: { brou: daysAgo(1), itau: daysAgo(1) } });
    const ask = vi.fn(async () => null);
    await refreshLoanRates(stored, deps({ ask }));
    expect(Object.keys(stored.rates)).toEqual(["itau"]);
    expect(stored.history.brou).toEqual([earlier]);
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ id: "brou" }), "2026-12-24");
    expect(ask).not.toHaveBeenCalledWith(expect.objectContaining({ id: "itau" }), expect.anything());
  });

  it("reconoce los topes de diciembre cuando el BCU ya publicó los de enero", async () => {
    const stored = doc();
    await refreshLoanRates(stored, deps({ ask: async () => null }));
    const [december] = deps().capTables;
    const january = { ...december, vigenteDesde: "2027-01-01", rows: december.rows.map(row => ({ ...row, media: row.media + 6, tope: row.tope + 9, topeMora: row.topeMora + 11 })), discountRows: [] };
    const ask: RefreshDeps["ask"] = async ({ website }) => ({ ...raw(`${website}/tasas.pdf`), minPct: 55.89, maxPct: 154.55 });
    const readPage = async () => "Tasas Máximas permitidas: 55,89 % y 154,55 %";
    const later = { capTables: [january], now: () => new Date("2027-01-03T08:51:00Z"), ask, readPage };
    expect(await refreshLoanRates(stored, deps(later))).toMatchObject({ updated: 0 });
    expect(Object.keys(stored.caps)).toEqual(["2026-12-01", "2027-01-01"]);
  });

  it("si nadie contesta no se anota el intento: mañana se pregunta otra vez", async () => {
    const stored = doc();
    const run = deps({ ask: async () => null });
    expect(await refreshLoanRates(stored, run)).toMatchObject({ answered: 0, updated: 0 });
    expect(stored.tried).toEqual({});
    // Sólo se guardaron los topes del mes.
    expect(run.save).toHaveBeenCalledTimes(1);
  });
});

describe("la página de un prestamista que no le contesta al servidor", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });
  const page = { data: new TextEncoder().encode("<body>TEA 44 %</body>"), headers: {}, request: {} };

  it("se pide otra vez por el proxy, y sólo si la lectura directa falló", async () => {
    vi.stubEnv("AUTOS_PROXY_LIST", "1.2.3.4:8800");
    const get = vi.spyOn(axios, "get").mockRejectedValueOnce(new Error("timeout")).mockResolvedValue(page);
    expect(await readLenderPage("https://acac.com.uy/tasas", lender("acac"))).toContain("TEA 44 %");
    expect(get.mock.calls.map(([, config]) => !!config?.httpsAgent && !!config.httpAgent)).toEqual([false, true]);
    // El límite propio: axios no corta a un proxy que acepta la conexión y no contesta.
    expect(get.mock.calls[1][1]?.signal).toBeInstanceOf(AbortSignal);
    await readLenderPage("https://acac.com.uy/tasas", lender("acac"));
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("sin proxy configurado no hay segundo pedido", async () => {
    vi.stubEnv("AUTOS_PROXY_LIST", "");
    vi.stubEnv("AUTOS_PROXY_URL", "");
    const get = vi.spyOn(axios, "get").mockRejectedValue(new Error("timeout"));
    expect(await readLenderPage("https://acac.com.uy/tasas", lender("acac"))).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe("lo guardado antes de comprobar cada cifra", () => {
  it("se aparta y no se publica", () => {
    const old = { rates: { bbva: { teaPct: 28 } } } as never;
    expect(currentDoc(old)).toMatchObject({ version: 3, rates: {}, unchecked: old });
    const checked = doc({ rates: { anda: rate("anda", daysAgo(1)) } });
    expect(currentDoc(checked)).toBe(checked);
  });

  it("al cambiar los controles se conserva lo comprobado y se vuelve a preguntar por los que quedaron sin tasa", () => {
    const rates = { anda: rate("anda", daysAgo(1)) };
    const stored = doc({ version: 2, rates, tried: { anda: daysAgo(1), acac: daysAgo(1) } });
    expect(currentDoc(stored)).toMatchObject({ version: 3, rates, tried: { anda: daysAgo(1) } });
    expect(currentDoc(stored).tried).not.toHaveProperty("acac");
  });
});
