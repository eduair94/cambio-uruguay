// Cambio Regul perdió el dólar del 15 al 22/12/2026: la casa volvió a crear la moneda como «dolar»,
// sin tilde, y el lector sólo conocía «dólar». El fixture es la pizarra real del 22/12/2026.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const launch = vi.fn();
vi.mock("axios", () => ({ default: { defaults: {}, get: (...a: unknown[]) => get(...a) } }));
vi.mock("puppeteer", () => ({ default: { launch: (...a: unknown[]) => launch(...a) } }));

import CambioRegul, { regulRows } from "../classes/cambios/cambio_regul";

const board = () => JSON.parse(readFileSync(join(__dirname, "fixtures", "casas_bcu", "cambio_regul.json"), "utf8"));
const usd = (b: any) => b.documents.find((d: any) => d.fields.code.stringValue === "USD");

beforeEach(() => {
  get.mockReset();
  launch.mockReset();
});

describe("Cambio Regul", () => {
  it("publica las cuatro monedas, con el dólar rotulado «dolar» sin tilde", async () => {
    get.mockResolvedValue({ data: board() });
    const rows = await new CambioRegul("cambio_regul").get_data();
    expect(usd(board()).fields.name.stringValue).toBe("dolar");
    expect(Object.fromEntries(rows.map((r) => [r.code, [r.buy, r.sell]]))).toEqual({
      USD: [40.4, 42.8],
      ARS: [0.02, 0.035],
      BRL: [6.75, 8],
      EUR: [43.3, 47.3],
    });
    expect(launch).not.toHaveBeenCalled();
  });

  it("identifica la moneda por su código aunque cambie el nombre", () => {
    const b = board();
    usd(b).fields.name.stringValue = "Dólar billete";
    expect(regulRows(b).find((r) => r.code === "USD")?.name).toBe("Dolar");
  });

  it("una pizarra sin dólar es una falla, no una lectura buena", () => {
    const b = board();
    b.documents = b.documents.filter((d: any) => d !== usd(b));
    expect(() => regulRows(b)).toThrow(/dólar/);
    expect(() => regulRows({})).toThrow(/dólar/);
  });

  it("si la lectura directa falla, prueba con el navegador", async () => {
    get.mockRejectedValue(new Error("Request failed with status code 403"));
    launch.mockRejectedValue(new Error("sin Chrome"));
    await new CambioRegul("cambio_regul").get_data();
    expect(launch).toHaveBeenCalledTimes(1);
  });
});
