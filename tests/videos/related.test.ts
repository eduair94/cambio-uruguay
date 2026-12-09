import { describe, expect, it } from "vitest";
import { pathCoverage, relatedPageFor, lazyRelate, type Retriever } from "../../classes/videos/related";

const retriever = (paths: string[]): Retriever => ({ rankWithVector: () => paths.map(path => ({ path, title: path })) });

describe("pathCoverage", () => {
  // The real titles and the retriever's real first hits, @somosuruguay_ 2026-12-09.
  it("accepts a page whose address the title names", () => {
    expect(pathCoverage("Cambiaron las tarifas de los peajes en Uruguay.", "/peajes-uruguay")).toBe(1);
    expect(pathCoverage("Atención a las familias que cobran asignación familiar.", "/asignacion-familiar-uruguay")).toBe(1);
  });
  it("rejects a page that only shares a word with the title", () => {
    expect(pathCoverage("Hard Rock Café dio a quiebra en Montevideo.", "/descuentos-con-tarjeta-uruguay/marca/cafe-martinez")).toBeLessThan(0.5);
    expect(pathCoverage("Programa que entregará carne vacuna gratis", "/precio/carne-picada-vacuna-hasta-20-de-grasa")).toBeLessThan(0.5);
  });
});

describe("relatedPageFor", () => {
  it("skips pages that answer nothing and returns the closest linkable one", () => {
    const page = relatedPageFor(retriever(["/videos-de-economia-uruguay", "/peajes-uruguay"]), "Cambiaron los peajes");
    expect(page?.path).toBe("/peajes-uruguay");
  });
  it("returns null when nothing is close enough", () => {
    expect(relatedPageFor(retriever(["/inversiones-uruguay"]), "La violencia en el deporte")).toBeNull();
  });
});

describe("lazyRelate", () => {
  it("loads the index once, and relates nothing (undefined) when it cannot load", async () => {
    let loads = 0;
    const relate = lazyRelate(async () => { loads++; return retriever(["/peajes-uruguay"]); });
    await relate("peajes nuevos");
    await relate("más peajes");
    expect(loads).toBe(1);
    const broken = lazyRelate(async () => { throw new Error("sin base"); });
    expect(await broken("peajes")).toBeUndefined();
  });
});
