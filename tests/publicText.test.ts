import { describe, expect, it } from "vitest";
import { cleanPublicText } from "../classes/autos/normalize";
import { cleanPartTitle } from "../classes/repuestos/build";
import { plainDigits } from "../classes/plainDigits";
import { publicTitle } from "../classes/publicText";
import { publicRentalTitle, rentalDescription } from "../classes/rentals/details";

const keycaps = (digits: string) => [...digits].map((digit) => `${digit}\uFE0F\u20E3`).join("");

describe("plainDigits", () => {
  it("reads keycap, mathematical and full-width digits, and leaves the rest alone", () => {
    expect(plainDigits(keycaps("099123456"))).toBe("099123456");
    expect(plainDigits("𝟎𝟗𝟗 𝟏𝟮𝟯 ４５６")).toBe("099 123 456");
    expect(plainDigits("Sala ❤️ 60 m² 1️ª")).toBe("Sala ❤️ 60 m² 1️ª");
  });
});

describe("publicTitle", () => {
  it("drops the seller's phone however it is written, and the label left pointing at nothing", () => {
    // Real shapes, invented numbers.
    expect(publicTitle(`Máquina cortacésped en Neptunia ${keycaps("099123456")}`)).toBe("Máquina cortacésped en Neptunia");
    expect(publicTitle(`2025 - Fiat Strada - leer descripción - 📲${keycaps("099123456")}`)).toBe("2025 - Fiat Strada - leer descripción");
    expect(publicTitle("Alquilo monoambiente en 7mo piso. Whatsapp 099 123 456")).toBe("Alquilo monoambiente en 7mo piso");
    expect(publicTitle("Casa 3 dormitorios (Tel: 2901 2345)")).toBe("Casa 3 dormitorios");
    expect(publicTitle("Apto wa.me/59899123456")).toBe("Apto");
    expect(publicTitle("Vendo 099123456 cortadora nueva!")).toBe("Vendo cortadora nueva!");
  });

  it("returns a title with no contact exactly as the seller wrote it", () => {
    for (const title of [
      "Casa Alquiler Colón Montevideo iMas.uy LM *...",
      "Toallones , somos Mayoristas .",
      "Farol Fiat 5180934571 original",
      "Peugeot 2008 2019 2020",
      "Casa Punta Carretas Tel",
      "Sala ❤️ impecable",
      "",
    ]) expect(publicTitle(title)).toBe(title);
  });
});

describe("the cleaners that already existed", () => {
  it("catch a phone written with keycaps too", () => {
    expect(cleanPublicText(`Gol G4 ${keycaps("099123456")}`)).toBe("Gol G4");
    expect(cleanPartTitle(`Farol Gol ${keycaps("099123456")}`)).toBe("Farol Gol");
    expect(rentalDescription(`Escribime al ${keycaps("099123456")} hoy`)).toBe("Escribime al hoy");
  });

  it("never leave a rental without a title", () => {
    expect(publicRentalTitle("099 123 456")).toBe("Aviso de alquiler");
    expect(publicRentalTitle("Apto 2 dormitorios")).toBe("Apto 2 dormitorios");
  });
});
