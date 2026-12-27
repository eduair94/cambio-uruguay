import { describe, expect, it } from "vitest";
import { HECTARE, landArea } from "../../classes/terrenos/area";
import { landConditions, landFacts, landUnavailable, seaBand } from "../../classes/terrenos/facts";
import { readLand } from "../../classes/terrenos/price";
import { builtSurface, hasBuilding, landAddress, landKind, landRow } from "../../classes/terrenos/project";
import { NOW, reading, stored } from "./factory";

// Real adverts of InfoCasas (2026-12-26), by id: the figures are the portal's field and the words, the seller's.
const lot = (declared: number | null, amount: number, title: string, description = "", currency: "USD" | "UYU" = "USD") =>
  readLand({ kind: "terreno", amount, currency, usdUyu: 40, declared, title, description });
const farm = (declared: number | null, amount: number, title: string, description = "") =>
  readLand({ kind: "chacra", amount, currency: "USD", usdUyu: 40, declared, title, description });

describe("surface: the portal's field has no unit and the text settles it", () => {
  it("194549623: a 3 typed among lots is three hectares", () => {
    expect(lot(3, 260_000, "Terreno en venta de 3ha ubicado en Libertad", "predio de 3 hectáreas").area).toEqual({ m2: 30_000, check: "confirmed" });
  });
  it("193180070: 7.440 cut at the point", () => {
    expect(lot(7, 130_000, "Oportunidad 7.440 M2. Una Cuadra Entera En La Paloma", "Superficie total: 7.440 m² en un solo padrón.").area?.m2).toBe(7_440);
  });
  it("191687439: a placeholder gives way to the title", () => {
    expect(lot(1, 965_000, "Reserva De Tierra - 50.995 M2").area).toEqual({ m2: 50_995, check: "text" });
  });
  it("a figure the text contradicts is a conflict, never a guess", () => {
    expect(lot(535, 25_000, "VENTA/Terreno 600 m2/Ciudad del Plata", "terreno de 600 metros cuadrados").area?.check).toBe("conflict");
  });
  it("the hectares of the neighbourhood are not another figure for the lot", () => {
    expect(landArea({ kind: "terreno", declared: 1_000, title: "Lote en barrio privado", description: "un predio de 45 hectáreas con laguna", priceUsd: 90_000 })?.check).toBe("declared");
  });
  it("m² of a house are not the land's", () => {
    expect(landArea({ kind: "terreno", declared: 800, title: "Terreno", description: "con casa de 92 m2 edificados", priceUsd: 90_000 })).toEqual({ m2: 800, check: "declared" });
  });
  it("rural fields carry hectares, or m² that somebody typed", () => {
    expect(farm(24, 350_000, "Campo de 24 hectáreas").area?.m2).toBe(24 * HECTARE);
    expect(farm(29_530, 250_000, "Campo 29,5 Hás.", "29,5 hectáreas").area?.m2).toBe(29.5 * HECTARE);
    expect(farm(570_000, 900_000, "Campo en venta").area).toEqual({ m2: 570_000, check: "declared" });
  });
});

describe("price: what the amount buys", () => {
  it("193143506 and 191129917: one hectare's price becomes the whole field's", () => {
    expect(farm(298, 2_700, "Campo Ganadero en Artigas", "Superficie: 298 ha.").price).toMatchObject({ usd: 804_600, amount: 2_700, basis: "per_hectare" });
    expect(farm(null, 11_500, "Campo 143has Borde Rio Sta Lucia", "Vendo 143 Hectáreas. Precio POR HECTÁREA USD 11.500").price).toMatchObject({ usd: 1_644_500, basis: "per_hectare" });
  });
  it("194283771 and 194487482: a down payment is not a price", () => {
    expect(lot(300, 9_000, "venta de terreno en progreso, entrega y financiación", "Entrega de 9.000 dólares más 96 cuotas de 14.850 pesos. 300m2").price).toBe("down_payment");
    expect(typeof lot(400, 24_000, "Terreno de 400m2 en venta Montes de Solymar", "Entrega de USD 24.000 + 183 cuotas de 16 UR", "UYU").price).toBe("string");
  });
  it("191089854: \"lotes desde\" is the cheapest of several", () => {
    expect(lot(2_000, 58_000, "Construí La Casa De Tus Sueños", "Con lotes desde USD 58.000. Superficie: 2000 metros cuadrados.").price).toMatchObject({ usd: 58_000, from: true });
  });
  it("fillers and prices to ask for are not published", () => {
    for (const amount of [1, 1_111, 99_999_999, 123_456]) expect(lot(600, amount, "Terreno").price).toBe("placeholder");
  });
  it("pesos become dollars with the day's rate", () => {
    expect(lot(400, 2_000_000, "Terreno de 400 m2", "", "UYU").price).toMatchObject({ usd: 50_000, amount: 2_000_000, currency: "UYU" });
  });
});

describe("facts: only what the seller writes, and a denial is not a statement", () => {
  it("reads services, measures and rules", () => {
    const facts = landFacts("Terreno esquina", "15 metros de frente por 40 metros de fondo. Cuenta con UTE y OSE, sin saneamiento. FOS 40% FOT 120%. Altura máxima 8,5 m. Acepta permuta. Se financia.");
    expect(facts).toMatchObject({ frontM: 15, depthM: 40, corner: true, power: true, water: true, sewer: false, fos: 40, fot: 120, heightM: 8.5, swap: true, financing: true });
  });
  it("silence is unknown", () => {
    expect(landFacts("Terreno en venta", "Muy lindo.")).toMatchObject({ power: null, water: null, sewer: null, corner: null, gated: null });
  });
  it("a distance to the beach is not a frontage", () => {
    expect(landFacts("Terreno", "a 200 metros del mar").frontM).toBeNull();
    expect(seaBand("a 200 metros del mar")).toBe("200");
    expect(seaBand("a solo 3 cuadras de la playa")).toBe("500");
    expect(seaBand("frente al mar")).toBe("front");
  });
  it("194688051 sells possession rights; 193104224 says it does not", () => {
    expect(landConditions("Terreno", "Se vende mediante cesión de derechos posesorios, con más de 60 años de posesión.")).toContain("possession");
    expect(landConditions("Terreno en La Paloma", "Propiedad ESCRITURADA (no son derechos posesorios).")).toEqual([]);
  });
  it.each([
    ["no es zona inundable", []], ["libre de área inundable", []], ["No se trata de zona inundable", []], ["terreno alto, nunca se inunda", []], ["zona no inundable", []],
    ["la zona más baja de la calle, no siendo un área inundable", []], ["no está en zona inundable", []],
    ["Campo de 20 hectáreas, sin zonas inundables", []], ["No tiene zonas inundables", []], ["No posee áreas inundables", []], ["Sin partes inundables", []],
    ["No cuenta con sectores inundables", []], ["Lejos de zonas inundables", []], ["nada inundable", []], ["NO-INUNDABLE", []], ["no apto inundable", []], ["no resulta inundable", []],
    ["jamás se inundó ni es inundable", []], ["¿Inundable? No", []], ["Inundable: no.", []], ["Por encima de la cota inundable", []], ["Cero inundable", []],
    ["Alejado de áreas inundables", []], ["a 300 metros de la zona inundable", []], ["Terreno inundable. No tiene mejoras", ["floodable"]],
    ["una parte inundable al fondo", ["floodable"]], ["terreno inundable", ["floodable"]], ["No tiene construcciones. Tiene zonas inundables", ["floodable"]], ["bajo, se inunda cada invierno", ["floodable"]], ["la zona baja del fondo puede inundarse", ["floodable"]],
    ["agua en pozo semisurgente", []], ["terreno en pozo de agua", []], ["lotes en pozo, entrega 2028", ["presale"]], ["Preventa de lotes", ["presale"]],
    ["Entrega inmediata de la posesión del terreno", []], ["posesión con la firma del boleto", []], ["vende la posesión", ["possession"]], ["posesión de más de 30 años", ["possession"]],
    ["No se vende posesión con 30 años", []], ["No corresponde a preventa", []], ["No se vende financiado. Preventa de lotes", ["presale"]],
    ["no es venta de derechos posesorios", []], ["Entrega de posesión con 10 años de garantía", []], ["sin títulos pendientes", []], ["terreno sin título", ["possession"]],
    ["no hay derechos hereditarios de por medio", []], ["se vende cuota indivisa", ["rights"]],
  ])("%s", (text, conditions) => expect(landConditions("Terreno", text)).toEqual(conditions));
  it("sold and reserved adverts leave", () => {
    expect(landUnavailable("RESERVADO - Terreno en Solanas", "")).toBe(true);
    expect(landUnavailable("Terreno en zona reservada", "")).toBe(false);
  });
});

describe("what stands on the land", () => {
  const has = (description: string, title = "Terreno en venta") => hasBuilding({ title, description }, null);
  it("the portal's built field repeats the lot in most adverts and then says nothing", () => {
    expect(builtSurface(1_000, 1_000)).toBeNull();
    expect(builtSurface(1_066, null, 1_000)).toBeNull();
    expect(builtSurface(179, 1_180)).toBe(179);
  });
  it("finds houses, sheds and ruins", () => {
    for (const text of ["cuenta con una casa de 2 dormitorios", "terreno con galpón de 400 m2", "actualmente posee una construcción de 80 m2", "la casa principal es amplia", "con edificación a demoler"]) expect(has(text), text).toBe(true);
  });
  it("does not take a plan, a rule or a neighbour for a building", () => {
    for (const text of ["ideal para construir una casa de 100 m2", "terrenos con construcción inmediata", "permite la construcción de 200 m2", "actividades compatibles con vivienda", "zona con casas de alto nivel"]) expect(has(text), text).toBe(false);
  });
});

describe("the public row", () => {
  it("an address that says nothing is no address", () => {
    const clean = (address: string) => landAddress(address, "Golf", "Punta del Este", "Maldonado");
    for (const filler of ["Sin dirección", "Calle Desconocida S/N", "1234", "Ref: 41826 - Golf", "Golf, Punta del Este.", "camino vecinal", "Ref: 12 -", "Punta del Este Departamento de Maldonado, Uruguay"]) expect(clean(filler)).toBe("");
    expect(clean("Ref: 41826 - Camino de los Ceibos")).toBe("Camino de los Ceibos");
    expect(clean("Ruta 10")).toBe("Ruta 10");
    expect(clean("Bvar. Artigas 1200")).toBe("Bvar. Artigas 1200");
  });
  const row = (over: Parameters<typeof reading>[0], prices?: Parameters<typeof stored>[1]) => landRow(stored(reading(over), prices), NOW, 40);
  it("sorts lots, small farms and fields by title and surface, not by the portal's section", () => {
    expect(landKind(false, "Chacra en venta", 5 * HECTARE)).toBe("chacra");
    expect(landKind(true, "Establecimiento ganadero", 845 * HECTARE)).toBe("campo");
    expect(landKind(true, "Chacra en Barrio Campo Chacras", 5 * HECTARE)).toBe("chacra");
  });
  it("leaves out what is stale, unread, gone or not land", () => {
    expect(row({ lastSeen: "2026-12-10T00:00:00.000Z" })).toBe("stale");
    expect(row({ source: "casasweb", id: "casasweb:CW1" })).toBe("unread");
    expect(row({ title: "VENDIDO terreno" })).toBe("unavailable");
    expect(row({ title: "Apartamento en venta a estrenar" })).toBe("not_land");
  });
  it("counts the seller's own cut, and never the exchange rate", () => {
    const cut = row({ amount: 54_000 }, [{ day: "2026-12-01", amount: 60_000, currency: "USD" }, { day: "2026-12-20", amount: 54_000, currency: "USD" }]);
    expect(cut).toMatchObject({ cut: { fromUsd: 60_000, day: "2026-12-20", pct: 10 }, usdM2: 90 });
    expect(row({ amount: 2_000_000, currency: "UYU" }, [{ day: "2026-12-01", amount: 2_400_000, currency: "UYU" }, { day: "2026-12-20", amount: 2_000_000, currency: "UYU" }])).toMatchObject({ cut: null });
  });
});
