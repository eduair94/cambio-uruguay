// prexcard.com/hacelabien sólo publica una dirección del peso argentino: cargar $AR pagando con la
// cuenta uruguaya (Prex VENDE el peso). Hasta el 30/11/2026 la fila guardaba compra = venta
// redondeadas a dos decimales: 0,02 contra una venta real de 0,0247.
import { describe, expect, it } from "vitest";
import { prexArsRow } from "../classes/cambios/prex";

describe("prexArsRow", () => {
  it("la venta es cotizacionUy / cotizacionArg con cuatro decimales (30/11/2026: 41,05 / 1.662)", () => {
    expect(prexArsRow(1662, 41.05)).toEqual({ code: "ARS", type: "", name: "", buy: 0, sell: 0.0247 });
  });

  it("no inventa una compra: la página no la publica", () => {
    expect(prexArsRow(1662, 41.05)!.buy).toBe(0);
  });

  it("null con una cotización que no es un número positivo", () => {
    expect(prexArsRow(NaN, 41.05)).toBeNull();
    expect(prexArsRow(1662, NaN)).toBeNull();
    expect(prexArsRow(0, 41.05)).toBeNull();
    expect(prexArsRow(1662, 0)).toBeNull();
  });
});
