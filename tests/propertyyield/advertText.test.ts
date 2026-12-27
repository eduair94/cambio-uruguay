import { describe, expect, it } from "vitest";
import { declaredRentUsd, namesAnotherPlace, needsWork, wantsUpdating } from "../../classes/propertyyield/advertText";

const says = (description: string, title = "Apartamento en venta") => ({ title, description });
const rent = (description: string) => declaredRentUsd(says(description), 40);

describe("declaredRentUsd", () => {
  it("reads what a tenant pays today, in either currency", () => {
    expect(rent("Actualmente alquilado en $ 28.000 + gastos comunes")).toBe(700);
    expect(rent("Se vende con renta de U$S 650 mensuales")).toBe(650);
    expect(rent("Renta actual: $ 24.000 mensuales")).toBe(600);
  });
  it("ignores another time, a wish and a figure that is no monthly rent", () => {
    expect(rent("Estuvo alquilado en $ 28.000")).toBeNull();
    expect(rent("Podría ser alquilado en $ 28.000")).toBeNull();
    expect(rent("Potencial renta mensual de $ 28.000")).toBeNull();
    expect(rent("Alquilado. Precio U$S 125.000")).toBeNull();
    expect(rent("Alquilado en U$S 95.000")).toBeNull();
    expect(rent("Gastos comunes $ 5.000")).toBeNull();
    expect(rent("Garage alquilado en $ 5.000")).toBeNull();
    expect(rent("Alquilado $ 5.000 de gastos comunes")).toBeNull();
  });
});

describe("state of the home", () => {
  it("leaves out one that cannot be let as it is", () => {
    for (const text of ["Casa a terminar", "Para reciclar o demoler", "Necesita reparaciones en el techo", "Estado regular"]) expect(needsWork(says(text)), text).toBe(true);
  });
  it("does not read a denial, or a contract about to end, as work to do", () => {
    for (const text of ["No necesita reformas", "Pronta para entrar, sin necesidad de reparaciones", "Alquilado, contrato por terminar el contrato en marzo"]) expect(needsWork(says(text)), text).toBe(false);
  });
  it("tells a dated home from an unfinished one", () => {
    expect(wantsUpdating(says("Cocina para actualizar a su gusto"))).toBe(true);
    expect(needsWork(says("Cocina para actualizar a su gusto"))).toBe(false);
  });
});

describe("namesAnotherPlace", () => {
  const filed = { department: "Montevideo", locality: "Montevideo", neighborhood: "Pocitos" };
  it("only when the title names a neighbourhood that is not the filed one", () => {
    expect(namesAnotherPlace({ ...filed, title: "Apartamento en Malvín" })).toBe(true);
    expect(namesAnotherPlace({ ...filed, title: "Apartamento en Pocitos" })).toBe(false);
    expect(namesAnotherPlace({ ...filed, title: "Apartamento de 2 dormitorios" })).toBe(false);
  });
});
