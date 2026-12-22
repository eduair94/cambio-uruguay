import { describe, expect, it } from "vitest";
import type { GooglePlace } from "../../classes/armadores/sources/google";
import { mergeDesarmaderos, readIsThin } from "../../classes/desarmaderos/build";
import { DESARMADERO_SEARCHES, addressParts, departmentOf, desarmaderoEntry, desarmaderoKind } from "../../classes/desarmaderos/google";
import type { DesarmaderoEntry } from "../../classes/desarmaderos/types";

const place = (over: Partial<GooglePlace> = {}): GooglePlace => ({
  placeId: "ChIJabc", name: "Desarmadero Warnes", address: "Av. Sayago 1435, 12900 Montevideo, Departamento de Montevideo",
  lat: -34.83, lng: -56.22, rating: 4.5, count: 305, status: "OPERATIONAL", ...over,
});
const entry = (placeId: string, lastSeen: string): DesarmaderoEntry => ({
  placeId, name: placeId, kind: "desarmadero", department: "Salto", locality: "Salto", barrio: null, address: null, rating: null,
  firstSeen: "2026-10-01", lastSeen,
});

describe("qué nombre entra (fichas reales del 22/12/2026)", () => {
  it.each([
    ["Desarmadero Warnes", "desarmadero"],
    ["Desrmadero de autos el Ruvio", "desarmadero"],
    ["Repuestos de autos usados Minas", "autopartes"],
    ["RepuestoShop - Venta de Repuestos Nuevos y Usados.", "autopartes"],
    ["Autopartes Gil", "autopartes"],
    ["Auto Partes Europa", "autopartes"],
    ["MaxiAutopartes Uy", "autopartes"],
    ["Desarmadero y autopartes Soria", "desarmadero"],
    // No son de autos, o son casas de repuestos nuevos.
    ["Desarmadero rock bar", null],
    ["Desarmadero y taller de motos L&L", null],
    ["Desarmadero de tractores", null],
    ["Desarmadero Agoropartes Ombues", null],
    ["Moto Partes", null],
    ["TN Repuestos", null],
    ["Shopping de Usados Salto", null],
  ])("%s → %s", (name, kind) => expect(desarmaderoKind(name)).toBe(kind));
});

describe("dónde queda, según la dirección", () => {
  it("sólo Uruguay, aunque la búsqueda haya sido en la frontera", () => {
    expect(departmentOf("Av. Pte Illia 1020, E3202IIQ Concordia, Entre Ríos, Argentina")).toBeNull();
    expect(departmentOf("Av. Uruguai (Avenida Brasil), 3200, Chuí - RS, 96255-000, Brasil")).toBeNull();
    expect(departmentOf("San Gonzalo &, 27100 Chuy, Departamento de Rocha")).toBe("Rocha");
    expect(departmentOf("R69V+R8W, Ruta 30, 55000 40093Tranqueras, Rivera Department")).toBe("Rivera");
    expect(departmentOf("Montevideo")).toBeNull();
  });

  it("calle y localidad sin códigos", () => {
    expect(addressParts("Ruta 8 791, 15500 Barros Blancos, Departamento de Canelones")).toEqual({ street: "Ruta 8 791", locality: "Barros Blancos" });
    expect(addressParts("Unnamed Road, Departamento de, 8MQV+C6X, 90100 Canelones, Departamento de Canelones")).toEqual({ street: null, locality: "Canelones" });
    expect(addressParts("5V5G+68Q, Av Luis Braille, 13000 Montevideo, Departamento de Montevideo")).toEqual({ street: "Av Luis Braille", locality: "Montevideo" });
    expect(addressParts("R69V+R8W, Ruta 30, 55000 40093Tranqueras, Rivera Department").locality).toBe("Tranqueras");
    expect(addressParts("Ruta 8 kilómetro, 26.800 Pando, Departamento de Canelones").locality).toBe("Pando");
    expect(addressParts("Antonio Maciel y, 20000 Maldonado, Departamento de Maldonado").street).toBe("Antonio Maciel");
    expect(addressParts("km 4,5, Ruta 14, 75000 Mercedes, Departamento de Soriano").street).toBe("km 4,5, Ruta 14");
    expect(addressParts("64 64, 15500 Barros Blancos, Departamento de Canelones").street).toBeNull();
  });
});

describe("la fila", () => {
  it("lleva el barrio sólo en Montevideo y con calle", () => {
    const locate = () => "Sayago";
    expect(desarmaderoEntry(place(), locate, "2026-12-22")).toMatchObject({ barrio: "Sayago", address: "Av. Sayago 1435", rating: { value: 4.5, count: 305 } });
    expect(desarmaderoEntry(place({ address: "13000 Montevideo, Departamento de Montevideo" }), locate, "2026-12-22")?.barrio).toBeNull();
    expect(desarmaderoEntry(place({ address: "José Enrique Rodó 302, 40067 Rivera, Departamento de Rivera" }), locate, "2026-12-22")?.barrio).toBeNull();
  });
  it("un cerrado no entra, y sin reseñas no hay puntuación", () => {
    expect(desarmaderoEntry(place({ status: "CLOSED_PERMANENTLY" }), () => null, "2026-12-22")).toBeNull();
    expect(desarmaderoEntry(place({ rating: null, count: 0 }), () => null, "2026-12-22")?.rating).toBeNull();
  });
});

describe("la unión con lo guardado", () => {
  it("una ausencia no cierra a nadie hasta los 45 días, y se conserva la primera vez que se vio", () => {
    const merged = mergeDesarmaderos([entry("a", "2026-12-01"), entry("b", "2026-11-15"), entry("c", "2026-10-15")], [{ ...entry("a", "2026-12-22"), firstSeen: "2026-12-22" }], "2026-12-22");
    expect(merged.map(row => row.placeId)).toEqual(["a", "b"]);
    expect(merged[0]).toMatchObject({ firstSeen: "2026-10-01", lastSeen: "2026-12-22" });
  });
  it("una lectura flaca no pisa lo publicado", () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => entry(`p${i}`, "2026-12-01"));
    expect(readIsThin(many(29), [])).toBeTruthy();
    expect(readIsThin(many(30), [])).toBeNull();
    expect(readIsThin(many(40), many(70))).toBeTruthy();
    expect(readIsThin(many(50), many(70))).toBeNull();
  });
});

it("las consultas entran en un minuto de cuota", () => {
  expect(DESARMADERO_SEARCHES.length).toBeLessThanOrEqual(100);
});
