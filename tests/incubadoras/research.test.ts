import { afterEach, describe, expect, it, vi } from "vitest";
import { researchHash, researchProject, type ResearchDeps } from "../../classes/incubadoras/research";
import type { ProjectSheet } from "../../classes/incubadoras/types";

const sheet: ProjectSheet = {
  source: "cie-ort",
  slug: "huerta-facil",
  name: "Huerta Fácil",
  url: "https://fuente.example/huerta-facil",
  startYear: 2019,
  website: "https://huertafacil.example",
  accounts: [],
  record: [],
  text: "La empresa: Kits para plantar en casa.",
  people: ["Ana Prueba"],
};
const URL_NOTE = "https://diario.com.uy/nota";
const PAGE = `2021. Huerta Fácil ganó el concurso de la intendencia.
  En 2020, Huerta Fácil lanzó su primer kit de plantas.
  Huerta Fácil cerró en 2022 porque no consiguió proveedores de semillas.`;
const claim = (when: string, quote: string) => ({ text: "Un hecho.", when, quote, url: URL_NOTE });
const ARCHIVE = { first: "2019-05", last: "2022-01", url: "https://web.archive.org/web/2022/http://huertafacil.example/" };

const research = (value: object, over: Partial<ResearchDeps> = {}) =>
  researchProject(sheet, {
    day: "2026-12-23",
    readPage: async () => PAGE,
    archiveOf: async () => ARCHIVE,
    ask: async () => ({ value: { story: "Vendía kits de plantas.", ...value }, model: "claude-opus-5-6" }),
    ...over,
  });

afterEach(() => void vi.restoreAllMocks());

describe("la investigación de un proyecto", () => {
  it("ordena los hechos y guarda el motivo sólo con su cita", async () => {
    const reason = claim("2022", "Huerta Fácil cerró en 2022 porque no consiguió proveedores de semillas");
    const won = claim("2021", "Huerta Fácil ganó el concurso de la intendencia");
    const launched = claim("2020", "Huerta Fácil lanzó su primer kit de plantas");
    expect(await research({ reason, today: null, facts: [won, launched] })).toEqual({
      story: "Vendía kits de plantas.",
      reason,
      today: null,
      facts: [launched, won],
      archive: ARCHIVE,
      hash: researchHash(sheet),
      model: "claude-opus-5-6",
      researchedAt: "2026-12-23",
    });
  });

  it("tira lo que la página no dice y conserva el resto", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const dossier = await research({
      reason: claim("2022", "Huerta Fácil cerró por falta de plata y de clientes"),
      today: { ...claim("2021", "Huerta Fácil ganó el concurso de la intendencia"), status: "quién sabe" },
      facts: [claim("2020", "Huerta Fácil lanzó su primer kit de plantas"), claim("2020", "Huerta Fácil exportó a Brasil en 2020")],
    });
    expect(dossier).toMatchObject({ reason: null, today: null });
    expect(dossier!.facts).toHaveLength(1);
  });

  it.each([{ story: "" }, { story: "La creó Ana Prueba." }, { story: "El proyecto fracasó." }, { story: "x".repeat(900) }])(
    "con un relato que no se puede publicar no hay investigación: %o",
    async value => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      expect(await research(value)).toBeNull();
    }
  );

  it("sin respuesta de la IA queda pendiente", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await research({}, { ask: async () => null })).toBeNull();
  });

  it("sin sitio propio no consulta el archivo", async () => {
    const archiveOf = vi.fn(async () => ARCHIVE);
    const dossier = await researchProject(
      { ...sheet, website: null },
      { day: "2026-12-23", readPage: async () => PAGE, archiveOf, ask: async () => ({ value: { story: "Vendía kits." }, model: "m" }) }
    );
    expect(dossier!.archive).toBeNull();
    expect(archiveOf).not.toHaveBeenCalled();
  });
});
