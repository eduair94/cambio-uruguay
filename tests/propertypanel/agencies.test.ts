import { describe, expect, it } from "vitest";
import { agencyCore, buildAgencies, copyKey, type PanelAdvert } from "../../classes/propertypanel/agencies";

let next = 0;
const advert = (source: string, sellerName: string, home: string, over: Partial<PanelAdvert> = {}): PanelAdvert => ({
  id: `${source}:${++next}`, source, operation: "rent", sellerName, agencyKey: source === "infocasas" ? `infocasas:${sellerName.length}${sellerName[0]}` : null, owner: false,
  title: `Apartamento ${home}`, department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, price: 30_000, currency: "UYU", ...over,
});
const both = (a: [string, string], b: [string, string], homes: number, tag = "h") =>
  Array.from({ length: homes }, (_, i) => [advert(...a, `${tag}${i}`), advert(...b, `${tag}${i}`)]).flat();

describe("the name of an agency without the words of its trade", () => {
  it("keeps what tells one agency from another", () => {
    expect(agencyCore("ACSA")).toBe("acsa");
    expect(agencyCore("Acsa Inmobiliaria")).toBe("acsa");
    expect(agencyCore("RE/MAX")).toBe("remax");
    expect(agencyCore("REMAX FOCUS")).toBe("remax focus");
    expect(agencyCore("Beba Páez Vilaró")).toBe("beba paez vilaro");
    expect(agencyCore("Propiedades Uy")).toBe("");
    expect(agencyCore("Inmobiliaria")).toBe("");
  });
});

describe("one agency under the names it uses on each portal", () => {
  it("joins two names that say the same and publish the same homes", () => {
    const index = buildAgencies(both(["infocasas", "ACSA"], ["mercadolibre", "Acsa Inmobiliaria"], 2));
    expect(index.agencies).toHaveLength(1);
    expect(index.agencies[0]).toMatchObject({ name: "ACSA", adverts: 4, matched: 0, place: { department: "Montevideo", neighborhood: "Pocitos" } });
    expect(index.agencies[0]!.names.map(name => name.source)).toEqual(["infocasas", "mercadolibre"]);
  });

  it("needs two homes in common, not only the name", () => {
    expect(buildAgencies(both(["infocasas", "ACSA"], ["mercadolibre", "Acsa"], 1)).agencies).toHaveLength(2);
    expect(buildAgencies([...both(["infocasas", "Propiedades Uy"], ["elpais", "Inmobiliaria"], 6)]).agencies).toHaveLength(2);
  });

  it("never joins a franchise's umbrella name to one office, and leaves the pair to review", () => {
    const index = buildAgencies(both(["infocasas", "RE/MAX"], ["mercadolibre", "Remax Focus"], 77));
    expect(index.agencies).toHaveLength(2);
    expect(index.review).toMatchObject([{ shared: 77 }]);
  });

  it("does not take a common word inside another name for the same agency", () => {
    expect(buildAgencies(both(["infocasas", "Foti Carrasco"], ["mercadolibre", "Foti"], 9)).agencies).toHaveLength(2);
  });

  it("keeps apart two accounts of one portal, although a third portal shares homes with both", () => {
    const index = buildAgencies([
      ...both(["infocasas", "Kaplan"], ["elpais", "Kaplan"], 5, "a"),
      ...both(["infocasas", "Kaplan Propiedades"], ["elpais", "Kaplan"], 3, "b"),
    ]);
    expect(index.agencies.map(agency => agency.names.length).sort()).toEqual([1, 2]);
  });

  it("makes no agency of an owner, of a portal's own name nor of a person on Facebook", () => {
    const rows = [advert("infocasas", "Ana Pérez", "1", { owner: true }), advert("elpais", "Inmuebles El País", "2"), advert("facebook", "Valeria N", "3"), advert("mercadolibre", "Particular", "4")];
    expect(buildAgencies(rows).agencies).toEqual([]);
  });
});

describe("whose is a Mercado Libre advert that names nobody", () => {
  const unnamed = (home: string, over: Partial<PanelAdvert> = {}) => advert("mercadolibre", "Mercado Libre", home, over);

  it("is of the one agency that publishes the same advert elsewhere, and says it was matched", () => {
    const own = advert("infocasas", "Acsa", "x"), row = unnamed("x");
    const index = buildAgencies([own, row]);
    expect(index.of(row.id)).toEqual({ agencyId: index.of(own.id)!.agencyId, basis: "matched" });
    expect(index.of(own.id)).toMatchObject({ basis: "named" });
    expect(index.agencies[0]).toMatchObject({ adverts: 2, matched: 1 });
    expect(index.copies(row.id)).toEqual([own.id]);
  });

  it("is nobody's with two candidates, another price, or when its owner publishes it", () => {
    const two = unnamed("y");
    expect(buildAgencies([advert("infocasas", "Acsa", "y"), advert("elpais", "Imperium", "y"), two]).of(two.id)).toBeNull();
    const dearer = unnamed("z", { price: 31_000 });
    expect(buildAgencies([advert("infocasas", "Acsa", "z"), dearer]).of(dearer.id)).toBeNull();
    // The same advert under the name of a store there: it is not the other agency's alone.
    const store = unnamed("s"), housi = advert("mercadolibre", "Housi", "s", { id: "other" });
    expect(buildAgencies([advert("infocasas", "Acsa", "s"), housi, store]).of(store.id)).toBeNull();
    expect(buildAgencies([housi, store]).of(store.id)).toBeNull();
    const owner = advert("mercadolibre", "Particular", "w", { owner: true });
    expect(buildAgencies([advert("infocasas", "Acsa", "w"), owner]).of(owner.id)).toBeNull();
  });

  it("takes two adverts for one only with zone, bedrooms, price and title", () => {
    for (const over of [{ neighborhood: "" }, { bedrooms: null }, { price: 0 }, { title: " " }]) expect(copyKey(unnamed("k", over))).toBeNull();
    expect(copyKey(unnamed("k"))).toBe(copyKey(advert("elpais", "Otra", "K")));
    expect(copyKey(unnamed("k"))).not.toBe(copyKey(unnamed("k", { operation: "sale" })));
  });
});
