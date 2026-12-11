import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  displayName,
  hiddenFormFields,
  normalizeWebsite,
  pagerTarget,
  parseBranchDetail,
  parseInstitutionPage,
  parseRegistryList,
} from "../../classes/bcuregistry/parse";

const fixture = (name: string) => readFileSync(path.join(__dirname, "../fixtures/bcuregistry", name), "utf8");

describe("lista del registro del BCU", () => {
  const html = fixture("casas_cambio_p1.html");

  it("lee las 30 instituciones de la primera página con su número", () => {
    const rows = parseRegistryList(html);
    expect(rows).toHaveLength(30);
    expect(rows[0]).toEqual({ nroinst: "2589", razonSocial: "ALTERCAMBIO S.A." });
    expect(rows.map((r) => r.nroinst)).toContain("2456");
  });

  it("encuentra el postback de la página 2 y no el de una página que no existe", () => {
    expect(pagerTarget(html, 2)).toMatch(/grdInstituciones$/);
    expect(pagerTarget(html, 3)).toBeNull();
  });

  it("junta los campos ocultos que el postback reenvía", () => {
    const fields = hiddenFormFields(html);
    expect(Object.keys(fields)).toEqual(expect.arrayContaining(["__VIEWSTATE", "__EVENTVALIDATION"]));
  });
});

describe("ficha de una institución", () => {
  it("lee los datos por sufijo de id y los números de sucursal", () => {
    const page = parseInstitutionPage(fixture("institucion_2467.html"));
    expect(page.razonSocial).toBe("BLEIS S.A.");
    expect(page.estado).toBe("Activa");
    expect(page.website).toBe("https://www.cambiomatriz.com.uy");
    expect(page.address).toContain("Sarandi 556");
    expect(page.branchNumbers).toEqual(["1", "2", "3"]);
  });

  it("nombre para mostrar: fantasía, si no razón social", () => {
    expect(displayName({ nombreFantasia: "CAMBIO GALIMIR", razonSocial: "GALIMIR S.A." })).toBe("CAMBIO GALIMIR");
    expect(displayName({ nombreFantasia: " ", razonSocial: "GALIMIR S.A." })).toBe("GALIMIR S.A.");
  });
});

describe("detalle de sucursal", () => {
  it("normaliza el JSON del handler (medido 2026-12-11)", () => {
    const json = {
      operation: "getsucursalbynroinstitucionandnrosucursal",
      sucursal: {
        NroInsitucion: 2360,
        NroSucursal: 1,
        Nombre: "Casa Central",
        Localidad: "TRINIDAD",
        Horarios: "No se atenderá público hasta el Sábado 13/03/2021",
        Direccion: "Alfredo J. Puig 683, entre Pte Berro y Santisima Trinidad",
        Telefono: "43641073",
        CorreoElectronico: "x@example.com",
        FechaApertura: null,
        FechaCierre: "/Date(1615600800000)/",
        Observaciones: "Cerrado por Covid-19",
        Departamento: "FLORES",
      },
    };
    const b = parseBranchDetail(json, "1");
    expect(b).toMatchObject({ n: "1", name: "Casa Central", locality: "TRINIDAD", department: "FLORES", notes: "Cerrado por Covid-19", openedAt: null });
    expect(b?.closedAt).toBe("2021-03-13T02:00:00.000Z");
  });

  it("devuelve null si el handler no conoce la sucursal", () => {
    expect(parseBranchDetail({ operation: "x" }, "9")).toBeNull();
    expect(parseBranchDetail(null, "9")).toBeNull();
  });
});

describe("web", () => {
  it("completa el esquema y descarta lo que no es una web", () => {
    expect(normalizeWebsite("www.bancorepublica.com.uy")).toBe("https://www.bancorepublica.com.uy/");
    expect(normalizeWebsite("https://cambiogalimir.com")).toBe("https://cambiogalimir.com/");
    expect(normalizeWebsite("-")).toBe("");
    expect(normalizeWebsite("")).toBe("");
  });
});
