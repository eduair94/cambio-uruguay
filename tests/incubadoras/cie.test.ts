import { describe, expect, it } from "vitest";
import type { Http } from "../../classes/incubadoras/http";
import { cie, listPageUrl, parseListPage } from "../../classes/incubadoras/sources/cie";

const SHEETS = "https://cie.ort.edu.uy/emprendimientos/";

// El marcado de cie.ort.edu.uy leído el 23/12/2026, recortado y con datos inventados.
const listPage = (slugs: string[], hasNext: boolean): string => `
  <div class="projectsWrapper"><ul class="projects">
    ${slugs.map(slug => `<li><a href = "${SHEETS}${slug}"><img alt="x"></a></li>`).join("")}
    <li><a href="https://otro-sitio.com/emprendimientos/ajeno">x</a></li>
    <li><a href="${SHEETS}roto' onclick='x">x</a></li>
  </ul>${hasNext ? '<a id="next-page">Siguiente</a>' : ""}</div>`;

const SHEET = `
  <div id="content-title"><h1> Huerta\n Fácil </h1></div>
  <span class="fichaData-inicio">Inicio: marzo 2019</span>
  <span class="fichaData-web"><a href="https://huertafacil.example">web</a></span>
  <ul class="socialNetworks fichaNetworks"><li><a href="https://instagram.com/huertafacil"></a></li><li><a href="https://linkedin.com/in/ana-prueba"></a></li></ul>
  <div class="fichaData-personas"><strong>Ana Prueba, Juan Ejemplo</strong></div>
  <div class="fichaDetalle">
    <div class="fichaItem"><h2>La empresa</h2><div class="fichaItemCont">Kits  para plantar en casa.</div></div>
    <div class="fichaItem"><h2>Cómo surge</h2><div class="fichaItemCont">En una materia.</div></div>
  </div>`;

/** Contesta las páginas dadas; cualquier otra dirección es un 503. */
function serving(pages: Record<string, string>): Http {
  return {
    get: async url => {
      if (pages[url] === undefined) throw new Error("HTTP 503");
      return pages[url];
    },
    postForm: async () => {
      throw new Error("el CIE no usa formularios");
    },
  };
}

describe("la lista del CIE", () => {
  it("saca las fichas propias y nada más", () => {
    expect(parseListPage(listPage(["huerta-facil", "otra-1234", "huerta-facil"], true))).toEqual({
      urls: [`${SHEETS}huerta-facil`, `${SHEETS}otra-1234`],
      hasNext: true,
    });
  });

  it("recorre las páginas hasta la última y cuenta cada estado", async () => {
    const http = serving({
      [listPageUrl("suspended", 0)]: listPage(["a", "b"], true),
      [listPageUrl("suspended", 1)]: listPage(["c"], false),
      [listPageUrl("graduated", 0)]: listPage(["d"], false),
    });
    expect(await cie.readList(http)).toEqual({
      urls: [`${SHEETS}a`, `${SHEETS}b`, `${SHEETS}c`],
      counts: { stopped: 3, finished: 1, active: null },
    });
  });

  it("una página vacía es un error y no una lista corta", async () => {
    const http = serving({ [listPageUrl("suspended", 0)]: "<div></div>" });
    await expect(cie.readList(http)).rejects.toThrow("vino vacía");
  });
});

describe("la ficha del CIE", () => {
  it("lee nombre, año, sitio, texto y personas", () => {
    expect(cie.parseSheet(SHEET, `${SHEETS}huerta-facil`)).toEqual({
      source: "cie-ort",
      slug: "huerta-facil",
      name: "Huerta Fácil",
      url: `${SHEETS}huerta-facil`,
      startYear: 2019,
      website: "https://huertafacil.example",
      accounts: ["https://instagram.com/huertafacil"],
      record: [
        { label: "Estado", value: "Suspendido" },
        { label: "Inicio, según el CIE", value: "2019" },
      ],
      text: "La empresa: Kits para plantar en casa.\nCómo surge: En una materia.",
      people: ["Ana Prueba", "Juan Ejemplo"],
    });
  });

  it("sin nombre o sin texto no hay ficha", () => {
    expect(() => cie.parseSheet("<h1>Mantenimiento</h1>", `${SHEETS}x`)).toThrow("no tiene nombre o texto");
  });
});
