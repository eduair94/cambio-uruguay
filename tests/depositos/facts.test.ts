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
  it.each([
    ["No entran camiones", "trucks", false], ["No apto para camiones", "trucks", false], ["Sin entrada para camiones", "trucks", false],
    ["Sin columnas con acceso para camiones", "trucks", true], ["Sin columnas, oficina y baño", "office", true],
    ["No cuenta con corriente trifásica", "threePhase", false], ["Posibilidad de trifásica", "threePhase", null],
    ["Posibilidad de realizar entrepiso", "mezzanine", null], ["Ex planta del frigorífico Castro", "coldRoom", null],
    ["No tiene habilitación de bomberos", "fire", false], ["Habilitación de bomberos vigente", "fire", true],
    ["A 8 km de Pando, Ruta 101 y Zona Franca", "park", null], ["Ubicado en Zona Franca", "park", true], ["Ideal para depósito, estacionamiento de vehículos", "parking", null], ["Se le puede agregar 500m2 oficinas", "office", null],
    ["Apto para edificio de oficinas", "office", null], ["Ideal logística, con 3 oficinas", "office", true], ["Lugar para instalación de montacargas", "hoist", null],
    ["Piso ideal para tránsito de montacargas", "hoist", null], ["Ideal para instalación de entrepisos", "mezzanine", null], ["Opción de vigilancia presencial con casa de sereno", "guard", null],
    ["Adaptable para oficinas", "office", null], ["Puede servir como estacionamiento", "parking", null], ["Estacionamiento no techado", "parking", true],
    ["Habilitación de bomberos en trámite", "fire", null], ["Oficinas a construir", "office", null],
    ["Camiones no ingresan", "trucks", false], ["Apto para camiones", "trucks", true], ["Trifásica: no", "threePhase", false], ["Baño: no tiene", "bathroom", false],
    ["No necesita habilitación de bomberos", "fire", null], ["A metros del cuartel de bomberos", "fire", null], ["Frente al Frigorífico Canelones", "coldRoom", null],
    ["Se puede instalar trifásica", "threePhase", null], ["Baños a estrenar", "brandNew", null], ["Galpón a estrenar", "brandNew", true], ["Ideal para empresas, centros logísticos, depósitos", "park", null], ["Local sobre Ruta 84, prox Zonamerica", "park", null], ["Alquiler en complejo industrial ideal para local comercial", "park", true],
  ] as const)("%s: %s %s", (text, name, value) => expect(facts(text)[name]).toBe(value));
  it.each([
    ["Muro perimetral de 2,5 m de altura. Altura bajo viga 12,30 m", 12.3], ["Portón de 3,70 metros de altura", null], ["Entrada para vehículos de 3,50 m de altura", null],
    ["Racks de 6 metros de altura", null], ["4 m de altura de portón", null], ["Entrada de camiones, 8 m de altura", 8],
  ] as const)("altura: %s", (text, value) => expect(facts(text).heightM).toBe(value));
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
    for (const title of ["VENDIDO galpón en Aguada", "Galpón en Pando reservado", "Casa en venta con jardín", "Terreno en Ruta 8", "Alquiler Oficina Local Ciudad Vieja A La Calle", "Alquiler De Monoambiente A Estrenar En Pando", "Contenedor Maritimo De 40 Pies Venta Y Alquiler", "Venta casa con galpón", "Terreno industrial en Ruta 5", "Terreno en parque industrial", "Venta de lotes en parque empresarial sobre Ruta Interbalnearia", "Chacra en Venta en Canelones con 10Has, 3 galpones, 1 casa y apto", "Iza - Venta Local Comercial. CON RENTA", "2324/P/2 Venta Terreno La Blanqueada c/construccion"]) expect(depositoRejected(title), title).toBe(true);
    for (const title of ["Marcos Sastre, 500 M2, Entrada Para Contenedores !!", "Gral Hornos Proximo Shopping Y Agraciada, 380 M2 !!", "Terreno con galpón", "Venta o Alquiler Con 3 Apartamentos Galpón de 10 mts de Altura", "Venta de depósito", "Local depósito y apartamento", "VENTA Y ALQUILER LOCAL COMERCIAL GALPON DEPOSITO", "San Martín y Libres, 2950 m2 construídos, terreno 3185 m2", "Alquiler Local 5560m2 edif. 5 has de terreno. San José", "Venta 1200m2 en terreno de 4339m2 en Bella Vista", "Alquiler - Local Industrial- Chacra 5has con Galpon 600mt2"]) expect(depositoRejected(title), title).toBe(false);
  });

  it("el IVA del precio, no el de la comisión", () => {
    expect(pricePlusVat("Galpón", "Precio U$S 3.500 + IVA")).toBe(true);
    expect(pricePlusVat("Galpón", "Comisión: un mes de alquiler + IVA")).toBe(false);
  });
});
