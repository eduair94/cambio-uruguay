import { describe, expect, it } from "vitest";
import { latestOfficialRates } from "../classes/official_rates";
import { BCU_CONVERSIONS, BCU_MONEDA_CODES } from "../classes/bcu_soap";

// Fechas como las guarda el sync: medianoche de Montevideo (03:00 UTC).
const d = (day: string) => new Date(`${day}T03:00:00.000Z`);

describe("latestOfficialRates", () => {
  const rows = [
    { code: "USD", type: "BILLETE", name: "DLS. USA BILLETE", date: d("2026-11-26"), buy: 40.695, sell: 40.695 },
    { code: "USD", type: "BILLETE", name: "DLS. USA BILLETE", date: d("2026-11-27"), buy: 40.613, sell: 40.613 },
    { code: "USD", type: "CABLE", name: "DLS. USA CABLE", date: d("2026-11-27"), buy: 40.613, sell: 40.613 },
    { code: "USD", type: "PROMED.FONDO", name: "DLS.PROMED.FONDO", date: d("2026-11-27"), buy: 40.6, sell: 40.6 },
    { code: "EUR", type: "", name: "EURO", date: d("2026-11-27"), buy: 44.398132, sell: 44.398132 },
    { code: "UI", type: "", name: "UNIDAD INDEXADA", date: d("2026-11-29"), buy: 6.7212, sell: 6.7212 },
    { code: "ARS", type: "BILLETE", name: "PESO ARG.BILLETE", date: d("2026-11-27"), buy: 0, sell: 0 },
  ];
  const out = latestOfficialRates(rows);

  it("devuelve la última de cada moneda y tipo, con el día de Uruguay", () => {
    const usd = out.find(r => r.code === "USD" && r.type === "BILLETE");
    expect(usd).toMatchObject({ day: "2026-11-27", sell: 40.613 });
    expect(out.find(r => r.code === "UI")?.day).toBe("2026-11-29");
  });

  it("marca el billete como la fila a usar del dólar, y una primaria por moneda", () => {
    const primaries = out.filter(r => r.primary).map(r => `${r.code}|${r.type}`);
    expect(primaries).toEqual(["EUR|", "UI|", "USD|BILLETE"]);
  });

  it("descarta las filas en cero", () => {
    expect(out.some(r => r.code === "ARS")).toBe(false);
  });
});

describe("BCU: monedas oficiales nuevas (29/11/2026)", () => {
  it("pide y mapea euro, libra, franco suizo y guaraní, sin tipo", () => {
    // Códigos del servicio awsbcumonedas, verificados contra el servicio en vivo ese día.
    for (const code of [1111, 2700, 5900, 4800]) expect(BCU_MONEDA_CODES).toContain(code);
    expect(BCU_CONVERSIONS.EURO).toEqual({ code: "EUR", type: "" });
    expect(BCU_CONVERSIONS["LIBRA ESTERLINA"]).toEqual({ code: "GBP", type: "" });
    expect(BCU_CONVERSIONS["FRANCO SUIZO"]).toEqual({ code: "CHF", type: "" });
    expect(BCU_CONVERSIONS.GUARANI).toEqual({ code: "PYG", type: "" });
  });
});
