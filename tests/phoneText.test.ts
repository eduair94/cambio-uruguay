import { describe, expect, it } from "vitest";
import { withoutPhones } from "../classes/phoneText";

describe("withoutPhones", () => {
  it.each([
    "2014 138.000",
    "Año 2020 - 127.000 km",
    "U$S 7.990 4.500 de entrega",
    "59 1.4 2007",
    "Año: 2020\n75.000",
    "$ 1.250.000 / 2.300.000",
    "Chevrolet Onix 2019 1400",
    "15-12-2026 al 20-12-2026",
    "Medidas 200 120 75 40",
    "entre 60 70 80 90 m2",
    "US$ 95.500.000",
    "2 dormitorios, 1 baño, 60 m²",
  ])("keeps the seller's figures: %s", (text) => {
    expect(withoutPhones(text)).toBe(text);
  });

  it.each([
    "099123456",
    "099 123 456",
    "(099) 123-456",
    "99 123 456",
    "0 9 9 1 2 3 4 5 6",
    "099\n123\n456",
    "+598 99 123 456",
    "00598 99 123 456",
    "598 (0) 99 123 456",
    "2901 2345",
    "(2901) 2345",
    "4 712 34 56",
    "2706.72.11",
    "+598 2901 23 45",
    "0800 1234",
    "+54 9 11 1234 5678",
    "55 55 99999 9999",
    "24001234",
  ])("removes the phone: %s", (phone) => {
    expect(withoutPhones(`Escribime: ${phone}`).replace(/\D/g, "")).toBe("");
    expect(withoutPhones(phone).replace(/\D/g, "")).toBe("");
  });

  it("takes the phone out of a run and leaves the figures beside it", () => {
    expect(withoutPhones("2014 138.000 099 123 456")).toMatch(/^2014 138\.000\s*$/);
    expect(withoutPhones("Tel: 2901 2345 - 2014 138.000")).toContain("2014 138.000");
  });

  it("after a contact word, a run nobody else would read as a phone goes too", () => {
    expect(withoutPhones("Cel 2014 1380").replace(/\D/g, "")).toBe("");
    expect(withoutPhones("Fiat Uno 2014 1380")).toBe("Fiat Uno 2014 1380");
  });
});
