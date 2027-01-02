import { describe, expect, it } from "vitest";
import { copiesRun, namesMissing, numbersIn, numbersMissing } from "../../classes/videopages/facts";

describe("los números de un resumen", () => {
  it("reconoce la misma cantidad en cifras, en palabras y mezclada", () => {
    for (const text of ["cuarenta mil pesos", "40 mil pesos", "$ 40.000", "40,000 pesos"]) expect(numbersIn(text).has(40_000), text).toBe(true);
    expect(numbersIn("dos mil quinientos treinta y cinco").has(2_535)).toBe(true);
    expect(numbersIn("un millón doscientos mil").has(1_200_000)).toBe(true);
    expect(numbersIn("1,2 millones").has(1_200_000)).toBe(true);
    expect(numbersIn("el veintidós por ciento").has(22)).toBe(true);
    expect(numbersIn("la unidad reajustable a 1.823,45").has(1_823.45)).toBe(true);
  });
  it("marca el que el video no dice", () => {
    expect(numbersMissing("El tope es de $ 45.000 al mes", "el tope son cuarenta mil pesos")).toEqual(["45.000"]);
    expect(numbersMissing("Sube 8,5 % y llega a 40 mil", "sube un 8,5 por ciento, a cuarenta mil")).toEqual([]);
    expect(numbersMissing("Son 3 millones", "son tres millones de dólares")).toEqual([]);
    expect(numbersMissing("En 2027 cambia", "desde el año que viene cambia")).toEqual(["2027"]);
  });
  it("entiende la mitad y el año dicho con dos cifras", () => {
    expect(numbersIn("mide un metro y medio").has(1.5)).toBe(true);
    expect(numbersIn("dos millones y medio").has(2_500_000)).toBe(true);
    expect(numbersMissing("En 1996 se firmó", "se firmó en el noventa y seis")).toEqual([]);
    expect(numbersMissing("En 2025 se firmó", "se firmó a los veinticinco años")).toEqual(["2025"]);
  });
  it("entiende el decimal dicho con su nombre", () => {
    expect(numbersIn("sube ocho coma cinco por ciento").has(8.5)).toBe(true);
    expect(numbersIn("el dólar a treinta y nueve coma veinticinco").has(39.25)).toBe(true);
    expect(numbersIn("un 3 punto 5").has(3.5)).toBe(true);
    expect(numbersIn("hasta acá, punto dos del temario").size).toBe(1);
  });
  it("no junta números que no van juntos", () => {
    expect(numbersIn("de 20 a 30 años").has(50)).toBe(false);
    expect(numbersIn("el 15 de enero de 2027").has(2_042)).toBe(false);
    expect(numbersIn("entre cinco y diez mil").has(10_000)).toBe(true);
  });
});

describe("los nombres y las frases", () => {
  it("marca un nombre que el video no nombra, no la palabra que abre la oración", () => {
    expect(namesMissing("Explica cómo cobra el BPS y qué dijo Oddone.", "el bps paga según oddone")).toEqual([]);
    expect(namesMissing("Según Gabriel Oddone, baja la tasa.", "según el ministro baja la tasa")).toEqual(["Gabriel", "Oddone"]);
  });
  it("no toma por nombre una moneda ni un gentilicio de lo que sí nombra", () => {
    expect(namesMissing("Cuesta US$ 10 en la costa Amalfitana.", "diez dólares en amalfi")).toEqual([]);
  });
  it("detecta doce palabras seguidas copiadas", () => {
    const said = "[0:10] la verdad que este año el salario real creció mucho menos de lo que todos esperábamos en enero";
    expect(copiesRun("Dice que este año el salario real creció mucho menos de lo que todos esperábamos", said)).toBe(true);
    expect(copiesRun("El salario real creció menos de lo esperado este año", said)).toBe(false);
  });
});
