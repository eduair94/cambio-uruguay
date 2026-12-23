import { describe, expect, it, vi } from "vitest";
import type { Http } from "../../classes/incubadoras/http";
import { anii, parseSearchRows } from "../../classes/incubadoras/sources/anii";

const url = (code: string) => `https://anii.org.uy/proyectos/${code}/x/`;
const rows = (codes: string[]) => codes.map(code => `<tr><td><a href="${url(code)}">x</a></td></tr>`).join("");

// El marcado de anii.org.uy leído el 23/12/2026, recortado y con datos inventados.
const sheet = (summary: string, name = "RIEGO SOLAR PARA HUERTAS.") => `
  <h3>${name}</h3>
  <div class="content_details">
    <div class="text"><span>CÓDIGO</span> VIN_1_2019_1_155</div>
    <div class="text"><span>AÑO CONVOCATORIA</span> 2019</div>
    <div class="text"><span>BENEFICIARIO</span> Ana Prueba:Juan Ejemplo : Riego solar</div>
    <div class="text"><span>SUBSIDIO</span> $ 93000</div>
    <div class="text"><span>FECHA DE INICIO</span> 00.00.0000</div>
    <div class="text"><span>DURACIÓN</span> Ninguna</div>
  </div>
  <div class="content_info"><div class="content_title">OTRO BLOQUE</div><p>No va.</p></div>
  <div class="content_info"><div class="content_title">RESUMEN PUBLICABLE</div>${summary}</div>`;

describe("el buscador de ANII", () => {
  it("se queda con los apoyos a emprendedores de acá", () => {
    const html = rows(["VIN_1_2019_1_155", "EI_X_2018_1_1", "ACE_1_2017_1_9", "VIN_1_2019_1_155"]);
    expect(parseSearchRows(html)).toEqual([url("VIN_1_2019_1_155"), url("EI_X_2018_1_1")]);
  });

  it("pide los desistidos y nunca los que ANII canceló", async () => {
    const postForm = vi.fn(async (_url: string, form: URLSearchParams) => ({
      html: rows(["VIN_1_2019_1_155"]),
      total: form.get("estado") === "Terminado" ? "997" : 56,
    }));
    const http = { get: async () => "", postForm } as unknown as Http;
    expect(await anii.readList(http)).toEqual({
      urls: [url("VIN_1_2019_1_155")],
      counts: { stopped: 56, finished: 997, active: 56 },
    });
    expect(postForm.mock.calls.map(([, form]) => form.get("estado"))).toEqual([
      "Desistido (x beneficiario)",
      "Terminado",
      "Seguimiento",
    ]);
  });

  it("vacío es un error y no una lista corta", async () => {
    const http = { get: async () => "", postForm: async () => ({ html: "", total: 0 }) } as unknown as Http;
    await expect(anii.readList(http)).rejects.toThrow("vino vacío");
  });
});

const SUMMARY = "Un equipo que riega huertas chicas con energía del sol, avisa cuándo falta agua y se maneja desde el celular, pensado para quien no puede estar todos los días";

describe("la ficha de ANII", () => {
  it("lee nombre, año, resumen y personas", () => {
    expect(anii.parseSheet(sheet(`<p>${SUMMARY}  de riego.</p><p>Con paneles.</p>`), url("VIN_1_2019_1_155"))).toEqual({
      source: "anii",
      slug: "vin-1-2019-1-155",
      name: "Riego solar para huertas",
      url: url("VIN_1_2019_1_155"),
      startYear: 2019,
      website: null,
      accounts: [],
      record: [
        { label: "Estado", value: "Desistido por quienes lo presentaron" },
        { label: "Convocatoria", value: "2019" },
        { label: "Apoyo aprobado", value: "$ 93.000" },
        { label: "Inicio", value: "Sin fecha de inicio registrada" },
        { label: "Código", value: "VIN_1_2019_1_155" },
      ],
      text: `${SUMMARY} de riego.\nCon paneles.`,
      people: ["Ana Prueba", "Juan Ejemplo"],
    });
  });

  it.each(["", "<p>No aplica</p>", "<p>Resumen no disponible</p>"])("con el resumen «%s» no hay idea que evaluar", summary => {
    expect(anii.parseSheet(sheet(summary), url("VIN_1_2019_1_155"))).toBeNull();
  });

  it("una página que no es una ficha es un error", () => {
    expect(() => anii.parseSheet("<h3>Mantenimiento</h3>", url("VIN_1"))).toThrow("no es una ficha");
  });
});
