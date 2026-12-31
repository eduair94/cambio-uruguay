import { describe, expect, it } from "vitest";
import { deliveryMonth, occupancyCostPct, saysFinished, saysPromoted, soldBeforeBuilt } from "../../classes/propertysales/presaleText";

const READ = "2026-12-30T10:00:00.000Z";
const month = (text: string) => deliveryMonth(text, READ);

// Phrases of real adverts (30/12/2026), without names.
describe("deliveryMonth", () => {
  it.each([
    ["Entrega prevista: diciembre de 2028.", "2028-12"],
    ["Entrega estimada: setiembre 2028", "2028-09"],
    ["Fecha probable de entrega: Septiembre 2027 Honorarios 3%", "2027-09"],
    ["se entrega en marzo del 2027. La unidad", "2027-03"],
    ["Entrega 2do semestre de 2028", "2028-12"],
    ["Estrena el primer semestre del 2028", "2028-06"],
    ["Ocupación último trimestre 2028", "2028-12"],
    ["entrega a fines de 2027", "2027-12"],
    ["Estrena mediados 2027", "2027-07"],
    ["Entrega 2027.", "2027-12"],
    ["Fecha estimada de entrega 1/11/2028", "2028-11"],
    ["A estrenar en junio/julio 2027", "2027-07"],
    ["Entrega agoto 2027!", "2027-08"],
  ])("%s", (text, expected) => expect(month(text)).toBe(expected));

  it("counts on the later end of a range", () => {
    expect(month("Entrega diciembre 2026 - marzo 2027")).toBe("2027-03");
  });
  it("does not take a payment plan, a promotion or a tenant for a delivery", () => {
    expect(month("Entrega 20%, saldo hasta diciembre 2030")).toBeNull();
    expect(month("Gastos de ocupación bonificados hasta 31/12/2027")).toBeNull();
    expect(month("Desocupación prevista para marzo de 2027")).toBeNull();
    expect(month("Entrega inmediata. Ley vigente hasta 2030")).toBeNull();
    expect(month("Entrega inmediata, exonerado de IRPF hasta 2030")).toBeNull();
    expect(month("se entrega alquilado en $22.000 hasta abril de 2027")).toBeNull();
    expect(month("A estrenar en Av Italia 2030, piso 4")).toBeNull();
    expect(month("A estrenar - renta asegurada hasta marzo 2028")).toBeNull();
  });
  it("skips a date already past", () => {
    expect(month("Entrega octubre 2026")).toBeNull();
    expect(month("Primera torre: entrega 2025. Segunda torre: entrega junio 2028")).toBe("2028-06");
  });
});

describe("occupancyCostPct", () => {
  it.each([
    ["Gastos de ocupación y conexiones: 4%. Comisión inmobiliaria: 3% + IVA", 4],
    ["Gastos de ocupacion: 4,5% (incluye conexiones, reglamento y plano)", 4.5],
    ["Gastos de Ocupación (Conexiones): 4 % del precio", 4],
    ["+4% de conexiones. Entrega diciembre 2027", 4],
    ["se debe agregar un 4% correspondiente a conexiones", 4],
    ["Gastos 3% por concepto de ocupación y conexiones", 3],
    ["durante obra 10%, ocupación 80% gastos de ocupación 4%", 4],
    ["Gastos de ocupación incluidos", 0],
    ["No se cobran gastos de ocupación", 0],
    ["5% gastos de ocupación (incluye gastos de conexión y reglamento)", 5],
    ["Incluye gastos de ocupación (4%)", 0],
    ["El precio incluye gastos de conexión", 0],
  ])("%s", (text, expected) => expect(occupancyCostPct(text)).toBe(expected));
  it("is unknown when the advert does not say it, and never a share of the plan", () => {
    expect(occupancyCostPct("El precio no incluye gastos de ocupación ni honorarios.")).toBeNull();
    expect(occupancyCostPct("El precio no incluye gastos de ocupación ni comisión inmobiliaria (3% + IVA)")).toBeNull();
    expect(occupancyCostPct("No se incluyen gastos de ocupación")).toBeNull();
    expect(occupancyCostPct("20% compromiso, 60% durante obra, 20% ocupación")).toBeNull();
  });
});

describe("soldBeforeBuilt", () => {
  it("reads the words of the advert", () => {
    expect(soldBeforeBuilt("Apartamento 1 dormitorio. Estrena agosto 2027", READ)).toBe(true);
    expect(soldBeforeBuilt("Venta pozo apartamento 1 dormitorio Blanqueada", READ)).toBe(true);
    expect(soldBeforeBuilt("Precios de pozo, metrajes de referencia", READ)).toBe(true);
    expect(soldBeforeBuilt("Precio de pozo. Entrega desde diciembre 2027", READ)).toBe(true);
    expect(soldBeforeBuilt("Torre I entrega inmediata. Torre II entrega diciembre 2028", READ)).toBe(true);
  });
  it("leaves a well, a light shaft and a finished home alone", () => {
    for (const text of ["Ventana a pozo de aire y luz", "Cuenta con pozo de agua propio", "No tiene saneamiento, dispone de pozo.",
      "Compra a precio de pozo con entrega inmediata", "Precio de pozo. A estrenar en abril de 2026", "Alquilado hasta marzo 2028",
      "En venta se entrega a partir de marzo 2027", "Se entrega alquilado en $22.000 hasta abril de 2027"])
      expect(soldBeforeBuilt(text, READ), text).toBe(false);
  });
});

it("tells a home that exists from one that does not", () => {
  expect(saysFinished("Apartamento Tres Cruces. Entrega inmediata", READ)).toBe(true);
  expect(saysFinished("Entrega estimada: noviembre 2026", READ)).toBe(true);
  expect(saysFinished("Primera torre: entrega 2025. Segunda torre: entrega junio 2028", READ)).toBe(false);
  expect(saysFinished("En pozo, consultá la entrega", READ)).toBe(false);
  expect(saysFinished("Torre I entrega inmediata. Torre II entrega diciembre 2028", READ)).toBe(false);
  expect(saysFinished("Entrega: 24 meses desde abril 2026", READ)).toBe(false);
});

it("knows the promoted-housing law by its names", () => {
  expect(saysPromoted("Amparado por la Ley N° 18.795")).toBe(true);
  expect(saysPromoted("Vivienda Promovida: exonera IRPF")).toBe(true);
  expect(saysPromoted("Apto banco")).toBe(false);
});
