import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  looksLikeChallenge,
  normalizePhone,
  parseNumberPage,
} from "../../classes/listaspam/parse";

const fixture = (name: string) =>
  readFileSync(path.join(__dirname, "fixtures", name), "utf8");

describe("normalizePhone", () => {
  it("deja sólo dígitos", () => {
    expect(normalizePhone("+598 99 660 996")).toBe("59899660996");
    expect(normalizePhone("900-525.167")).toBe("900525167");
  });
});

describe("looksLikeChallenge", () => {
  it("reconoce el desafío de la propia site y los de Cloudflare", () => {
    expect(looksLikeChallenge(fixture("desafio.html"))).toBe(true);
    expect(
      looksLikeChallenge("<html><title>Just a moment...</title></html>"),
    ).toBe(true);
    expect(looksLikeChallenge("<html><title>Un momento…</title></html>")).toBe(
      true,
    );
  });

  it("una ficha real no es un desafío", () => {
    expect(looksLikeChallenge(fixture("con-denuncias.html"))).toBe(false);
    expect(looksLikeChallenge(fixture("sin-denuncias.html"))).toBe(false);
  });

  it("una hoja larga se detecta por el título aunque la palabra caiga lejos", () => {
    const html = `<html><head><title>Un momento…</title></head><body>${"x".repeat(400_000)}</body></html>`;
    expect(looksLikeChallenge(html)).toBe(true);
  });

  it("una hoja con el esqueleto de datos nunca es desafío, aunque diga las palabras", () => {
    const html =
      '<html><body><h1 itemprop="headline">x</h1><div class="n_reports">Just a moment... ' +
      "x".repeat(6_000) +
      "</div></body></html>";
    expect(looksLikeChallenge(html)).toBe(false);
  });
});

describe("parseNumberPage", () => {
  it("lee una ficha denunciada entera", () => {
    const report = parseNumberPage(fixture("con-denuncias.html"), "620395918");
    expect(report).not.toBeNull();
    expect(report).toMatchObject({
      phone: "620395918",
      carrier: "Movistar",
      kind: "Teléfono móvil",
      country: "España",
      prefix: "620",
      rating: 1,
      ratingLabel: "Peligroso",
      verdict: "dangerous",
      reports: 35,
      commentCount: 35,
    });
    expect(report!.searches).toBeGreaterThan(0);
    expect(report!.formatted).toContain("620");
    expect(report!.keywords[0]).toEqual({ word: "BBVA", count: 26 });
    expect(report!.reportedTypes).toEqual(
      expect.arrayContaining([
        { type: "Presunta estafa", count: 9 },
        { type: "Suplantación de identidad", count: 8 },
      ]),
    );
    const comment = report!.comments[0];
    expect(comment.text).toMatch(/Estafa/);
    expect(comment.callType).toBe("Presunta estafa");
    expect(comment.owner).toBe("Presuntos ESTAFADORES");
    expect(comment.rating).toBe(1);
    expect(comment.date).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(report!.comments.length).toBeGreaterThan(1);
  });

  it("un número sin denuncias queda sin veredicto", () => {
    const report = parseNumberPage(fixture("sin-denuncias.html"), "900525167");
    expect(report).toMatchObject({
      phone: "900525167",
      reports: 0,
      rating: null,
      verdict: "suspicious",
      notice: expect.stringContaining("Número sospechoso"),
      comments: [],
      prefix: "900",
    });
    expect(report!.searches).toBe(315);
    expect(report!.url).toBe(
      "https://www.listaspam.com/busca.php?Telefono=900525167",
    );
  });

  it("el desafío no parsea como ficha", () => {
    expect(parseNumberPage(fixture("desafio.html"), "911820994")).toBeNull();
  });
});
