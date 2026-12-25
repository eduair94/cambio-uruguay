import { describe, expect, it } from "vitest";
import { baselineTable, legalCaps } from "../../classes/bcurates/table";
import { LOAN_LENDERS, REFINANCING } from "../../classes/loans/catalog";
import { checkReading, isOfficialFor, readingPrompt, writesPercent, type RawReading } from "../../classes/loans/reading";

const ANDA = { website: "https://www.anda.com.uy" };
const URL_OF = "https://www.anda.com.uy/prestamos/efectivo";
const TODAY = "2026-12-24";
const CAPS = [legalCaps(baselineTable())];
const raw = (over: Partial<RawReading> = {}): RawReading => ({
  found: true,
  product: "pedido",
  minPct: 25.6,
  maxPct: 31.4,
  annualEffective: true,
  plusVat: true,
  url: URL_OF,
  period: "2026-12",
  otherPct: null,
  otherUrl: null,
  ...over,
});
const pages: Record<string, string> = {
  [URL_OF]: "TEA 25,60% hasta 10 cuotas; 31,40 % de 12 o más",
  "https://www.anda.com.uy/simulador": "Tasa: 33,6 %",
  "https://www.anda.com.uy/resumen": "Tasa promedio: 28,0 %",
};
const check = (over?: Partial<RawReading>) => checkReading(raw(over), ANDA, async url => pages[url] ?? null, TODAY, CAPS);

describe("la tasa que se publica", () => {
  it("guarda el rango entero con su página", async () => {
    expect(await check()).toEqual({ teaPct: 25.6, teaMaxPct: 31.4, isTea: true, plusVat: true, sourceUrl: URL_OF, period: "2026-12", conflict: null });
  });

  it("no publica una cifra que no está escrita en la página que cita", async () => {
    expect(await check({ maxPct: 32.2 })).toEqual({ problem: `no está escrito en la página: 32.2 (${URL_OF})` });
    expect(await check({ url: "https://www.anda.com.uy/otra" })).toMatchObject({ problem: expect.stringContaining("no se pudo leer") });
  });

  it("no publica lo de otro producto, otro sitio, un documento viejo ni una cifra imposible", async () => {
    expect(await check({ product: "otro" })).toHaveProperty("problem");
    expect(await check({ url: "https://www.anda.com.uy/prestamo-hipotecario" })).toHaveProperty("problem");
    expect(await check({ url: "https://comparador.com.uy/anda" })).toHaveProperty("problem");
    expect(await check({ period: "2022-05" })).toHaveProperty("problem");
    expect(await check({ period: null, url: "https://www.anda.com.uy/uploads/2022/05/cartilla.pdf" })).toHaveProperty("problem");
    expect(await check({ minPct: 2.4, maxPct: null })).toHaveProperty("problem");
    expect(await check({ minPct: 31.4, maxPct: 25.6 })).toHaveProperty("problem");
    expect(await check({ found: false })).toEqual({ problem: "no publica su tasa" });
  });

  it("el préstamo que cancela otras deudas se pide por su nombre y su página vale", async () => {
    for (const lender of REFINANCING) {
      const prompt = readingPrompt(lender);
      expect(prompt).toContain(lender.product);
      expect(prompt).not.toContain("refinanciación, pasivos");
      const checked = await checkReading(raw({ url: lender.source, minPct: 24, maxPct: null }), lender, async () => "TEA 24 %", TODAY, CAPS);
      expect(checked).toMatchObject({ teaPct: 24, sourceUrl: lender.source });
    }
    expect(readingPrompt(LOAN_LENDERS[0]!)).toContain("refinanciación, pasivos");
  });

  it("no publica los topes del BCU como si fueran su tasa", async () => {
    const caps = async (minPct: number, maxPct: number | null) => check({ minPct, maxPct });
    // Crédito de la Casa y ACAC, el 24/12/2026: el cuadro de la ley, a dos decimales.
    expect(await caps(55.89, 154.55)).toEqual({ problem: `son los topes del BCU, no su tasa: ${URL_OF}` });
    expect(await caps(25.64, 31.48)).toHaveProperty("problem", expect.stringContaining("topes"));
    // Una punta en el tope, o una cifra sola que coincide, puede ser lo que cobra.
    expect(await caps(30.21, null)).not.toHaveProperty("problem", expect.stringContaining("topes"));
    expect(await caps(25.6, 154.55)).not.toHaveProperty("problem", expect.stringContaining("topes"));
  });

  it("aclara otra cifra del mismo sitio sólo si está escrita y queda fuera del rango", async () => {
    const conflictWith = async (otherPct: number, otherUrl: string) => (await check({ otherPct, otherUrl })) as { conflict: unknown };
    expect((await conflictWith(33.6, "https://www.anda.com.uy/simulador")).conflict).toEqual({ pct: 33.6, url: "https://www.anda.com.uy/simulador" });
    expect((await conflictWith(35, "https://www.anda.com.uy/simulador")).conflict).toBeNull();
    expect((await conflictWith(28, "https://www.anda.com.uy/resumen")).conflict).toBeNull();
  });
});

describe("writesPercent", () => {
  it("reconoce la cifra con coma, punto o ceros, y no un pedazo de otra", () => {
    expect(writesPercent("TEA 25,60%", 25.6)).toBe(true);
    expect(writesPercent("TEA 25.6 %", 25.6)).toBe(true);
    expect(writesPercent("TEA 125,60%", 25.6)).toBe(false);
    expect(writesPercent("TEA 25,65%", 25.6)).toBe(false);
  });

  it("un entero necesita su % cerca", () => {
    expect(writesPercent("44 % + IVA", 44)).toBe(true);
    expect(writesPercent("de 44 a 46 %", 44)).toBe(true);
    expect(writesPercent("44% – 46%", 44)).toBe(true);
    expect(writesPercent("hasta 44 cuotas", 44)).toBe(false);
    expect(writesPercent("44 cuotas al 5%", 44)).toBe(false);
    expect(writesPercent("44 meses, 25%", 44)).toBe(false);
  });
});

describe("isOfficialFor", () => {
  it("acepta el sitio, sus subdominios, su carpeta de documentos y un organismo público", () => {
    const scotia = { website: "https://www.scotiabank.com.uy", documents: "https://cdn.aglty.io/scotiabank-uruguay/" };
    expect(isOfficialFor("https://www.scotiabank.com.uy/x", scotia)).toBe(true);
    expect(isOfficialFor("https://ayuda.scotiabank.com.uy/x", scotia)).toBe(true);
    expect(isOfficialFor("https://cdn.aglty.io/scotiabank-uruguay/a.pdf", scotia)).toBe(true);
    expect(isOfficialFor("https://www.bcu.gub.uy/x", scotia)).toBe(true);
    expect(isOfficialFor("https://cdn.aglty.io/otro/a.pdf", scotia)).toBe(false);
    expect(isOfficialFor("https://falsoscotiabank.com.uy/x", scotia)).toBe(false);
    expect(isOfficialFor("no es una dirección", scotia)).toBe(false);
  });
});
