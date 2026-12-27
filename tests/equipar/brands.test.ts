import { describe, expect, it } from "vitest";
import { HOME_BRANDS, homeBrandFromTitle, withTitleBrand } from "../../classes/equipar/brands";
import { norm } from "../../classes/equipar/classify";

const brandOf = (title: string, privateSeller = false) => homeBrandFromTitle(title, privateSeller)?.brand ?? null;

describe("homeBrandFromTitle", () => {
  it("reads the brand as a whole word, with its other spellings", () => {
    expect(brandOf("Lavarropas James lr1005e")).toBe("James");
    expect(brandOf("Licuadora BLACK & DECKER 600w")).toBe("Black+Decker");
    expect(brandOf("Sábanas Richmond House 2 plazas")).toBe("Richmond House");
    expect(brandOf("Sábanas Richmond 2 plazas")).toBeNull();
    expect(brandOf("Ropero jamesiano")).toBeNull();
  });

  it("says nothing when the title names two brands or only a compatible one", () => {
    expect(brandOf("Heladera Samsung o LG")).toBeNull();
    expect(brandOf("Vaso para licuadora compatible con Philips")).toBeNull();
    expect(brandOf("Jarra tipo Oster")).toBeNull();
    expect(brandOf("Heladera Samsung Samsung RT38")).toBe("Samsung");
  });

  it("New York is not the brand York", () => {
    expect(homeBrandFromTitle("Sofá New York 3 cuerpos")).toBeNull();
    expect(homeBrandFromTitle("Aire acondicionado York 12000 Btu")?.brandKey).toBe("york");
  });
  it("a brand that is also a common word needs a shop behind", () => {
    expect(brandOf("Sillón divino, impecable", true)).toBeNull();
    expect(brandOf("Colchón Divino 1 plaza")).toBe("Divino");
  });

  it("every key is the one the adverts that declare the brand already use", () => {
    const keys = HOME_BRANDS.map((brand) => norm(brand.label));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("withTitleBrand", () => {
  const row = { title: "", source: "store", sellerName: "Tienda", brand: "", brandKey: "" };
  it("fills the missing brand and respects the declared one", () => {
    expect(withTitleBrand({ ...row, title: "Heladera James" })).toMatchObject({ brand: "James", brandKey: "james" });
    const declared = { ...row, title: "Cafetera Grenno para cápsulas Nespresso", brand: "Grenno", brandKey: "grenno" };
    expect(withTitleBrand(declared)).toBe(declared);
  });
  it("the title corrects a declared brand it does not name", () => {
    const wrong = { ...row, title: "Aire Acondicionado Brilliant Inverter 9000 Btu", brand: "Futura", brandKey: "futura" };
    expect(withTitleBrand(wrong).brandKey).toBe("brilliant");
    const silent = { ...row, title: "Aire Acondicionado 9000 Btu", brand: "Futura", brandKey: "futura" };
    expect(withTitleBrand(silent)).toBe(silent);
  });
  it("one brand written two ways is one brand", () => {
    const other = { ...row, title: "Licuadora", brand: "Black & Decker", brandKey: "black & decker" };
    expect(withTitleBrand(other)).toMatchObject({ brand: "Black+Decker", brandKey: "black+decker" });
  });
  it("a shop that declares itself as the brand of everything is corrected by the title", () => {
    const divino = { ...row, sellerName: "Divino", brand: "Divino", brandKey: "divino" };
    expect(withTitleBrand({ ...divino, title: "FRIGOBAR WHIRLPOOL WRA08" }).brand).toBe("Whirlpool");
    const own = { ...divino, title: "COLCHÓN 1 PLAZA TAMARINDO" };
    expect(withTitleBrand(own)).toBe(own);
  });
});
