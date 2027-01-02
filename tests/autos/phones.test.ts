import { describe, expect, it } from "vitest";
import { displayCarPhone, normalizeCarPhone, phonesInLinks, phonesInText, validCarPhone } from "../../classes/autos/contacts/phones";

const values = (text: string, options?: Parameters<typeof phonesInText>[1]): string[] => phonesInText(text, options).map(phone => phone.value);

describe("phonesInText", () => {
  it("reads mobiles written with the 0 or the country code, any grouping", () => {
    expect(values("Llamar al 099 123 456")).toEqual(["+59899123456"]);
    expect(values("cel 099123456 o 098.765.432")).toEqual(["+59899123456", "+59898765432"]);
    expect(values("(094) 44 22 99")).toEqual(["+59894442299"]);
    expect(values("+598 99 123 456")).toEqual(["+59899123456"]);
    expect(values("59891234567")).toEqual(["+59891234567"]);
  });

  // Until 2027-01-01 a bare mobile needed a contact word; the cleaner took it out of the text and nobody kept it.
  it("reads a mobile written like a price, and leaves the prices and the part numbers", () => {
    for (const text of ["vendo 99123456", "Cel 99.123.456", "Somos de las piedras 99 123 456 Vendo", "Permuto.\n99.123.456", "precio 17.000 dólares. 99 123 456"])
      expect(values(text), text).toEqual(["+59899123456"]);
    for (const text of ["$ 99.123.456", "precio: 99123456", "95.500.000", "99123456 pesos", "Cooler Intel E97379-003", "Código: 93366123 (Bosch)", "Modelo E 97 379 003", "99.123.456.789"])
      expect(values(text), text).toEqual([]);
    for (const text of ["Motor nuevo. Interesados 99 123 456", "impecable, modelo full, 99 123 456", "99\u00a0123\u00a0456", "99  123  456", "(99) 123 456", "al99123456"])
      expect(values(text), text).toEqual(["+59899123456"]);
  });

  // Found in review on 2027-01-02.
  it("does not read a year and its kilometres, a price or a part number as somebody's mobile", () => {
    for (const text of [
      "Corsa 99 145300 al dia", "Gol 95 180500", "Golf 97 215 400 impecable", "año 99 150500", "Lote 95 120 350 m2", "Hilux 98 300 510 kilómetros",
      "Valor 95.750.250", "valor de 95.750.250", "precio final: 95750250", "Precio contado 95.750.250", "95.750.250 guaranies", "Terreno 92.350.500 al contado",
      "Filtro GM 93185674 original", "Códigos: 93185674, 94702345", "N° 93185674", "#91234567", "serial 91234567",
      "Hilux 09 1200000 pesos", "Año 09 1500000 km", "Talles 0 9 1 2 3 4 5 6 7",
    ])
      expect(values(text), text).toEqual([]);
  });

  it("keeps the announced number when a list of part numbers comes behind", () => {
    const parts = "Repuestos Chevrolet GM:\n93185674 bomba de agua\n94702345 sensor\n92062778 filtro\n93744587 correa\n96350123 tensor";
    expect(values(`Cel 098 111 222. Atiendo de lunes a viernes de mañana y de tarde.\n${parts}`)).toContain("+59898111222");
  });

  it("reads the landline its sign or its label announces", () => {
    for (const text of ["📞 2219 0123", "☎️22190123", "📞: 2219 0123\n🌎 Bvar. José", "T 2219 0123 /C 097 406", "¡Contactanos al 2219 0123", "llamanos al 2219 0123.", "Tel ; 221 90123", "☎️ 221 90 123", "tel fijo2219-01-23 en dólares 7000", "Tel2219 0123"])
      expect(values(text), text).toEqual(["+59822190123"]);
    for (const text of [
      "📲 Gol 2014 1600", "Contactanos. Gol 2014 1600 full", "Contactame Ram 2500 2014", "Motor 1.4 / T 2014 1600", "Talle: M / T 42 44 46 48",
      "Precio fijo 24.350.500", "Precio fijo 24500000", "Precio fijo 45.000 120 m2", "Alquiler fijo 28.000 500 de gastos", "Tel: 24.350.500 U$S", "📞 24.350.500 pesos",
    ])
      expect(values(text), text).toEqual([]);
    expect(values("Llamanos al 2400 2014")).toEqual(["+59824002014"]);
    expect(values("Tel: 2901 23 45 O98 654 321")).toEqual(["+59829012345", "+59898654321"]);
    expect(values("Kit 2219 0123")).toEqual([]);
  });

  it("reads the zero written as a letter, or spread out", () => {
    for (const text of ["O99 123 456", "🅾️99123456", "0 99123456", "09 9123456 AÑO 2012", "0..9..9..1..2..3..4..5..6"])
      expect(values(text), text).toEqual(["+59899123456"]);
  });

  it("needs a contact word for a landline", () => {
    expect(values("whatsapp 99123456")).toEqual(["+59899123456"]);
    expect(values("oficina 2901 2345")).toEqual([]);
    expect(values("tel 2901 2345")).toEqual(["+59829012345"]);
    expect(values("2901 2345", { contactPage: true })).toEqual(["+59829012345"]);
  });

  it("acepta fijos agrupados de a dos sólo con etiqueta y sin confundir precios ni fechas", () => {
    expect(values("Teléfono: 2901 23 45")).toEqual(["+59829012345"]);
    expect(values("Tel. (+598) 2 901 23 45")).toEqual(["+59829012345"]);
    expect(values("Fijo: 4 222-33-44")).toEqual(["+59842223344"]);
    expect(values("Código 2901 23 45. Consultas en el local")).toEqual([]);
    expect(values("Teléfono: $ 2901 23 45, tel. 2019 20 20, fijo: 4 222 33 44 55")).toEqual([]);
    expect(values("Tel. +54 2901 23 45")).toEqual([]);
  });

  it("never reads a price, a year pair, km or an amount in pesos", () => {
    expect(values("consultas precio $ 2.450.000")).toEqual([]);
    expect(values("tel. modelo 2019 2020")).toEqual([]);
    expect(values("contacto 120.000 km, año 2015")).toEqual([]);
    expect(values("consultas: U$S 91500000")).toEqual([]);
    expect(values("consultas al $ 24500000")).toEqual([]);
  });

  it("reads toll-free 0800 numbers anywhere", () => {
    expect(values("Atención 0800 2525")).toEqual(["08002525"]);
    expect(values("0800-1105")).toEqual(["08001105"]);
  });

  it("reads WhatsApp links inside the text", () => {
    expect(values("escribime wa.me/59899123456")).toEqual(["+59899123456"]);
  });

  it("dedupes, caps and refuses lists", () => {
    expect(values("099 123 456 / 099123456")).toEqual(["+59899123456"]);
    expect(values("099 111 111 099 222 222 099 333 333 099 444 444")).toHaveLength(3);
    expect(values("099 111 111 099 222 222 099 333 333 099 444 444 099 555 555 099 666 666")).toEqual([]);
  });

  it("keeps the order the seller wrote them and marks mobiles", () => {
    expect(phonesInText("tel 099 123 456 y 2901 2345")).toEqual([
      { value: "+59899123456", mobile: true },
      { value: "+59829012345", mobile: false },
    ]);
  });
});

describe("normalize, display and links", () => {
  it("normalizes and validates", () => {
    expect(normalizeCarPhone("+59808002525")).toEqual({ value: "08002525", mobile: false });
    expect(normalizeCarPhone("08003451473")).toBeNull();
    expect(normalizeCarPhone("099 123 45")).toBeNull();
    expect(normalizeCarPhone("090 123 456")).toBeNull();
    expect(validCarPhone("+59899123456")).toBe(true);
    expect(validCarPhone("+59890123456")).toBe(false);
    expect(validCarPhone("08002525")).toBe(true);
    expect(validCarPhone("tel:+59899123456")).toBe(false);
  });

  it("displays numbers the Uruguayan way", () => {
    expect(displayCarPhone("+59899123456")).toBe("099 123 456");
    expect(displayCarPhone("+59829012345")).toBe("2901 2345");
    expect(displayCarPhone("08002525")).toBe("0800 2525");
  });

  it("reads WhatsApp hrefs first, then tel:", () => {
    const hrefs = [
      "https://wa.me/+59899123456", "tel:0800 2525", "tel:+59829012345",
      "https://api.whatsapp.com/send?phone=59898765432", "tel:08003451473",
    ];
    expect(phonesInLinks(hrefs)).toEqual([
      { value: "+59899123456", mobile: true },
      { value: "+59898765432", mobile: true },
      { value: "08002525", mobile: false },
      { value: "+59829012345", mobile: false },
    ]);
  });
});
