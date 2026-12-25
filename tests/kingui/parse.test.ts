import { describe, expect, it, vi } from "vitest";
import { parseKinguiCatalog } from "../../classes/kingui/parse";

const workerBrand = {
  n: "Acesur",
  c: "Salud",
  s: "Ópticas",
  a: "Avda. Italia 2390",
  o: [
    {
      p: 30,
      e: null,
      x: "30% en lentes recetados y de sol con tarjetas de crédito BBVA",
      i: "bbva_acesur",
      h: "2026-12-31",
      t: "BBVA",
      d: [],
    },
  ],
  r: 4.7,
  v: 10,
  pr: 2,
  m: "https://maps.google.com/?cid=123",
  g: "https://maps.google.com/?cid=123",
  w: null,
  ig: null,
  nl: 1,
  q: false,
  z: false,
  lg: "logos/acesur.png",
  f: "2026-10-23",
  y: -34.899,
  x: -56.159,
  pt: [{ a: "18 de Julio 1234", y: -34.901, x: -56.16 }],
};

function input() {
  return {
    compact: {
      ids: ["bbva", "scotia"],
      c: [
        [
          "Acesur",
          "Salud",
          "https://img.example/acesur.png",
          [
            [0, 30, "club"],
            [1, 20, "amex"],
          ],
          4.7,
          10,
        ],
        ["Comercio Nuevo", "Otros", null, [[1, 15, "amex"]], null, null],
      ],
    },
    workerHtml: `<script>const GENERADO = "2026-12-19T01:00:00.000Z";\nconst DATA = ${JSON.stringify([workerBrand])};\nconst PAGE = 60;</script>`,
    bases: {
      bbva_acesur: {
        u: "https://bbva.com.uy/acesur.pdf",
        l: ["Tope de descuento: $ 1.500 por cuenta y por mes."],
      },
    },
  };
}

describe("parseKinguiCatalog", () => {
  it("normalizes and combines compact offers, full locations and textual conditions", () => {
    const catalog = parseKinguiCatalog(input());
    expect(catalog.generatedAt).toBe("2026-12-19T01:00:00.000Z");
    expect(catalog.brands).toHaveLength(2);

    const brand = catalog.brands.find((item) => item.name === "Acesur");
    expect(brand).toMatchObject({
      id: expect.stringMatching(/^kingui-/),
      category: "Salud",
      subcategory: "Ópticas",
      address: "Avda. Italia 2390",
      logoUrl: "https://img.example/acesur.png",
      rating: 4.7,
      reviewCount: 10,
      priceLevel: 2,
      firstSeenAt: "2026-10-23",
      location: { type: "Point", coordinates: [-56.159, -34.899] },
    });
    expect(brand?.points).toHaveLength(2);
    expect(brand?.offers).toHaveLength(2);
    expect(
      brand?.offers.find((offer) => offer.bankId === "bbva"),
    ).toMatchObject({
      percentage: 30,
      cardLabel: "club",
      sourceBank: "BBVA",
      termsUrl: "https://bbva.com.uy/acesur.pdf",
      endsAt: "2026-12-31",
      conditions: ["Tope de descuento: $ 1.500 por cuenta y por mes."],
    });
    expect(
      brand?.offers.find((offer) => offer.bankId === "scotiabank"),
    ).toMatchObject({
      percentage: 20,
      cardLabel: "amex",
      sourceBank: "scotia",
      termsUrl: null,
      conditions: [],
    });
    expect(
      catalog.brands.find((item) => item.name === "Comercio Nuevo")?.offers[0],
    ).toMatchObject({
      bankId: "scotiabank",
      percentage: 15,
    });
  });

  it("rejects malformed worker data instead of silently returning an empty catalog", () => {
    expect(() =>
      parseKinguiCatalog({ ...input(), workerHtml: "<html>sin datos</html>" }),
    ).toThrow(/DATA/);
  });

  it("maps the compact Club El País alias to the canonical issuer", () => {
    const value = input();
    value.compact.ids[1] = "clubelpais";
    const catalog = parseKinguiCatalog(value);
    expect(
      catalog.brands.find((item) => item.name === "Comercio Nuevo")?.offers[0]
        ?.bankId,
    ).toBe("elpais");
  });

  it("rejects an invalid compact row and unknown issuer instead of inventing a bank", () => {
    const value = input();
    (value.compact.c[0][3][0] as any)[0] = 99;
    expect(() => parseKinguiCatalog(value)).toThrow(/emisor|banco|issuer/i);
  });

  it("leaves out offers of an issuer Tengui just added instead of failing the whole run", () => {
    const value = input();
    value.compact.ids[1] = "nuevo-emisor";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const catalog = parseKinguiCatalog(value);
    const acesur = catalog.brands.find((item) => item.name === "Acesur");
    expect(acesur?.offers.map((offer) => offer.bankId)).not.toContain(
      "nuevo-emisor",
    );
    expect(
      catalog.brands.find((item) => item.name === "Comercio Nuevo")?.offers,
    ).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("nuevo-emisor"));
    warn.mockRestore();
  });

  it("maps ANDA to its own issuer id", () => {
    const value = input();
    value.compact.ids[1] = "anda";
    const catalog = parseKinguiCatalog(value);
    expect(
      catalog.brands.find((item) => item.name === "Comercio Nuevo")?.offers[0]
        ?.bankId,
    ).toBe("anda");
  });
});
