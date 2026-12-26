// Títulos reales de Mercado Libre y Marketplace leídos el 26/12/2026.
import { describe, expect, it } from "vitest";
import { bedroomsOf, feetOf, isContainerAdvert, isTaken, kindOf, landOf, m2Of, modulesOf, namesItsPlace, operationOf, readFicha } from "../../classes/contenedores/specs";

describe("isContainerAdvert", () => {
  it.each([
    "Casa Contenedor 1 Dormitorio",
    "Contenedor Maritimo De 40 Pies Venta Y Alquiler",
    "Oficinas En Contendores 20 Y 40 Pies",
    "Terreno De 515 M2 Con Casa Contenedor A Pasos De La Playa",
    "Contenedor 12 mts con trabajo de herrería (vacío)",
    "Cabaña Con Contenedores 20 Pies 1 Dormitorio",
    "Casa hecha con dos contenedores de 40",
    "Vendo o permuto contenedor 40 pies",
    "Contenedores Marítimos !!! Refrigerados 40 Pies High Cube Estandar 20 Pies",
    "Casa contenedor sobre trailer",
    "Chacra con casa contenedor 5 has",
    "Contenedor 40 pies para campo",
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
    "Vendo Terreno Ph 600 M2 Con Casa De Isopanel De 2 Dorm + 1 Baños Y 1 Contenedor De 20",
    "Permuto auto por contenedor",
    "Campo De Invernada 72 Has Con Mejoras. Contenedor, Pozo Agua Y Bebederos",
    "Semirremolque porta contenedor 40 pies",
    "Chasis para contenedor 20 pies",
    "Escalera para contenedor",
  ])("descarta %s", (title) => expect(isContainerAdvert(title)).toBe(false));
});

describe("isTaken", () => {
  it("lo que el título da por terminado", () => {
    for (const title of ["VENDIDA Casa contenedor", "Contenedor 20 pies ALQUILADO", "Reservado: contenedor 40 pies"]) expect(isTaken(title), title).toBe(true);
    for (const title of ["Vendo contenedor 20 pies", "Alquiler de contenedores", "Casas contenedor, más de 100 vendidas", "Vendo casa contenedor alquilada, renta asegurada"]) expect(isTaken(title), title).toBe(false);
  });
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
    ["Oficina contenedor con aislación térmica", "modulo"],
    ["Contenedor 40 pies apto exportación", "maritimo"],
    ["Contenedor 40 pies apto para carga", "maritimo"],
    ["Contenedor 2 Dormito 40 Pies Hc", "casa"],
    ["Contenedor ideal oficina", "maritimo"],
    ["Ideal para playa! Casa contenedor 1 dormitorio", "casa"],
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
    expect(operationOf("Contenedor 20 pies, se alquila ideal para depósito", null, 90)).toBe("alquiler");
  });
  it("pagar en cuotas mensuales o comprar para renta es una venta", () => {
    expect(operationOf("Casa contenedor financiada en cuotas mensuales", null, 18_000)).toBe("venta");
    expect(operationOf("Casa contenedor ideal para renta", null, 18_000)).toBe("venta");
    expect(operationOf("No pagues más alquiler, casa contenedor", null, 26_500)).toBe("venta");
    expect(operationOf("Dejá de pagar alquiler! Casa contenedor", null, 15_000)).toBe("venta");
  });
});

describe("la ficha", () => {
  it.each([
    ["Contenedor 40 Pies Hc", 40], ["Contenedor de 20'", 20], ["vivienda contenedor 12 metros", 40], ["Contenedor 6 mts", 20],
    ["Contenedor 6x2,44", 20], ["Oficinas En Contendores 20 Y 40 Pies", null], ["Casa contenedor 45 m2", null],
    ["Casa contenedor 12 m2", null], ["2 contenedores de 40 pies", 40], ["Contenedor", null],
    ["Casa contenedor 40 + 20 Pies", null], ["Contenedores 20/40 Pies", null], ["Contenedor 40 Pies X 2", 40],
    ["Casa contenedor 12 mts 2 dormitorios", 40], ["Contenedor 12 m 2", null],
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
    expect(modulesOf("Contenedor 40 Pies X 2")).toBe(2);
    expect(modulesOf("Contenedor 20 pies x 2,44")).toBeNull();
    expect(modulesOf("Casa contenedor 40 pies x 8 pies")).toBeNull();
    expect(bedroomsOf("Contenedor 2 Dormito 40 Pies Hc")).toBe(2);
    expect(m2Of("Casa contenedor 12 mts 2 dormitorios")).toBeNull();
    expect(m2Of("Casa contenedor 14 m 2 baños")).toBeNull();
    expect(m2Of("Casa contenedor 36 m 2")).toBe(36);
    for (const title of ["Casa contenedor 1 O 2 Dormitorios", "Casa contenedor Uno O Dos Dormitorios", "Casa contenedor Hasta 3 Dorm.", "Casa contenedor 1/2 dormitorios"]) expect(bedroomsOf(title), title).toBeNull();
    expect(bedroomsOf("Casa de un contenedor y 2 dormitorios")).toBe(2);
  });

  it("con terreno, sin terreno o sin decir", () => {
    expect(landOf("Terreno De 515 M2 Con Casa Contenedor")).toBe(true);
    expect(landOf("Casa contenedor sin terreno")).toBe(false);
    expect(landOf("Casa contenedor para tu terreno")).toBe(false);
    expect(landOf("Casa contenedor a retirar")).toBe(false);
    expect(landOf("Casa contenedor 2 dormitorios")).toBeNull();
    for (const title of ["Casa contenedor con terreno, llave en mano", "Casa contenedor ideal para descanso, con terreno propio", "Casa contenedor excelente para vivir, terreno 300 m2"]) expect(landOf(title), title).toBe(true);
    for (const title of [
      "Casa contenedor, precio sin incluir terreno", "Casa contenedor sin lote", "Casa contenedor, la llevamos a tu terreno", "Casa contenedor, si tenés terreno te la financiamos",
    ]) expect(landOf(title), title).toBe(false);
    for (const title of [
      "Casa contenedor llave en mano", "Casa contenedor entrega inmediata", "Casa contenedor flete gratis",
      "Casa contenedor ideal campo o playa", "Casa contenedor con panel solar",
      "Contenedor 40 pies para campo", "Casa contenedor con sistema solar", "Casa contenedor con kit solar",
    ]) expect(landOf(title), title).toBeNull();
  });

  it("un título que ubica la casa en un lugar", () => {
    for (const title of [
      "En San Luis, Canelones, casa contenedor", "Casa contenedor A 3 Cuadras De Playa", "Casa contenedor en La Paloma",
      "Casa contenedor a pasos de la playa", "Casa Contenedor en Punta del Diablo",
    ]) expect(namesItsPlace(title), title).toBe(true);
    for (const title of [
      "Casa contenedor en Canelones", "Casa contenedor 2 dormitorios en venta", "Casa contenedor en cuotas",
      "Casa contenedor ideal para playa", "Casa contenedor 40 pies en obra gris", "Casa contenedor, fábrica en Pando",
    ]) expect(namesItsPlace(title), title).toBe(false);
  });

  it("la superficie de un terreno no es la de la casa", () => {
    expect(readFicha("Terreno De 515 M2 Con Casa Contenedor").m2).toBeNull();
    expect(readFicha("Terreno de 1.200 m2 con casa contenedor").m2).toBeNull();
    expect(readFicha("Terreno de 1.200 m2 con casa contenedor de 36 m2").m2).toBe(36);
    expect(readFicha("Casa contenedor 30 m2 en 400 m2 de terreno").m2).toBe(30);
    expect(m2Of("Casa contenedor 1.200 m2")).toBeNull();
  });

  it("estado: nuevo, usado o los dos", () => {
    expect(readFicha("Contenedor 40 HC one trip").state).toBe("nuevo");
    expect(readFicha("Contenedor 20 pies usado").state).toBe("usado");
    expect(readFicha("Contenedores nuevos y usados").state).toBeNull();
    expect(readFicha("Contenedor 20 pies").state).toBeNull();
    expect(readFicha("Contenedores 40hc Semi Nuevos Año 2020 Usd 3300 + Iva").state).toBe("usado");
  });

  it("lo que el aviso dice además", () => {
    const ficha = readFicha("Oficina contenedor 20 pies con baño equipada fianaciado haata en 60 cuotas", "Aislación en poliuretano");
    expect(ficha).toMatchObject({ uses: ["oficina", "bano"], bathrooms: 1, equipped: true, financing: true, insulated: true, highCube: false });
    expect(readFicha("Casa contenedor sin terminar").unfinished).toBe(true);
  });
});
