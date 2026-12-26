// Títulos reales de Mercado Libre y Marketplace leídos el 26/12/2026.
import { describe, expect, it } from "vitest";
import { bedroomsOf, feetOf, isContainerAdvert, kindOf, landOf, m2Of, modulesOf, operationOf, readFicha } from "../../classes/contenedores/specs";

describe("isContainerAdvert", () => {
  it.each([
    "Casa Contenedor 1 Dormitorio",
    "Contenedor Maritimo De 40 Pies Venta Y Alquiler",
    "Oficinas En Contendores 20 Y 40 Pies",
    "Terreno De 515 M2 Con Casa Contenedor A Pasos De La Playa",
    "Contenedor 12 mts con trabajo de herrería (vacío)",
  ])("acepta %s", (title) => expect(isContainerAdvert(title)).toBe(true));

  it.each([
    "Casa De Isopanel 3 Dormitorios Y 1 Contenedor De 20",
    "Casa y contenedor en Las Piedras",
    "Galpón 1200 M2 Con Entrada Contenedores",
    "Galpón con acceso para contenedores",
    "Campo con contenedor en Rocha",
    "Contenedor De Basura 120 Litros Con Ruedas",
    "Contenedor papelera reciclaje",
    "Contenedor Organizador Hermético",
    "Cabaña tipo container",
    "Casa contenedor por día en La Paloma",
    "Compro contenedor 20 pies",
    "Heladera usada",
  ])("descarta %s", (title) => expect(isContainerAdvert(title)).toBe(false));
});

describe("kindOf", () => {
  it.each([
    ["Casa Contenedor 1 Dormitorio", "casa"],
    ["Contenedor Vivienda 40 pies dos dormitorios", "casa"],
    ["Monoambiente En Contenedor 20 Pies", "casa"],
    ["Contenedor Maritimo De 40 Pies Venta Y Alquiler", "maritimo"],
    ["Vendo contenedor, leer descripción", "maritimo"],
    ["Contenedor 40 pies ideal para casa u oficina", "maritimo"],
    ["Contenedor 20 pies para hacer casa", "maritimo"],
    ["Contenedor Refrigerado 40 Pies", "refrigerado"],
    ["Contenedor Térmico 20 Pies", "refrigerado"],
    ["Oficina contenedor nueva", "modulo"],
    ["Contenedor Reformado ideal para negocio", "modulo"],
    ["Alquiler Y Venta De Contenedor 20 Pies Hc Modificado A Oficina", "modulo"],
  ])("%s es %s", (title, kind) => expect(kindOf(title)).toBe(kind));

  it("una caja con dormitorios en su ficha es una casa", () => {
    expect(kindOf("Contenedor 40 Pies", 1)).toBe("casa");
    expect(kindOf("Contenedor 40 Pies", 0)).toBe("maritimo");
  });
});

describe("operationOf", () => {
  it("manda el rubro de Mercado Libre", () => {
    expect(operationOf("Oficinas En Contendores 20 Y 40 Pies", "MLU6395", 250)).toBe("alquiler");
    expect(operationOf("Contenedor Maritimo De 40 Pies Venta Y Alquiler", "MLU455468", 3_294)).toBe("venta");
    expect(operationOf("Casa contenedor", "MLU6394", 80)).toBeNull();
  });
  it("sin rubro conocido manda el título, y el precio desempata", () => {
    expect(operationOf("Alquilo contenedor 20 pies", null, 100)).toBe("alquiler");
    expect(operationOf("Alquiler y venta de contenedores", null, 280)).toBe("alquiler");
    expect(operationOf("Alquiler y venta de contenedores", null, 2_500)).toBe("venta");
    expect(operationOf("Contenedor 40 pies", "MLU1234", 2_500)).toBe("venta");
  });
});

describe("la ficha", () => {
  it.each([
    ["Contenedor 40 Pies Hc", 40], ["Contenedor de 20'", 20], ["vivienda contenedor 12 metros", 40], ["Contenedor 6 mts", 20],
    ["Contenedor 6x2,44", 20], ["Oficinas En Contendores 20 Y 40 Pies", null], ["Casa contenedor 45 m2", null],
    ["Casa contenedor 12 m2", null], ["2 contenedores de 40 pies", 40], ["Contenedor", null],
  ])("largo de %s: %s", (title, feet) => expect(feetOf(title)).toBe(feet));

  it("superficie, dormitorios y cantidad de contenedores", () => {
    expect(m2Of("Casa contenedor 36m²")).toBe(36);
    expect(m2Of("Casa contenedor 44,5 mts2")).toBe(44.5);
    expect(m2Of("Contenedor 40 pies")).toBeNull();
    expect(bedroomsOf("Contenedor Vivienda 40 pies dos dormitorios")).toBe(2);
    expect(bedroomsOf("Casa Contenedor Monoambiente")).toBe(0);
    expect(bedroomsOf("Casa contenedor")).toBeNull();
    expect(modulesOf("Casa de 2 contenedores de 40 pies")).toBe(2);
    expect(modulesOf("Casa contenedor doble")).toBe(2);
    expect(modulesOf("Casa contenedor")).toBeNull();
    expect(modulesOf("Contenedor doble 40 pies")).toBe(2);
  });

  it("con terreno, sin terreno o sin decir", () => {
    expect(landOf("Terreno De 515 M2 Con Casa Contenedor")).toBe(true);
    expect(landOf("Casa contenedor sin terreno")).toBe(false);
    expect(landOf("Casa contenedor para tu terreno")).toBe(false);
    expect(landOf("Casa contenedor a retirar")).toBe(false);
    expect(landOf("Casa contenedor 2 dormitorios")).toBeNull();
  });

  it("la superficie de un terreno no es la de la casa", () => {
    expect(readFicha("Terreno De 515 M2 Con Casa Contenedor").m2).toBeNull();
  });

  it("estado: nuevo, usado o los dos", () => {
    expect(readFicha("Contenedor 40 HC one trip").state).toBe("nuevo");
    expect(readFicha("Contenedor 20 pies usado").state).toBe("usado");
    expect(readFicha("Contenedores nuevos y usados").state).toBeNull();
    expect(readFicha("Contenedor 20 pies").state).toBeNull();
  });

  it("lo que el aviso dice además", () => {
    const ficha = readFicha("Oficina contenedor 20 pies con baño equipada fianaciado haata en 60 cuotas", "Aislación en poliuretano");
    expect(ficha).toMatchObject({ uses: ["oficina", "bano"], bathrooms: 1, equipped: true, financing: true, insulated: true, highCube: false });
    expect(readFicha("Casa contenedor sin terminar").unfinished).toBe(true);
  });
});
