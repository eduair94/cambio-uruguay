import { describe, expect, it } from "vitest";
import { matchBenefits } from "../../classes/bankbenefits/match";
import { buildBankBenefits, catalogBrands, uruguayDay } from "../../classes/bankbenefits/refresh";
import { parseScotiabank, scotiabankBenefits } from "../../classes/bankbenefits/scotiabank";
import type { BenefitSource, CatalogBrand, OfficialBenefit } from "../../classes/bankbenefits/types";
import { SCOTIABANK_HTML } from "./fixture";

const official = scotiabankBenefits(parseScotiabank(SCOTIABANK_HTML), "2026-12-18");
const brands: CatalogBrand[] = [
  { brandId: "tokyo", name: "TOKYO", bankIds: ["scotiabank", "brou"] },
  { brandId: "napoleon", name: "Napoleon", bankIds: ["scotiabank"] },
  { brandId: "luccianos", name: "Lucciano's", bankIds: ["scotiabank"] },
  { brandId: "tokyo-sushi", name: "Tokyo Sushi", bankIds: ["scotiabank"] },
  { brandId: "jacinto-otro-banco", name: "Jacinto", bankIds: ["itau"] },
];
const NOW = new Date("2026-12-18T12:00:00Z");

const benefit = (over: Partial<OfficialBenefit>): OfficialBenefit => ({
  bankId: "scotiabank",
  name: "Telepeaje",
  from: null,
  until: "2027-01-31",
  days: null,
  cap: null,
  noCap: false,
  place: null,
  sourceUrl: "https://example.test/beneficios",
  ...over,
});

describe("matchBenefits: sólo el mismo nombre, en el mismo banco", () => {
  const { terms, ambiguous } = matchBenefits("scotiabank", official, brands, NOW.toISOString());

  it("cruza sin tildes ni mayúsculas y no presta condiciones a un nombre parecido ni a otro banco", () => {
    expect(Object.keys(terms).sort()).toEqual(["luccianos", "napoleon", "tokyo"]);
    expect(ambiguous).toBe(0);
    expect(terms.napoleon).toMatchObject({
      name: "Napoleón",
      until: "2027-01-31",
      capText: "Tope de compra $10.000",
      capAmount: 10000,
      capCurrency: "UYU",
      capKind: "purchase",
      checkedAt: NOW.toISOString(),
    });
    expect(terms.tokyo).toMatchObject({ until: null, capAmount: 1500, capPer: "por compra" });
    expect(terms.luccianos).toMatchObject({ capText: null, until: "2026-12-31" });
  });

  it("dos beneficios vigentes del mismo nombre que dicen cosas distintas no publican ninguno", () => {
    const two = [benefit({}), benefit({ until: "2027-06-30" })];
    const result = matchBenefits("scotiabank", two, [{ brandId: "telepeaje", name: "Telepeaje", bankIds: ["scotiabank"] }], NOW.toISOString());
    expect(result).toEqual({ terms: {}, ambiguous: 1 });
    const same = matchBenefits("scotiabank", [benefit({}), benefit({ place: "Maldonado" })], [{ brandId: "telepeaje", name: "Telepeaje", bankIds: ["scotiabank"] }], NOW.toISOString());
    expect(Object.keys(same.terms)).toEqual(["telepeaje"]);
  });

  it("sin tope ni fecha no hay nada que guardar", () => {
    const result = matchBenefits("scotiabank", [benefit({ until: null })], [{ brandId: "telepeaje", name: "Telepeaje", bankIds: ["scotiabank"] }], NOW.toISOString());
    expect(result.terms).toEqual({});
  });
});

describe("buildBankBenefits: una fuente mala no pisa lo guardado", () => {
  const source = (load: BenefitSource["load"], minLive = 2): BenefitSource => ({ bankId: "scotiabank", url: "https://example.test/beneficios", minLive, load });

  it("guarda lo cruzado y el resumen de la fuente", async () => {
    const { snapshot, allFailed } = await buildBankBenefits({ brands, previous: null, now: NOW, sources: [source(async () => official)] });
    expect(allFailed).toBe(false);
    expect(Object.keys(snapshot.terms.scotiabank!).sort()).toEqual(["luccianos", "napoleon", "tokyo"]);
    expect(snapshot.sources).toEqual([
      { bankId: "scotiabank", url: "https://example.test/beneficios", ok: true, live: 4, matched: 3, ambiguous: 0, checkedAt: NOW.toISOString(), note: null },
    ]);
  });

  it("le pasa a la fuente el día de Uruguay, no el de UTC", async () => {
    let seen = "";
    await buildBankBenefits({
      brands,
      previous: null,
      now: new Date("2026-12-19T01:30:00Z"),
      sources: [source(async (today) => ((seen = today), official))],
    });
    expect(seen).toBe("2026-12-18");
    expect(uruguayDay(new Date("2026-12-19T03:00:00Z"))).toBe("2026-12-19");
  });

  it("fuente caída o flaca: conserva lo anterior con su fecha vieja", async () => {
    const first = await buildBankBenefits({ brands, previous: null, now: NOW, sources: [source(async () => official)] });
    const later = new Date("2026-12-19T12:00:00Z");

    const down = await buildBankBenefits({
      brands,
      previous: first.snapshot,
      now: later,
      sources: [source(async () => { throw new Error("HTTP 403 en la página"); })],
    });
    expect(down.allFailed).toBe(true);
    expect(down.snapshot.terms.scotiabank).toEqual(first.snapshot.terms.scotiabank);
    expect(down.snapshot.terms.scotiabank!.tokyo!.checkedAt).toBe(NOW.toISOString());
    expect(down.snapshot.sources[0]).toMatchObject({ ok: false, matched: 3, checkedAt: NOW.toISOString() });
    expect(down.snapshot.sources[0]!.note).toContain("HTTP 403");

    const thin = await buildBankBenefits({ brands, previous: first.snapshot, now: later, sources: [source(async () => official.slice(0, 1))] });
    expect(thin.allFailed).toBe(true);
    expect(thin.snapshot.sources[0]!.note).toContain("página flaca");
    expect(thin.snapshot.terms.scotiabank).toEqual(first.snapshot.terms.scotiabank);
  });

  it("una corrida que pierde de golpe la mitad de los cruces no pisa lo guardado", async () => {
    const many: CatalogBrand[] = Array.from({ length: 30 }, (_, i) => ({ brandId: `b${i}`, name: `Comercio ${i}`, bankIds: ["scotiabank"] }));
    const all = many.map((brand) => benefit({ name: brand.name }));
    const first = await buildBankBenefits({ brands: many, previous: null, now: NOW, sources: [source(async () => all)] });
    expect(Object.keys(first.snapshot.terms.scotiabank!)).toHaveLength(30);

    const renamed = all.map((row, i) => (i < 20 ? { ...row, name: `Otro nombre ${i}` } : row));
    const second = await buildBankBenefits({ brands: many, previous: first.snapshot, now: NOW, sources: [source(async () => renamed)] });
    expect(second.allFailed).toBe(true);
    expect(Object.keys(second.snapshot.terms.scotiabank!)).toHaveLength(30);
    expect(second.snapshot.sources[0]!.note).toContain("se conserva lo anterior");
  });

  it("sin nada anterior y con la fuente caída no queda un banco vacío en el documento", async () => {
    const { snapshot, allFailed } = await buildBankBenefits({ brands, previous: null, now: NOW, sources: [source(async () => { throw new Error("red"); })] });
    expect(allFailed).toBe(true);
    expect(snapshot.terms).toEqual({});
  });
});

describe("catalogBrands", () => {
  it("arma marca → bancos desde el snapshot de Bankos y deja afuera lo que no tiene descuento", () => {
    const data = {
      brands: { a: { name: " Tokyo " }, b: { name: "Sin banco" }, c: { name: "" } },
      bankBrands: { scotiabank: { a: {}, c: {} }, brou: { a: {} } },
    } as any;
    expect(catalogBrands(data)).toEqual([{ brandId: "a", name: "Tokyo", bankIds: ["scotiabank", "brou"] }]);
    expect(catalogBrands(null)).toEqual([]);
  });
});
