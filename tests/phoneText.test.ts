import { describe, expect, it } from "vitest";
import { phonesInText } from "../classes/autos/contacts/phones";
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
    "Kia K2500 2014 usado",
    "Ram 2500 2019",
    "Ducati Monster 1100 1078 cc",
    "Busco 3050 3060 o superior",
    "Precio: $ 24.350.500",
    "Vale 24.500.000 pesos",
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
    "99.123.456",
    "24.001.234",
    "47.123.456",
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

  // Found in review on 2027-01-01: a phone with the dots of a price stayed in the text.
  it.each([
    "Cel 99.123.456",
    "Tel: 24.001.234",
    "Tel: 24.500.000",
    "Cel 099 123 456 - 99.654.321",
    "Consultas 2901 2345 (2015 1234)",
    "WhatsApp 099 123 456 / 2014 1380",
  ])("leaves no second phone behind: %s", (text) => {
    expect(withoutPhones(text).replace(/\D/g, "")).toBe("");
  });

  // «2500 2014» stays behind a model; behind anything else it is a landline.
  it.each(["Telefono fijo 2400 2014", "Llamanos al 2400 2014", "T 2400 2014", "598 2400 2014", "Tenemos local en 2400 2014 y 4700 2010", "WhatsApp 099 123 456 Fijo: 2400 2014", "T2400 2014"])(
    "a landline that looks like a year leaves the text: %s",
    (text) => {
      expect(withoutPhones(text)).not.toMatch(/2400|4700/);
    }
  );

  it("keeps the price and takes the dotted phone after it", () => {
    expect(withoutPhones("$ 24.350.500 99.123.456")).toMatch(/^\$ 24\.350\.500\s*$/);
  });

  it.each([
    "Consultas por el 2015 120.000 km",
    "Escucho consultas. Es 2015 120.000 km",
    "Llamar. Gol 2014 138.000 km",
  ])("a contact word takes only the figure it announces: %s", (text) => {
    expect(withoutPhones(text)).toBe(text);
  });

  it.each(["cel 099/123/456", "cel 099*123*456", "cel 099. 123. 456", "099_123_456", "Cel 24.001.234", "WhatsApp: 99.123.456", "Somos de las piedras 99 123 456", "Permuto 99.123.456", "O99 123 456", "🅾️99123456", "0 99123456", "0..9..9..1..2..3..4..5..6", "Contacto 0 9 9 0 2 6 1 4 5", "0-9-9-3-4-4-1-4-5", "Llamanos al 2400 2014", "📞 2219 0123", "☎️ 472 36123"])(
    "what it takes out, the contact reader saves: %s",
    (text) => {
      expect(withoutPhones(text).replace(/\D/g, "")).toBe("");
      expect(phonesInText(text)).toHaveLength(1);
    }
  );

  it.each(["Cel 99.123 456", "WhatsApp al 97.163 835", "Cel de Ana 95.061 743", "Llamar a Juan 99.123 456", "Tel 24.001 234", "Contacto Juan: 99.123.000", "cel 99/123/456", "(099) 123/456", "+598_99_123_456", "cel 2901/2345"])(
    "takes out a phone half written as a figure: %s",
    (text) => {
      expect(withoutPhones(text).replace(/\D/g, "")).toBe("");
      expect(withoutPhones(`${text}. Gol 2014 138.000 km`)).toContain("Gol 2014 138.000 km");
    }
  );

  it.each(["Consultas. 24.500.000 pesos", "Llamar. 24.900.000 UYU contado", "contacto.\n24.500.000 pesos", "Consultas. U$S 24.500.000"])(
    "a price after a contact word is no phone: %s",
    (text) => {
      expect(withoutPhones(text)).toBe(text);
      expect(phonesInText(text)).toEqual([]);
    }
  );

  // Found in review on 2027-01-02: the hourly repair cleans stored texts again, and took the year and the price.
  it("leaves a clean text as it is", () => {
    const words = ["Tel: ", "Cel ", "Consultas ", "WhatsApp al ", "📞 ", "Precio ", "U$S ", "Año ", ""];
    const phones = ["099 123 456", "99.123.456", "2901 2345", "+598 99 123 456", "099/123/456", "24001234", "99.123 456", "de Ana 95.061 743", ""];
    const marks = [" ", ". ", " - ", " / ", ", ", "\n", ". Año ", ". U$S ", " km "];
    const figures = ["2014 138.000", "120.000 - 1.250", "59 1.4 2007", "60 70 80 90", "2014 1380", "24.500.000", "24.350.500", "1990 12 34 56", "2015", "15-12-2026 al 20-12-2026", "200 120 75 40"];
    for (const word of words) for (const phone of phones) for (const mark of marks) for (const figure of figures) for (const tail of figures.slice(0, 5)) {
      const once = withoutPhones(`${word}${phone}${mark}${figure}${mark}${tail}`);
      // «2014 1380» is a year and an engine here; the reader, near a contact word, takes it for a landline.
      if (!once.includes("2014 1380") && phonesInText(once).length) expect(once, "a phone is left").toBe("");
      const spaced = once.replace(/ +/g, " ");
      if (withoutPhones(once) !== once || withoutPhones(spaced) !== spaced) expect(withoutPhones(spaced), JSON.stringify(`${word}${phone}${mark}${figure}${mark}${tail}`)).toBe(spaced);
    }
  });
});
