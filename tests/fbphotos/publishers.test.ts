// Static tripwire: every directory that publishes Facebook rows applies the one availability
// verdict (classes/fbphotos/unavailable.ts), and every reader that already sees an item's state
// records it. A seventh publisher, or a refactor that drops the filter from one of these six, fails
// here instead of showing a sold advert for weeks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string): string => readFileSync(join(__dirname, "..", "..", file), "utf8");

const PUBLISHERS = ["sync_equipar.ts", "sync_movilidad.ts", "sync_cortacesped.ts", "sync_autos.ts", "sync_motos.ts", "sync_computadoras.ts"];
const READERS = ["classes/autos/facebookRun.ts", "sync_motos.ts", "sync_computadoras.ts"];

describe("los seis directorios con filas de Facebook", () => {
  for (const file of PUBLISHERS) {
    it(`${file} carga el veredicto una vez y saca los no disponibles`, () => {
      const source = read(file);
      expect(source).toMatch(/from "\.\/classes\/fbphotos\/unavailable"/);
      expect(source.match(/loadFacebookUnavailable\(\)/g) ?? []).toHaveLength(1);
      expect(source).toContain("dropUnavailableFacebook(");
      expect(source).toContain("facebook no disponibles fuera");
    });
  }

  it("equipar, movilidad y cortacésped filtran antes de armar el catálogo", () => {
    for (const file of ["sync_equipar.ts", "sync_movilidad.ts", "sync_cortacesped.ts"]) {
      const source = read(file);
      expect(source.indexOf("dropUnavailableFacebook(")).toBeGreaterThan(0);
      expect(source.indexOf("dropUnavailableFacebook(")).toBeLessThan(source.indexOf("buildEquiparCatalog({"));
    }
  });

  it("autos y motos filtran antes de deduplicar, así el veredicto vale para todo lo que sigue", () => {
    const autos = read("sync_autos.ts");
    expect(autos.indexOf("dropUnavailableFacebook(")).toBeLessThan(autos.indexOf("dedupeAcrossSources(enrichedAll)"));
    const motos = read("sync_motos.ts");
    expect(motos.indexOf("dropUnavailableFacebook(")).toBeLessThan(motos.indexOf("dedupeMotos("));
  });
});

describe("los lectores que ya ven el estado lo anotan", () => {
  for (const file of READERS) {
    it(`${file} llama a recordFacebookAvailability`, () => {
      expect(read(file)).toContain("recordFacebookAvailability(");
    });
  }

  it("las fichas se anotan con el mapeo completo de la página", () => {
    expect(read("classes/autos/facebookRun.ts")).toContain("facebookItemState(");
    expect(read("sync_computadoras.ts")).toContain("facebookItemState(");
  });

  it("las tarjetas sólo prueban lo que dicen explícitamente", () => {
    expect(read("classes/autos/facebookRun.ts")).toContain("availabilityFromCard(");
    expect(read("sync_motos.ts")).toContain("availabilityFromCard(");
  });
});
