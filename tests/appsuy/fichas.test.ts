import { describe, expect, it } from "vitest";
import { readSeedFichas, seedDir } from "../../classes/apps-uy/seed";

// Una ficha que no valida haría fallar la carga del deploy entera: se ataja acá, antes del merge.
describe("fichas versionadas de apps hechas en Uruguay", () => {
  it("la carpeta existe", () => {
    expect(seedDir()).not.toBeNull();
  });

  it("cada archivo es una ficha válida que se llama como su slug", () => {
    const problems = readSeedFichas()
      .filter(f => f.errors.length)
      .map(f => `${f.file}: ${f.errors.join("; ")}`);
    expect(problems).toEqual([]);
  });
});
