import { describe, expect, it } from "vitest";
import type { ProjectSheet, Sourced } from "../../classes/incubadoras/types";
import { claimProblem, isAboutProject, plainWords, projectNames, verifyClaim } from "../../classes/incubadoras/verify";

const sheet: ProjectSheet = {
  source: "cie-ort",
  slug: "huerta-facil",
  name: "Huerta Fácil",
  url: "https://fuente.example/huerta-facil",
  startYear: 2019,
  website: null,
  accounts: [],
  record: [],
  text: "La empresa: Kits para plantar en casa.",
  people: ["Ana Prueba"],
};
const claim = (over: Partial<Sourced> = {}): Sourced => ({
  text: "Llegó a 40 supermercados.",
  when: "2021",
  quote: "Huerta Fácil ya está en 40 supermercados del país",
  url: "https://diario.example/nota",
  ...over,
});
const PAGE = "Montevideo, 2021. «Huerta Fácil ya está en 40 supermercados del país», contó el equipo.";
const verify = (over: Partial<Sourced> = {}, pages: { live?: string; archived?: string } = { live: PAGE }) =>
  verifyClaim(claim(over), {
    sheet,
    names: projectNames(sheet.name, null, sheet.text),
    day: "2026-12-23",
    readPage: async (_url, copy) => pages[copy] ?? null,
  });

describe("un dato se publica sólo si su página lo dice", () => {
  it("la cita textual, con el nombre del proyecto y el país", async () => {
    expect(await verify()).toBeNull();
  });

  it("vale la copia de Internet Archive cuando la página de hoy no abre o cambió", async () => {
    expect(await verify({}, { archived: PAGE })).toBeNull();
    expect(await verify({}, { live: "Suscribite para leer", archived: PAGE })).toBeNull();
  });

  it.each([
    [{ quote: "Huerta Fácil ya está en 90 supermercados del país", text: "Llegó a 90 supermercados." }, "la cita no está"],
    [{ when: "2015" }, "el año no está"],
  ])("rechaza %o", async (over, problem) => {
    expect(await verify(over)).toContain(problem);
  });

  it("una cita con puntos suspensivos vale si sus tramos están y en ese orden", async () => {
    expect(await verify({ quote: "Huerta Fácil ya está en 40 supermercados… contó el equipo" })).toBeNull();
    expect(await verify({ quote: "contó el equipo de 40 [...] Huerta Fácil ya está en 40 supermercados" })).toContain("la cita no está");
  });

  it("una página sin fecha se cita con el año de hoy", async () => {
    expect(await verify({ when: "2026-12" })).toBeNull();
  });

  it("sin página no hay dato", async () => {
    expect(await verify({}, {})).toBe("la página no se pudo leer");
  });

  it("otro proyecto con el mismo nombre no cuenta", async () => {
    const foreign = PAGE.replace("Montevideo", "Bogotá");
    expect(await verify({}, { live: foreign })).toBe("la página habla de otra cosa");
    expect(await verify({}, { live: foreign.replace("el equipo", "Ana Prueba") })).toBeNull();
  });
});

describe("lo que se rechaza sin abrir la página", () => {
  it.each([
    [{ quote: "muy corta" }, "cita muy corta"],
    [{ when: "hace poco" }, "fecha inválida"],
    [{ when: null as unknown as string }, "fecha inválida"],
    [{ text: "Llegó a 41 supermercados." }, "cifras que no están en la cita: 41"],
    [{ url: "http://127.0.0.1/admin" }, "sin una dirección pública"],
    [{ url: "javascript:alert(1)" }, "sin una dirección pública"],
    [{ url: "https://uy.linkedin.com/in/ana-prueba" }, "perfil de una persona"],
    [{ text: "El proyecto fracasó." }, "habla de fracaso"],
    [{ text: "Ana Prueba lo llevó a 40 supermercados." }, "nombra a una persona"],
    [{ quote: "Según Prueba, ya está en 40 supermercados del país" }, "nombra a una persona"],
  ])("%o", (over, problem) => {
    expect(claimProblem(claim(over), sheet)).toContain(problem);
  });

  it("un número puede venir de la dirección de la página", () => {
    const over = { url: "https://fondo.example/rondas/11/huerta", text: "Se presentó a la ronda 11." };
    expect(claimProblem(claim(over), sheet)).toBeNull();
  });

  it("los miles con punto o con coma son la misma cifra", () => {
    const quote = "vendió 12,500 kits de Huerta Fácil en un año";
    expect(claimProblem(claim({ quote, text: "Vendió 12.500 kits." }), sheet)).toBeNull();
  });
});

describe("cómo se comparan los textos", () => {
  it("sin acentos, comillas ni signos", () => {
    expect(plainWords("«Huerta Fácil», ¡ya!")).toBe("huerta facil ya");
  });

  it("el nombre corto también lo identifica, y la marca sólo si está en la ficha", () => {
    expect(projectNames("Pander: Mi alarma", "Panda", "La alarma Pander")).toEqual(["pander mi alarma", "pander"]);
    expect(projectNames("Un servicio de imágenes", "Render Sur", "La empresa Render Sur dibuja")).toContain("render sur");
  });

  it("una página uruguaya no necesita nombrar el país, pero sí el proyecto", () => {
    expect(isAboutProject("sale huerta facil", "https://diario.com.uy/x", sheet, ["huerta facil"])).toBe(true);
    expect(isAboutProject("sale huerta", "https://diario.com.uy/x", sheet, ["huerta facil"])).toBe(false);
  });

  it("el sitio y las cuentas que declara la ficha son suyos aunque no se nombren", () => {
    const declared = { ...sheet, website: "www.huertafacil.example", accounts: ["https://instagram.com/huertafacil/"] };
    const isOwn = (url: string) => isAboutProject("plantas en casa", url, declared, ["huerta facil"]);
    expect(isOwn("https://huertafacil.example/precios")).toBe(true);
    expect(isOwn("https://www.instagram.com/huertafacil")).toBe(true);
    expect(isOwn("https://www.instagram.com/otra")).toBe(false);
  });
});
