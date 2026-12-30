// fortex.com.uy/api/ex, detrás de Cloudflare: desde el 30/12/2026 le contesta 403 al VPS.
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CambioFortex, { fortexRows } from "../classes/cambios/fortex";
import * as pushedPages from "../classes/pushedpages/store";

// Recortado de la respuesta real del 30/12/2026.
const BODY = {
  conversions: {
    USD: { USD: 1, UYU: 40.95 },
    UYU: { USD: 0.023781212841855, UYU: 1 },
    EUR: { USD: 1.065, UYU: 43.61175 },
    ARS: { USD: 0.00058823529411765, UYU: 0.024088235294118 },
    BRL: { USD: 0.17699115044248, UYU: 7.2477876106195 },
  },
  visual_conversions: { UYU: { USD: 42.05, UYU: 1, EUR: 46.88575, ARS: 0.029, BRL: 7.9339622641509 } },
};
const ROWS = [
  { code: "USD", type: "", name: "", buy: 40.95, sell: 42.05 },
  { code: "EUR", type: "", name: "", buy: 43.61175, sell: 46.88575 },
  { code: "ARS", type: "", name: "", buy: 0.024088235294118, sell: 0.029 },
  { code: "BRL", type: "", name: "", buy: 7.2477876106195, sell: 7.9339622641509 },
];

const save = vi.fn();
const scraper = () => {
  const cambio = new CambioFortex("fortex");
  cambio.dbFortex = { getAnUpdateEntry: save } as any;
  return cambio;
};

beforeEach(() => save.mockReset());
afterEach(() => vi.restoreAllMocks());

describe("fortexRows", () => {
  it("lee compra y venta en pesos, venga como objeto o como texto", () => {
    expect(fortexRows(BODY)).toEqual(ROWS);
    expect(fortexRows(JSON.stringify(BODY))).toEqual(ROWS);
  });

  it("no saca filas de un desafío ni de un JSON sin cotizaciones", () => {
    for (const body of ["<title>Just a moment...</title>", "null", "{}", undefined]) expect(fortexRows(body)).toEqual([]);
  });
});

describe("CambioFortex.get_data", () => {
  it("con la API abierta no mira la copia empujada", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({ data: BODY });
    const pushed = vi.spyOn(pushedPages, "loadPushedPage");

    expect(await scraper().get_data()).toEqual(ROWS);
    expect(pushed).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith({ date: expect.any(Date) }, BODY.visual_conversions);
  });

  it("con 403 lee la copia que empujó el mini PC", async () => {
    vi.spyOn(axios, "get").mockRejectedValue(new Error("Request failed with status code 403"));
    vi.spyOn(pushedPages, "loadPushedPage").mockResolvedValue(JSON.stringify(BODY));

    expect(await scraper().get_data()).toEqual(ROWS);
  });

  it("sin copia reciente falla con el error de la web, para que /estado lo muestre", async () => {
    vi.spyOn(axios, "get").mockRejectedValue(new Error("Request failed with status code 403"));
    vi.spyOn(pushedPages, "loadPushedPage").mockResolvedValue(null);

    await expect(scraper().get_data()).rejects.toThrow("403");
    expect(save).not.toHaveBeenCalled();
  });

  it("una respuesta sin cotizaciones es un error, no una casa sin filas", async () => {
    vi.spyOn(axios, "get").mockResolvedValue({ data: { conversions: {} } });
    await expect(scraper().get_data()).rejects.toThrow("sin cotizaciones");
  });
});
