// Real titles and lines of InfoCasas, Casasweb and Mercado Libre, 26/12/2026.
import { describe, expect, it } from "vitest";
import { depositoFacts, depositoKind, depositoRejected, pricePlusVat } from "../../classes/depositos/facts";

const facts = (text: string) => depositoFacts("Galpón", text);

describe("lo que dice el aviso", () => {
  it("lo afirmado, lo negado y lo que no dice", () => {
    expect(facts("Entrada para camiones, dos oficinas y baño. Sin vestuarios. Vigilancia 24 hs y cámaras de seguridad."))
      .toMatchObject({ trucks: true, office: true, bathroom: true, changingRoom: false, guard: true, alarm: true, dock: null, coldRoom: null });
    expect(facts("Altura 12 mts. Trifásica. Muelles de carga, playa de maniobras, entrepiso, montacargas y habilitación de Bomberos."))
      .toMatchObject({ threePhase: true, dock: true, yard: true, mezzanine: true, hoist: true, fire: true, heightM: 12 });
    expect(facts("Se vende con renta, dentro de parque industrial")).toMatchObject({ tenant: true, park: true });
  });
  it("una referencia de lugar no es un servicio", () => {
    expect(facts("Frente al Parque de las Ciencias, cerca de Zonamerica").park).toBeNull();
    expect(facts("Ex frigorífico reciclado").coldRoom).toBeNull();
    expect(facts("Está como para estrenar").brandNew).toBeNull();
  });
  it("los baños que cuenta el portal valen como dichos", () => {
    expect(depositoFacts("Galpón", "", 2).bathroom).toBe(true);
    expect(depositoFacts("Galpón", "", null).bathroom).toBeNull();
  });
});

describe("la altura", () => {
  it.each([
    ["Local de 1200m2 y con 12 mts de altura. Sin columnas", 12],
    ["Altura libre de 7,5 m", 7.5],
    ["Altura de 4 m en el frente y altura de 9 m al fondo", 9],
    ["Techo de dolmenit. Altura máxima permitida: 16,5 m. FOS 100 %", null],
    ["La normativa admite alturas entre 9 y 12 metros", null],
    ["Altura 21 metros\nRetiro frontal: 4 metros\nFOS: 80 %", null],
    ["Nave de 7 metros de altura con portón grande y piso de hormigón pulido. Altura permitida 16,5 m", 7],
    ["Galpón de 20 metros de frente", null],
  ])("%s: %s", (text, height) => expect(facts(text).heightM).toBe(height));
});

describe("qué es y qué no entra", () => {
  it.each([
    ["Alquiler de galpón industrial en Pando", "galpon"], ["Depósito logístico en Ruta 101", "deposito"],
    ["Local industrial en venta", "industrial"], ["Alquiler de baulera en Pocitos", "baulera"], ["Box en venta Centro", "baulera"],
    ["Galpón con box de lavado", "galpon"],
  ])("%s es %s", (title, kind) => expect(depositoKind(title)).toBe(kind));

  it("vendido, reservado o de otro rubro", () => {
    for (const title of ["VENDIDO galpón en Aguada", "Galpón en Pando reservado", "Casa en venta con jardín", "Terreno en Ruta 8"]) expect(depositoRejected(title), title).toBe(true);
    for (const title of ["Casa con galpón de 300 m2", "Terreno con galpón", "Venta de depósito"]) expect(depositoRejected(title), title).toBe(false);
  });

  it("el IVA del precio, no el de la comisión", () => {
    expect(pricePlusVat("Galpón", "Precio U$S 3.500 + IVA")).toBe(true);
    expect(pricePlusVat("Galpón", "Comisión: un mes de alquiler + IVA")).toBe(false);
  });
});
