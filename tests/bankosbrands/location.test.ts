import { describe, expect, it } from "vitest";
import { brandPrompt, judgeReply } from "../../classes/bankosbrands/accept";
import { isDue, needsTextRewrite } from "../../classes/bankosbrands/candidates";
import { cleanProse, dropLocationDetails, isLocationDetail, splitSentences } from "../../classes/bankosbrands/text";
import type { BrandCandidate } from "../../classes/bankosbrands/types";

// Frases tal cual las guardó el job (APP DB `bankosbrandinfos`, leídas el 2026-12-20): 268 de 652
// descripciones daban la calle y el número de UN local, o el horario.
describe("isLocationDetail", () => {
  it.each([
    ["Damen Mvd es un local de ropa femenina ubicado en Guipúzcoa 447, esquina Joaquín Núñez, en el barrio de Punta Carretas, Montevideo.", "Damen"],
    ["Uno de sus locales se encuentra en 8 de Octubre 3230, Montevideo.", "Óptica Cabrera"],
    ["Su dirección es Ramón Montero 1098, Melo.", "Almacén Lo de Posse"],
    ["Farmacia Jurado's es un establecimiento ubicado en Lima 1801 esq. Justicia, Montevideo, Uruguay.", "Farmacia Jurado's"],
    ["Su local se encuentra en Vía Disegno Mall, Ruta 101 km 19.300, Montevideo, Uruguay.", "Kratki"],
    ["Se le ha identificado en la calle Presidente Berro al 1116.", "El Garage"],
    ["El horario de atención es de lunes a viernes de 8:30 a 12:30 y de 14:00 a 19:00.", "Boutique Teresita"],
    ["Horario: Lunes a Viernes de 8 AM a 6 PM y Sábados de 8 AM a 12:30.", "Barraca Borad"],
  ])("flags %s", (sentence, name) => {
    expect(isLocationDetail(sentence, name)).toBe(true);
  });

  it.each([
    // El número es parte del nombre.
    ["Pier 21 es un complejo gastronómico y de eventos ubicado en la rambla de Punta Carretas, Montevideo.", "Pier 21"],
    ["Tres 36 es un restaurante ubicado en Atlántida, Uruguay, que ofrece sándwiches y mariscos.", "Tres 36"],
    ["Salón N°3 es un restaurante ubicado en El Tesoro, Maldonado, Uruguay.", "Salón N°3"],
    // Cantidades y años, no puertas.
    ["Academia ubicada en Montevideo, con 70 años de trayectoria.", "Academia Unión"],
    ["Cadena ubicada en Montevideo y Canelones con 12 locales.", "Kinko"],
    ["Fundada en 1985, se encuentra en Pocitos.", "Delishop"],
    // Una calle con nombre de fecha y sin número no es un local.
    ["Las Nuevas Pupilas es una óptica ubicada en la calle 18 de Julio en Rocha, Uruguay.", "Las Nuevas Pupilas"],
    // Ciudad o barrio: es lo que el prompt pide.
    ["Hamburguesería con locales en Pocitos y Carrasco.", "La Pasiva"],
    ["Atiende de lunes a sábado en horario partido.", "Indra"],
  ])("keeps %s", (sentence, name) => {
    expect(isLocationDetail(sentence, name)).toBe(false);
  });
});

describe("splitSentences", () => {
  it("does not split at abbreviations or at a thousands dot", () => {
    expect(splitSentences("Está en Av. Italia 2941. Vende lentes.")).toEqual(["Está en Av. Italia 2941.", "Vende lentes."]);
    expect(splitSentences("Queda en Ruta 8 km 34.500, Pando. Es un almacén.")).toEqual(["Queda en Ruta 8 km 34.500, Pando.", "Es un almacén."]);
  });
});

describe("dropLocationDetails", () => {
  it("keeps what the business is and drops the address of one local", () => {
    const text =
      "Damen Mvd es un local de ropa femenina ubicado en Guipúzcoa 447, esquina Joaquín Núñez, en el barrio de Punta Carretas, Montevideo. Ofrece indumentaria para mujeres.";
    expect(dropLocationDetails(text, "Damen")).toBe("Ofrece indumentaria para mujeres.");
  });
});

describe("cleanProse", () => {
  it("drops a sentence with an e-mail address", () => {
    expect(cleanProse("Ofrece educación inicial. El correo de contacto es info@ejemplo.edu.uy.")).toBe("Ofrece educación inicial.");
  });
});

const brand = (name: string): BrandCandidate => ({
  brandId: "b1",
  name,
  categories: ["Moda"],
  keywords: [],
  locations: 3,
  departments: ["Montevideo"],
  bankosInstagram: null,
});

describe("the brand text", () => {
  it("asks for no street, number or hours", () => {
    expect(brandPrompt(brand("Damen"))).toMatch(/Nunca escribas calles, números de puerta ni horarios/);
  });

  it("a reply that still gives an address keeps the rest", () => {
    const answer = {
      found: true,
      summary: "Tienda de ropa femenina en Montevideo.",
      description: "Damen es una tienda de ropa femenina. Está ubicada en Guipúzcoa 447, Punta Carretas.",
      tags: [],
      website: null,
      instagram: null,
      confidence: "high",
    };
    const verdict = judgeReply(brand("Damen"), {
      text: JSON.stringify(answer),
      sourceUris: ["https://damen.com.uy/"],
      chunks: [{ web: { title: "Damen", uri: "https://vertexaisearch.cloud.google.com/x" } }],
      resolvedByChunk: ["https://damen.com.uy/"],
    });
    expect(verdict.description).toBe("Damen es una tienda de ropa femenina.");
  });
});

describe("rewrite of old texts", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const old = {
    brandId: "damen",
    name: "Damen",
    status: "ok" as const,
    checkedAt: "2026-12-10T00:00:00Z",
    description: "Tienda de ropa. Ubicada en Guipúzcoa 447, Punta Carretas.",
  };

  it("asks again for an old text with an address, before 180 days", () => {
    expect(needsTextRewrite(old)).toBe(true);
    expect(isDue(old, now)).toBe(true);
  });

  it("only once: the new version is not asked again even if an address slipped through", () => {
    expect(isDue({ ...old, textVersion: 2 }, now)).toBe(false);
  });

  it("leaves alone an old text without address, and anything not ok", () => {
    expect(isDue({ ...old, description: "Tienda de ropa femenina en Punta Carretas." }, now)).toBe(false);
    expect(needsTextRewrite({ ...old, status: "not_found" })).toBe(false);
  });
});
