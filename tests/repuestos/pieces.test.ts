import { describe, expect, it } from "vitest";
import { classifyPart, PART_PIECES, PART_SYSTEMS } from "../../classes/repuestos/pieces";

const piece = (title: string) => classifyPart(title).piece;
const system = (title: string) => classifyPart(title).system;

describe("classifyPart", () => {
  // Títulos leídos el 21/12/2026 en Autopartes Gil, Grupo Aler, Diego Radiadores y Mercado Libre.
  it.each([
    ["PUERTA DELANTERA IZQUIERDA", "puerta", "carroceria"],
    ["PARAGOLPES DELANTERO", "paragolpes", "carroceria"],
    ["Paragolpe 02-UP Delantero", "paragolpes", "carroceria"],
    ["GUARDABARRO DELANTERO DERECHO CITROËN", "guardabarros", "carroceria"],
    ["CARETA CITROËN JUMPY", "parrilla-frontal", "carroceria"],
    ["PORTON TRASERO", "porton", "carroceria"],
    ["TAPA BAUL", "porton", "carroceria"],
    ["FARO DELANTERO IZQUIERDO", "faro-delantero", "iluminacion"],
    ["Faro Niebla X50 Izquierdo", "faro-antiniebla", "iluminacion"],
    ["FAROL TRASERO DERECHO EXTERIOR", "farol-trasero", "iluminacion"],
    ["Farol Trasero Original Toyota Corolla 1993 Al 1997", "farol-trasero", "iluminacion"],
    ["SEÑALERO DERECHO", "senalero", "iluminacion"],
    ["ESPEJO RETROVISOR IZQUIERDO", "espejo", "vidrios"],
    ["ALZA CRISTAL DELANTERO DERECHO ELECTRICO", "levantavidrios", "vidrios"],
    ["ALTERNADOR", "alternador", "electricidad"],
    ["BURRO DE ARRANQUE", "motor-de-arranque", "electricidad"],
    ["CENTRALITA MOTOR UCE", "computadora", "electricidad"],
    ["CENTRALITA ABS", "modulo-abs", "frenos"],
    ["Modulo Abs Peugeot 307 Break / Sw (s1) 2002 9657352780", "modulo-abs", "frenos"],
    ["MOTOR LIMPIA DELANTERO", "motor-limpiaparabrisas", "electricidad"],
    ["ELECTROVENTILADOR", "electroventilador", "climatizacion"],
    ["Radiador Para Audi A3 1.4 Tfsi C/a 2011", "radiador", "climatizacion"],
    ["Radiador De Calefaccion Fiat Fiorino Evo Forte 1.4 Furgon", "radiador-calefaccion", "climatizacion"],
    ["CONDENSADOR / RADIADOR AIRE ACONDICIONADO", "condensador", "climatizacion"],
    ["COMPRESOR AIRE ACONDICIONADO", "compresor-aire", "climatizacion"],
    ["AMORTIGUADOR TRASERO DER/IZQ", "amortiguador", "suspension"],
    ["CREMALLERA DIRECCION HIDRAULICA", "cremallera", "suspension"],
    ["PARRILLA DE SUSPENSION INFERIOR DELANTERA IZQUIERDA", "parrilla-suspension", "suspension"],
    ["JUEGO DE LLANTAS", "llantas", "ruedas"],
    ["CAJA CAMBIOS", "caja-de-cambios", "transmision"],
    ["Disco Embrague 320 520-1.3 Manual", "embrague", "transmision"],
    ["SEMIEJE DELANTERO DERECHO", "semieje", "transmision"],
    ["Disco Freno X50 Trasero 264MM", "disco-de-freno", "frenos"],
    ["SERVOFRENO", "servofreno", "frenos"],
    ["TURBOCOMPRESOR", "turbo", "motor"],
    ["INYECTOR CITROËN C3", "inyector", "motor"],
    ["TABLERO DE INSTRUMENTOS", "tablero-instrumentos", "interior"],
    ["Airbag Delantero Conductor Citroen Berlingo  2008 9680 X", "airbag", "interior"],
    ["GUANTERA", "guantera", "interior"],
  ])("%s", (title, wantedPiece, wantedSystem) => {
    expect(piece(title)).toBe(wantedPiece);
    expect(system(title)).toBe(wantedSystem);
  });

  it("names the thing itself, not what it holds or belongs to", () => {
    // Un soporte de motor no es un motor, ni la cerradura de una puerta es una puerta.
    expect(piece("SOPORTE MOTOR IZQUIERDO")).toBeNull();
    expect(system("SOPORTE MOTOR IZQUIERDO")).toBe("motor");
    expect(piece("Interruptor Faro Cabina")).toBeNull();
    expect(piece("Soporte Caja De Cambios Chevrolet Corsa D 2006")).toBeNull();
    expect(system("Soporte Caja De Cambios Chevrolet Corsa D 2006")).toBe("transmision");
    expect(piece("CERRADURA PUERTA DELANTERA IZQUIERDA")).toBe("cerradura");
    expect(piece("TAPIZADO INTERIOR PUERTA TRASERO DERECHO")).toBe("tapizado");
    expect(piece("MANIJA EXTERIOR DELANTERA DERECHA")).toBe("manija");
    expect(piece("Espuma Paragolpe X60 Trasero Derecho")).toBeNull();
    expect(system("Espuma Paragolpe X60 Trasero Derecho")).toBe("carroceria");
    expect(piece("Tapa Centro De Llanta Nissan Frontier Cubo Rueda")).toBeNull();
    expect(piece("VOLANTE MOTOR")).toBe("volante-motor");
    expect(piece("VOLANTE DIRECCION CON AIRBAG")).toBe("volante");
    expect(piece("Tablero Puerta A Puerta")).toBe("tablero-completo");
  });

  it("reads the side and the position, and abstains when it is both", () => {
    expect(classifyPart("PUERTA DELANTERA IZQUIERDA")).toMatchObject({ side: "izquierdo", position: "delantero" });
    expect(classifyPart("Moldura Fender Guardab Delant Izq Peugeot")).toMatchObject({ side: "izquierdo", position: "delantero" });
    expect(classifyPart("AMORTIGUADOR TRASERO DER/IZQ")).toMatchObject({ side: null, position: "trasero" });
    expect(classifyPart("Radar Trasero Lh Nissan")).toMatchObject({ side: "izquierdo", position: "trasero" });
    expect(classifyPart("ALTERNADOR")).toMatchObject({ side: null, position: null });
  });

  it("leaves what it does not know in «otros»", () => {
    expect(classifyPart("Logo BAIC EX3 EU5")).toEqual({ piece: null, system: "otros", side: null, position: null });
  });

  it("a word inside another word is not a piece", () => {
    expect(piece("Autopuerta")).toBeNull();
    expect(piece("Repuestos Motor Nissan Zd 30")).toBeNull();
  });

  it("every piece belongs to a declared system and slugs are unique", () => {
    const systems = new Set(PART_SYSTEMS.map(item => item.slug));
    expect(PART_PIECES.every(item => systems.has(item.system))).toBe(true);
    expect(new Set(PART_PIECES.map(item => item.slug)).size).toBe(PART_PIECES.length);
  });
});
