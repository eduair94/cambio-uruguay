import { describe, expect, it } from "vitest";
import { PageSlugs } from "../../classes/incubadoras/pageSlug";

describe("la dirección de cada proyecto", () => {
  it("sale del nombre, sin acentos ni signos", () => {
    expect(new PageSlugs().for("anii:x", 'Óleo calcáreo "MIMAME"')).toBe("oleo-calcareo-mimame");
  });

  it("corta un nombre largo entre palabras", () => {
    const slug = new PageSlugs().for("anii:x", "Comercialización de representaciones arquitectónicas mediante renderings");
    expect(slug).toBe("comercializacion-de-representaciones-arquitectonicas");
  });

  it("dos con el mismo nombre no se pisan", () => {
    const slugs = new PageSlugs();
    expect([slugs.for("anii:1", "Meteo"), slugs.for("cie-ort:2", "Meteo"), slugs.for("anii:1", "Meteo")]).toEqual([
      "meteo",
      "meteo-2",
      "meteo",
    ]);
  });

  it("una vez dada no cambia aunque la fuente corrija el nombre", () => {
    const slugs = new PageSlugs([{ key: "anii:1", pageSlug: "meteo" }, { key: "anii:2" }]);
    expect(slugs.for("anii:1", "Meteo Uruguay")).toBe("meteo");
    expect(slugs.for("anii:2", "Meteo")).toBe("meteo-2");
  });
});
