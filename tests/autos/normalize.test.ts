import { describe, expect, it } from "vitest";
import {
  cleanPublicText, descriptionFlags, engineOf, fuelFromText, fuelOf, kmQuality, parseCarLocation, parsePrimaryAttribute,
  slugify, titleFlags, transmissionOf, trimLabel, trimOf,
} from "../../classes/autos/normalize";
import { enrichCarListing, priceDropOf } from "../../classes/autos/enrich";
import { quantile } from "../../classes/autos/stats";
import type { RawCarListing } from "../../classes/autos/types";

describe("engineOf", () => {
  it.each([
    ["Chevrolet Onix 1.0t Hb Premier At", "1.0T"],
    ["Chevrolet Onix 1.0 Ltz Turbo", "1.0T"],
    ["Volkswagen Golf 1.4 Tsi Highline", "1.4T"],
    ["Peugeot 208 1.2 Active 82cv 5p", "1.2"],
    ["Leapmotor C10 0.0 (69,9 Kwh) Rwd", "EV"],
    ["Baw L7 0km Ev Electrico - 5 Puertas", null],
    ["Baw L7 2026 Retira U$d 7.990 Y Financia", null],
    ["Volkswagen Gol Trendline 2021", null],
  ])("%s -> %s", (title, engine) => {
    expect(engineOf(title)).toBe(engine);
  });
});

describe("trimOf", () => {
  const hb20 = ["Premium", "Confort", "Comfort plus", "Comfort", "Unique", "Sport"];
  it("prefers the longest vocabulary match that contains the others", () => {
    expect(trimOf("Hyundai Hb20 1.6 Comfort Plus 5p", hb20)).toBe("comfort plus");
    expect(trimOf("Hyundai Hb20 1.0 Comfort Mt", hb20)).toBe("comfort");
  });
  it("refuses two unrelated matches instead of guessing", () => {
    expect(trimOf("Volkswagen Gol Power Plus 1.6", ["Power", "Plus", "Trendline"])).toBeNull();
    expect(trimOf("Chevrolet Onix Joy Lt Full 2020", ["Joy", "Lt", "Ltz"])).toBeNull();
  });
  it("matches whole words only and ignores accents", () => {
    expect(trimOf("Chevrolet Onix 1.4 Ltz Mt 98cv", ["Lt", "Ltz"])).toBe("ltz");
    expect(trimOf("Renault Clio Authentiqué", ["Authentique"])).toBe("authentique");
    expect(trimOf("Peugeot 208", ["Active"])).toBeNull();
  });
  it("keeps the vocabulary label for display", () => {
    expect(trimLabel("comfort plus", hb20)).toBe("Comfort plus");
    expect(trimLabel(null, hb20)).toBeNull();
  });
});

describe("kmQuality", () => {
  it.each([
    [111111, "placeholder"], [1, "placeholder"], [385, "placeholder"], [1111111, "placeholder"],
    [11111, "placeholder"], [44000, "ok"], [150000, "ok"], [null, "unknown"],
  ])("%s -> %s", (km, quality) => {
    expect(kmQuality(km as number | null)).toBe(quality);
  });
});

describe("card labels", () => {
  it("reads transmission and fuel variants", () => {
    expect(transmissionOf("Automática secuencial")).toBe("automatica");
    expect(transmissionOf("Automática CVT")).toBe("automatica");
    expect(transmissionOf("Manual")).toBe("manual");
    expect(transmissionOf("111.111 Km")).toBeNull();
    expect(fuelOf("Híbrido/Diesel")).toBe("hibrido");
    expect(fuelOf("Nafta/GNC")).toBe("gnc");
    expect(fuelOf("Diésel")).toBe("diesel");
    expect(fuelOf("Eléctrico")).toBe("electrico");
    expect(fuelOf("Nafta")).toBe("nafta");
  });
  it("reads the fuel of prose only when the advert says it of the car", () => {
    // Real adverts that the directory published as electric on 2026-12-02.
    expect(fuelFromText("Vw Saveiro trend g6 2014, full, aire dir vidrio espejos eléctrico 091,60,54,74", { year: 2014 })).toBeNull();
    expect(fuelFromText("❗️FIAT STRADA 1.6 NAFTA❗️ Full, vidrios eléctricos", { title: "❗️FIAT STRADA 1.6 NAFTA❗️", year: 2011 })).toBe("nafta");
    expect(fuelFromText("Volkswagen gol g2 1.6 mi (inyección) levanta vidrios eléctricos", { title: "Volkswagen gol g2 1.6 mi (inyección)", year: 1997 })).toBeNull();
    expect(fuelFromText("Peugeot 206 1.9 XRD Full. Diesel, cierre centralizado eléctrico", { title: "Peugeot 206 1.9 XRD Full", year: 2005 })).toBe("diesel");
    expect(fuelFromText("2015 Hyundai Elantra. Asientos eléctricos, techo eléctrico", { title: "2015 Hyundai Elantra", year: 2015 })).toBeNull();
    expect(fuelFromText("BMW X3. Butacas con regulación eléctrica", { title: "BMW X3", year: 2012 })).toBeNull();
    // An old car cannot become electric by saying "100% eléctrico" of its windows.
    expect(fuelFromText("1992 Jaguar XJ6 100% eléctrico todo", { title: "1992 Jaguar XJ6", year: 1992 })).toBeNull();
    // fb-1185847877272541, reported by the owner: the advert states its 1.5 engine.
    expect(fuelFromText("BYD S1 automática. Motor 1.5, vidrios eléctricos, 100% eléctrico el cierre", { title: "BYD S1 automática", year: 2018 })).toBeNull();
    expect(fuelFromText("Chery Tiggo. Auto eléctrico... mentira, nafta 1600 cc", { title: "Chery Tiggo", year: 2019 })).toBe("nafta");
    // Real electric cars still read as such.
    expect(fuelFromText("BYD Dolphin eléctrico", { year: 2023 })).toBe("electrico");
    expect(fuelFromText("Renault Kwid E-Tech 2023. Auto 100% eléctrico, autonomía 298 km", { title: "Renault Kwid E-Tech 2023", year: 2023 })).toBe("electrico");
    expect(fuelFromText("BYD Yuan Plus. Batería de 60,48 kWh", { title: "BYD Yuan Plus", year: 2022 })).toBe("electrico");
    expect(fuelFromText("Toyota Corolla Cross híbrido, vidrios eléctricos", { year: 2022 })).toBe("hibrido");
    expect(fuelFromText("Chevrolet Onix 1.0 Turbo", { year: 2021 })).toBeNull();
  });
  it("parses year and km from primary_attribute", () => {
    expect(parsePrimaryAttribute("2017 | 111111 km", 2027)).toEqual({ year: 2017, km: 111111 });
    expect(parsePrimaryAttribute("2031 | 10 km", 2027)).toEqual({ year: null, km: 10 });
    expect(parsePrimaryAttribute("", 2027)).toEqual({ year: null, km: null });
  });
  it("parses both location formats and the seller type", () => {
    expect(parseCarLocation("{icon_location} Salto, SA • Concesionaria")).toEqual({
      neighborhood: null, department: "Salto", sellerType: "dealer",
    });
    expect(parseCarLocation("{icon_location} Brazo Oriental, MO • Vendedor Particular")).toEqual({
      neighborhood: "Brazo Oriental", department: "Montevideo", sellerType: "private",
    });
    expect(parseCarLocation("Fray Bentos - Río Negro")).toEqual({
      neighborhood: "Fray Bentos", department: "Río Negro", sellerType: null,
    });
    expect(parseCarLocation("Montevideo, MO")).toEqual({ neighborhood: null, department: "Montevideo", sellerType: null });
    expect(parseCarLocation("Treinta Y Tres, TT • Vendedor Particular").department).toBe("Treinta y Tres");
    expect(parseCarLocation("Rivera, RI").department).toBe("Rivera");
    expect(parseCarLocation("Florida, FL").department).toBe("Florida");
    expect(parseCarLocation("Trinidad, FS").department).toBe("Flores");
  });
});

describe("text flags", () => {
  it("catches the damage and plate phrases of the first live run (real fragments)", () => {
    expect(descriptionFlags("Fiat Uno 2016, usado, 140000 km. SIN AIRBAGS POR SINIESTRO. Funciona impecable. El choque fue de atras, no afectó al motor")).toEqual(["damaged"]);
    expect(descriptionFlags("el precio se debe a que NO tiene los airbags y los detalles estéticos que se ven")).toEqual(["damaged"]);
    expect(descriptionFlags("Incluye dos puertas para repararla No tiene airbag de butaca chofer Andando impecable Al día y sin multas,Matrículas entregadas en rivera para no generar deuda")).toEqual(["damaged", "paperwork"]);
    expect(descriptionFlags("Airbags activados, se vende así")).toEqual(["damaged"]);
    expect(descriptionFlags("Vendo sin matrícula, para campo")).toEqual(["paperwork"]);
    // "Debe N" is an amount owed (Facebook, 2026-09-17); "debe ver" or "debe solo la patente del año" is not.
    expect(descriptionFlags("Debe 52 mil pesos con titulos pronto a transferir")).toEqual(["paperwork"]);
    expect(descriptionFlags("Se debe ver, debe solo la patente de lo que va del año")).toEqual([]);
    expect(descriptionFlags("Excelente estado 161.000km Deuda 40mil pesos Servicio recién realizado")).toEqual(["paperwork"]);
    expect(descriptionFlags("Tiene una deuda total de 52000 pesos")).toEqual(["paperwork"]);
    expect(descriptionFlags("Único dueño 36mil km con service oficial Solo libreta Se puede transferir")).toEqual(["paperwork"]);
  });
  it("leaves healthy descriptions alone", () => {
    expect(descriptionFlags("Nunca tuvo choques, airbags originales, service al día")).toEqual([]);
    expect(descriptionFlags("Sin choques ni siniestros. Doble airbag, ABS")).toEqual([]);
    expect(descriptionFlags("Tiene airbags frontales y laterales")).toEqual([]);
    expect(descriptionFlags("Excelente estado Luces Led Estribos Lona cubre caja Cámara marcha atrás Enganche para tráiler")).toEqual([]);
    expect(descriptionFlags("Matrícula al día, patente paga")).toEqual([]);
    expect(descriptionFlags("Sin chapa ni pintura, todo original")).toEqual([]);
    expect(descriptionFlags("Impecable, nada a reparar")).toEqual([]);
    expect(descriptionFlags("Al día sin deudas, deuda 0, patente paga")).toEqual([]);
    expect(descriptionFlags("No tiene deudas ni multas")).toEqual([]);
    // Real title from the harvest: "choco" is a colour, not "chocó".
    expect(descriptionFlags("Camioneta Muy Bien Cuidada, Con Service Al Día Y Color Choco")).toEqual([]);
  });
  it("flags damage but honours negation", () => {
    expect(descriptionFlags("Jac J2 Chocado Entero O Por Partes")).toEqual(["damaged"]);
    expect(descriptionFlags("Nunca fue chocado, sin deudas, impecable")).toEqual([]);
    expect(descriptionFlags("Motor a reparar, se vende como está")).toEqual(["damaged"]);
    expect(descriptionFlags("No tiene deudas. Papeles al día")).toEqual([]);
    expect(descriptionFlags("Recuperado de seguro, todo en regla")).toEqual(["recovered"]);
    expect(descriptionFlags("Vendo peugeot chapa brasilera")).toEqual(["foreign_plate"]);
    expect(descriptionFlags("Matrícula Mercosur, patente paga")).toEqual([]);
    expect(descriptionFlags("Transferencia de leasing")).toEqual(["paperwork"]);
    expect(descriptionFlags("Vendo accidentado para repuestos")).toEqual(["damaged"]);
    expect(descriptionFlags("Nunca fue accidentado, service al día")).toEqual([]);
  });
  it("flags down-payment titles and a second price in the title", () => {
    expect(titleFlags("Topcaruy Usd 5500 Cuotas En Pesos", 10900, "USD")).toEqual(["financing", "price_mismatch"]);
    expect(titleFlags("Geely Coolray Entrega 10 Y Cuot", 21990, "USD")).toEqual(["financing"]);
    expect(titleFlags("Chevrolet Ónix Joy Lt Full 2020 Liquido U$s9900", 10900, "USD")).toEqual(["price_mismatch"]);
    expect(titleFlags("Peugeot 208 Extra Full 1.6 2025 Financio Garzón Automóviles", 16990, "USD")).toEqual([]);
    expect(titleFlags("Renault Kwid 1.0 Sce 66cv Life", 8700, "USD")).toEqual([]);
    expect(titleFlags("Toyota Hilux 2.7 Cd Srv Vvti 4x2 - A3", 19900, "USD")).toEqual([]);
    expect(titleFlags("Chevrolet Onix Ltz 2021 45.000 Kms Entrega Inmediata", 14500, "USD")).toEqual([]);
    expect(titleFlags("Retira Ya Tu Peugeot 208 2019", 12000, "USD")).toEqual([]);
    expect(titleFlags("Baw L7 Eléctrico 2026 Retira U$d 7.990 Y Financia", 12990, "USD")).toEqual(["financing", "price_mismatch"]);
    expect(titleFlags("Anticipo De Usd 5000 Y Financio Hyundai Hb20", 13900, "USD")).toEqual(["financing", "price_mismatch"]);
  });
  it("removes contact data from public text", () => {
    expect(cleanPublicText("Gol 2015 llamar 099 123 456 o mail a@b.com")).toBe("Gol 2015 llamar o mail");
  });
  it("removes URLs and bare domains but leaves plain titles untouched", () => {
    expect(cleanPublicText("Visitar https://www.autosusados.com.uy/oferta para más fotos")).toBe("Visitar para más fotos");
    expect(cleanPublicText("Mas info en www.miconcesionaria.com.uy")).toBe("Mas info en");
    expect(cleanPublicText("Consultas a ventas.com o autos.com.uy")).toBe("Consultas a o");
    expect(cleanPublicText("Peugeot 208 1.6")).toBe("Peugeot 208 1.6");
  });
  it("removes phones in every local format and messaging links", () => {
    expect(cleanPublicText("Vendo auto, llamar al 099.123.456 urgente")).toBe("Vendo auto, llamar al urgente");
    expect(cleanPublicText("Tel (099) 123-456 Pocitos")).toBe("Tel Pocitos");
    expect(cleanPublicText("+598 99 123 456 whatsapp")).toBe("whatsapp");
    expect(cleanPublicText("Fijo 2901 2345")).toBe("Fijo");
    expect(cleanPublicText("Teléfono: 2901 23 45")).toBe("Teléfono:");
    expect(cleanPublicText("Fijo 4 222-33-44")).toBe("Fijo");
    expect(cleanPublicText("Tel. (+598) 2 901 23 45")).toBe("Tel.");
    expect(cleanPublicText("Cel. (094) 44 22 99")).toBe("Cel.");
    expect(cleanPublicText("Escribime wa.me/59899123456 ya")).toBe("Escribime ya");
    expect(cleanPublicText("Info bit.ly/abc123")).toBe("Info");
    expect(cleanPublicText("Autosdelsur.com.uy/oferta-123 Gol")).toBe("Gol");
  });
  it("keeps title idioms, years, prices and km", () => {
    expect(cleanPublicText("Vw Gol 1.6 Full.Com Aire")).toBe("Vw Gol 1.6 Full.Com Aire");
    expect(cleanPublicText("Toyota Hilux 2019 2020 Srv")).toBe("Toyota Hilux 2019 2020 Srv");
    expect(cleanPublicText("Gol Trendline 101cv 111.111 Km")).toBe("Gol Trendline 101cv 111.111 Km");
    expect(cleanPublicText("US$ 12.990 Contado")).toBe("US$ 12.990 Contado");
    // Real titles: the gap before a decimal is the seller's, not ours to close.
    expect(cleanPublicText("Fiat Mobi Like Plus .0 2022")).toBe("Fiat Mobi Like Plus .0 2022");
    expect(cleanPublicText("Eclipse 1992 .1.8 Aspirado")).toBe("Eclipse 1992 .1.8 Aspirado");
  });
});

describe("enrichment", () => {
  const raw: RawCarListing = {
    id: "MLU700355317", source: "mercadolibre", brandId: "b", brand: "Mercedes-Benz", modelId: "m", model: "Clase C",
    title: "Mercedes-benz Clase C 1.8 C200 Avantgarde", year: 2012, km: 150000, price: 16000, currency: "USD",
    transmission: "automatica", fuel: "nafta", neighborhood: "Pocitos", department: "Montevideo", sellerType: "private",
    sellerId: "1", picture: null, pictureCount: 3, permalink: "https://auto.mercadolibre.com.uy/MLU-700355317-x-_JM",
    observedAt: "2026-09-16T10:00:00.000Z",
  };
  it("derives slugs, engine, trim, km quality and USD price", () => {
    const car = enrichCarListing(raw, {
      usdUyu: 40, trims: ["Avantgarde"], firstSeen: "2026-09-10T00:00:00.000Z", lastSeen: raw.observedAt,
      priceHistory: [], detail: null,
    });
    expect(car).toMatchObject({
      key: "ml-MLU700355317", brandSlug: "mercedes-benz", modelSlug: "clase-c", marketSlug: "mercedes-benz-clase-c",
      engine: "1.8", trim: "avantgarde", trimLabel: "Avantgarde", kmQuality: "ok", priceUsd: 16000, priceConverted: false,
      flags: [], priceDrop: null,
    });
    expect(slugify("Citroën C3 Aircross")).toBe("citroen-c3-aircross");
  });
  // MLU700552753: listed at the down payment, the real price in the description.
  it("prices the car at the cash price its description states, and keeps the listed number aside", () => {
    const detail = {
      readAt: raw.observedAt, price: 8990, currency: "USD" as const, active: true, brand: "Hyundai", model: "HB20", year: 2023,
      km: 30000, version: null, engineText: null, sellerName: null, bodyType: null, color: null, doors: null, flags: [],
      description: "US$12990 Contado\nUS$8990 y cuotas\nHyundai New hb20\n1.0 nafta",
    };
    const car = enrichCarListing({ ...raw, title: "Hyundai Hb20 1.0 Comfort Mt", price: 8990 }, {
      usdUyu: 40, trims: [], firstSeen: raw.observedAt, lastSeen: raw.observedAt, detail,
      priceHistory: [
        { price: 9990, currency: "USD", observedAt: "2026-09-01T00:00:00.000Z" },
        { price: 8990, currency: "USD", observedAt: raw.observedAt },
      ],
    });
    expect(car).toMatchObject({ price: 12990, listedPrice: 8990, priceUsd: 12990, flags: [] });
    // A smaller down payment is not a cheaper car.
    expect(car.priceDrop).toBeNull();
  });
  it("marks a listed down payment with no stated cash price as financing", () => {
    const detail = {
      readAt: raw.observedAt, price: 5000, currency: "USD" as const, active: true, brand: "Chevrolet", model: "Onix", year: 2019,
      km: 90000, version: null, engineText: null, sellerName: null, bodyType: null, color: null, doors: null, flags: [],
      description: "Retirá con U$S 5.000 y el saldo en cuotas a sola firma",
    };
    const car = enrichCarListing({ ...raw, price: 5000 }, {
      usdUyu: 40, trims: [], firstSeen: raw.observedAt, lastSeen: raw.observedAt, priceHistory: [], detail,
    });
    expect(car).toMatchObject({ price: 5000, listedPrice: null, flags: ["financing"] });
  });
  it("a title that states the cash price is not a second, mismatching price", () => {
    const car = enrichCarListing({ ...raw, title: "Onix 2019 U$S 12.990 contado", price: 6500 }, {
      usdUyu: 40, trims: [], firstSeen: raw.observedAt, lastSeen: raw.observedAt, priceHistory: [], detail: null,
    });
    expect(car).toMatchObject({ price: 12990, listedPrice: 6500, flags: [] });
  });
  // ml-MLU698009091: the km field said 216, the description "Kilometros: 216.000".
  it("takes the km from the description when the source's field is missing or a placeholder", () => {
    const detail = {
      readAt: raw.observedAt, price: 9000, currency: "USD" as const, active: true, brand: "Volkswagen", model: "Bora", year: 2010,
      km: 216, version: null, engineText: null, sellerName: null, bodyType: null, color: null, doors: null, flags: [],
      description: "* Transmision: manual de 5ta * Kilometros: 216.000 * Consumo medio: 10 km/lt",
    };
    const context = { usdUyu: 40, trims: [], firstSeen: raw.observedAt, lastSeen: raw.observedAt, priceHistory: [], detail };
    expect(enrichCarListing({ ...raw, km: 216 }, context)).toMatchObject({ km: 216_000, kmQuality: "ok" });
    expect(enrichCarListing({ ...raw, km: null }, context)).toMatchObject({ km: 216_000, kmQuality: "ok" });
    // A real field is never overridden by the text.
    expect(enrichCarListing({ ...raw, km: 214_500 }, context)).toMatchObject({ km: 214_500, kmQuality: "ok" });
    // Nothing usable in the text leaves the field as it was.
    const silent = { ...context, detail: { ...detail, description: "Consumo medio: 10 km/lt" } };
    expect(enrichCarListing({ ...raw, km: 216 }, silent)).toMatchObject({ km: 216, kmQuality: "placeholder" });
  });
  it("converts pesos with the cycle rate and marks it", () => {
    const car = enrichCarListing({ ...raw, price: 1115000, currency: "UYU" }, {
      usdUyu: 40, trims: [], firstSeen: raw.observedAt, lastSeen: raw.observedAt, priceHistory: [], detail: null,
    });
    expect(car.priceUsd).toBe(27875);
    expect(car.priceConverted).toBe(true);
  });
  it("reports a price drop only against the previous observed price", () => {
    expect(priceDropOf(raw, [
      { price: 17500, currency: "USD", observedAt: "2026-09-01T00:00:00.000Z" },
      { price: 16000, currency: "USD", observedAt: "2026-09-12T00:00:00.000Z" },
    ])).toEqual({ from: 17500, currency: "USD", since: "2026-09-12T00:00:00.000Z" });
    expect(priceDropOf(raw, [{ price: 16000, currency: "USD", observedAt: "2026-09-12T00:00:00.000Z" }])).toBeNull();
    expect(priceDropOf(raw, [
      { price: 15000, currency: "USD", observedAt: "2026-09-01T00:00:00.000Z" },
      { price: 16000, currency: "USD", observedAt: "2026-09-12T00:00:00.000Z" },
    ])).toBeNull();
  });
});

describe("quantile", () => {
  it("interpolates linearly", () => {
    expect(quantile([10, 20, 30, 40], 0.5)).toBe(25);
    expect(quantile([40, 10, 30, 20], 0.25)).toBe(17.5);
    expect(Number.isNaN(quantile([], 0.5))).toBe(true);
  });
});
