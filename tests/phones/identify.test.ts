import { describe, expect, it } from "vitest";
import { identifyPhone, isPhoneTitle, phoneConditionFromTitle, phoneDeclaresFault, phoneNorm } from "../../classes/phones/identify";
import { CONDITION_FIXTURES, IDENTIFY_FIXTURES, NOT_PHONE_TITLES, NULL_IDENTITY_TITLES } from "./fixtures/titles";

// Títulos de avisos usados de Mercado Libre leídos el 29/12/2026.
describe("phoneDeclaresFault", () => {
  it.each([
    "Apple iPhone 13 (128 Gb) - Verde Con Detalles",
    "Motorola Razr 50 Ultra Dual Sim 512 Gb Pantalla Dañada",
    "Samsung Galaxy Z Flip 5 512 Gb 8 Gb Ram Para Reparar",
    "Apple iPhone 17 (256 Gb) Lavanda - No Funciona Cámara Front",
    "Moto G14 128 Gb Gris 4 Gb Ram (táctil Roto)",
    "iPhone 11 Pro Max 64gb Con Falla Camara Frontal",
    "Celular Nokia 2.2 32 Gb Negro Para Respuesto",
    "Apple iPhone 12 Pro (128 Gb) -  No Anda Face Id",
    "iPhone XS 64 Gb Gris Mal Funcionamiento, Para Partes",
    "iPhone 13 128gb Roto",
    "iPhone 13 128gb Rota La Pantalla",
    "iPhone 13 128gb Bateria Hinchada",
    "iPhone 13 128gb Defectuoso",
    "iPhone 13 128gb Bloqueado Por iCloud",
    "iPhone 13 128gb Sin Cargador, Detalles En La Tapa",
  ])("declara una falla: %s", (title) => {
    expect(phoneDeclaresFault(title)).toBe(true);
  });

  it.each([
    "Apple iPhone 11 (128 Gb) - Negro Excelente Estado, Sin Rayas",
    "Apple iPhone 13 Pro (256 Gb) - Plata (sin Detalles)",
    "Vendo iPhone 11 128 Gb,  Libre, Sin Detalles, Anda Impecable",
    "Samsung A54 5g 128gb - 6gb Ram Desbloqueado Dual Negro",
    "Samsung Galaxy S25 Ultra 512gb 12gb Ram Dual Sim - Sin Uso",
    "iPhone 17 Pro 256gb Silver Usado, En 12 Cuotas Sin Intereses",
    "iPhone 13 128gb Libre De iCloud",
    "iPhone 13 128gb Sin Cuenta De iCloud",
    "iPhone 13 128gb iCloud Libre",
    "iPhone 13 128gb No Tiene Detalles",
    "iPhone 13 128gb Sin Fallas Ni Detalles",
  ])("no declara ninguna: %s", (title) => {
    expect(phoneDeclaresFault(title)).toBe(false);
  });
});

describe("los iPhone sin número", () => {
  it.each([
    ["iPhone XS 64 Gb Oro", "apple-iphone-xs-64gb"],
    ["Apple iPhone XS Max 256 Gb Gris Espacial", "apple-iphone-xs-max-256gb"],
    ["Apple iPhone XR 128 Gb Negro", "apple-iphone-xr-128gb"],
    ["Apple iPhone X 64 Gb Plata", "apple-iphone-x-64gb"],
    ["iPhone X R 64gb", "apple-iphone-xr-64gb"],
    ["iPhone X S Max 256gb", "apple-iphone-xs-max-256gb"],
    ["Apple iPhone 14 Pro 128 Gb E-sim Morado", "apple-iphone-14-pro-128gb"],
  ])("%s → %s", (title, slug) => {
    expect(identifyPhone(title)?.key).toBe(slug);
  });
});

describe("phoneNorm", () => {
  it("lower-cases, strips accents and spells out plus", () => {
    expect(phoneNorm("Redmi Note 15 Pro+")).toBe("redmi note 15 pro plus");
    expect(phoneNorm("Sólo eSIM")).toBe("solo esim");
  });

  it("collapses punctuation separators to single spaces", () => {
    expect(phoneNorm("celular-apple-iphone-12-128gb-4gb-black-cpo")).toBe("celular apple iphone 12 128gb 4gb black cpo");
  });
});

describe("isPhoneTitle", () => {
  for (const title of NOT_PHONE_TITLES) {
    it(`rejects: ${title}`, () => {
      expect(isPhoneTitle(title)).toBe(false);
    });
  }

  it("accepts a real phone title", () => {
    expect(isPhoneTitle("Apple iPhone 17 Pro (256 GB) - Azul profundo")).toBe(true);
  });
});

describe("identifyPhone", () => {
  for (const fixture of IDENTIFY_FIXTURES) {
    it(`identifies: ${fixture.title}`, () => {
      const identity = identifyPhone(fixture.title);
      expect(identity).not.toBeNull();
      expect(identity!.key).toBe(fixture.id);
      if (fixture.esimOnly !== undefined) {
        expect(identity!.esimOnly).toBe(fixture.esimOnly);
      }
      if (fixture.ramGb !== undefined) {
        expect(identity!.ramGb).toBe(fixture.ramGb);
      }
      expect(identity!.storageGb).toBeGreaterThan(0);
      expect(identity!.name.length).toBeGreaterThan(0);
    });
  }

  for (const title of NOT_PHONE_TITLES) {
    it(`returns null for non-phone title: ${title}`, () => {
      expect(identifyPhone(title)).toBeNull();
    });
  }

  for (const title of NULL_IDENTITY_TITLES) {
    it(`returns null even though brand/family resolve: ${title}`, () => {
      expect(identifyPhone(title)).toBeNull();
    });
  }

  it("builds a human-readable name", () => {
    const identity = identifyPhone("Apple iPhone 17 Pro (256 GB) - Azul profundo");
    expect(identity!.name).toBe("Apple iPhone 17 Pro 256 GB");
  });

  it("spells a 1TB iPhone's key and name with tb, not 1024gb", () => {
    const identity = identifyPhone("celular motorola razr 70 ultra 1tb");
    expect(identity!.key).toBe("motorola-razr-70-ultra-1tb");
    expect(identity!.name).toBe("Motorola Razr 70 Ultra 1 TB");
  });
});

describe("phoneConditionFromTitle", () => {
  for (const fixture of CONDITION_FIXTURES) {
    it(`resolves ${fixture.expected} for: ${fixture.title}`, () => {
      expect(phoneConditionFromTitle(fixture.title, fixture.source)).toBe(fixture.expected);
    });
  }

  it("falls back to the source condition, mapping unknown to new", () => {
    expect(phoneConditionFromTitle("Apple iPhone 17 Pro (256 GB)", "unknown")).toBe("new");
    expect(phoneConditionFromTitle("Apple iPhone 17 Pro (256 GB)", "used")).toBe("used");
  });
});
