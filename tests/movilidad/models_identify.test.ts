import { describe, expect, it } from "vitest";
import {
  identifyModel,
  mlCatalogId,
  unifyByCatalog,
  type IdentifyInput,
  type ModelIdentity,
} from "../../classes/movilidad/models/identify";
import { brandFromTitle } from "../../classes/movilidad/specs/brands";

const ml = (title: string, brand: string | null, fichaModel: string | null = null): IdentifyInput => ({
  title,
  brand,
  brandKey: brand ? brand.toLowerCase().replace(/[^a-z0-9]+/g, "-") : null,
  fichaModel,
  source: "mercadolibre",
});
const key = (input: IdentifyInput) => identifyModel(input)?.key ?? null;

// Títulos reales de movilidadlistings, medidos el 2026-11-04 sobre los 774 avisos vivos.
describe("identifyModel", () => {
  it("lee el modelo que sigue a la marca y corta en la primera medida", () => {
    expect(key(ml("Monopatin Scooter Electrico Xiaomi 6 Pro 25 Km/h 1000w 70 Km Autonomía Negro", "Xiaomi"))).toBe(
      "xiaomi-6-pro"
    );
    expect(key(ml("Scooter Eléctrico Xiaomi 6 Lite 25km/h 300W", "Xiaomi"))).toBe("xiaomi-6-lite");
    expect(key(ml("Monopatín Eléctrico Xiaomi Electric Scooter 6 Lite 25 Kmh -", "Xiaomi"))).toBe("xiaomi-6-lite");
  });

  it("saltea la marca repetida y las palabras genéricas antes del modelo", () => {
    expect(key(ml("Xiaomi Monopatin Xiaomi Electric Scooter 6", "Xiaomi"))).toBe("xiaomi-6");
    expect(key(ml("Xiaomi Monopatín Eléctrico Modelo 5 Color Negro", "Xiaomi"))).toBe("xiaomi-5");
    expect(key(ml("Monopatín Eléctrico Electric Xiaomi Scooter 5 Pro 25km/h", "Xiaomi"))).toBe("xiaomi-5-pro");
  });

  it("nunca une dos modelos que comparten prefijo", () => {
    const keys = [
      key(ml("Monopatin Xiaomi Electric Scooter 6", "Xiaomi")),
      key(ml("Monopatin Electrico Xiaomi Electric Scooter 6 Lite Negro", "Xiaomi")),
      key(ml("Monopatin Scooter Electrico Xiaomi 6 Pro Negro", "Xiaomi")),
      key(ml("Monopatín Eléctrico Atom Tenacity Plegable 100kg 30km/h", "Atom")),
      key(ml("Monopatín Eléctrico Atom Tenacity Pro Plegable 40kmh", "Atom")),
      key(ml("Scooter Monopatín Eléctrico MISTYLE T1 350W Autonomía 25Km", "Mistyle")),
      key(ml("Monopatín Eléctrico Mistyle T1 Max 500w 25 Km/h", "Mistyle")),
    ];
    expect(keys).toEqual([
      "xiaomi-6",
      "xiaomi-6-lite",
      "xiaomi-6-pro",
      "atom-tenacity",
      "atom-tenacity-pro",
      "mistyle-t1",
      "mistyle-t1-max",
    ]);
  });

  it("parte el sufijo de gama pegado y el guion, así 'E9pro' y 'E9 Pro' son el mismo", () => {
    expect(key(ml("Monopatin Electrico Luxor E9pro 350w 25 Km/h Negro", "Luxor"))).toBe("luxor-e9-pro");
    expect(key(ml("Luxor Plegable E9pro 25", "Luxor"))).toBe("luxor-e9-pro");
    expect(key(ml("Monopatín Eléctrico Atom Habit-pro 500w Max. 25 Km/h 25 Km", "Atom"))).toBe("atom-habit-pro");
    expect(key(ml("Monopatín Eléctrico Atom Kaizen Pro Plegable 120kg 50km/h", "Atom"))).toBe("atom-kaizen-pro");
  });

  it("la versión de región no es otro modelo", () => {
    expect(key(ml("Xiaomi Electric Scooter 5 Pro Us Color Negro", "Xiaomi"))).toBe("xiaomi-5-pro");
  });

  it("un número pelado después de un código es ruido del título, no parte del modelo", () => {
    expect(key(ml("Monopatin Electrico Like Sgx3 10 Plegable", "Like", null))).toBe("like-sgx3");
  });

  it("una marca desconocida que el título no nombra es el vendedor, no la marca: sin modelo", () => {
    expect(key(ml("Monopatin Electrico Sgx3 10 Plegable 500w 48v 45kmh Dimm", "Like Latam", "sgx3"))).toBe(null);
  });

  it("usa el modelo de la ficha cuando el título no trae ninguno", () => {
    expect(key(ml("Monopatín Eléctrico Enxuta 350w 30 Km/h Autonomia 20km", "Enxuta", "MEENX551N"))).toBe(
      "enxuta-meenx551n"
    );
    expect(key(ml("Monopatín Patinete Eléctrico 150w Iluminación Colorida", "Gyroor", "H31"))).toBe("gyroor-h31");
    expect(key(ml("Monopatín Eléctrico Xiaomimi Electric Scooter 5 Plegable", "Xiaomi", "Electric Scooter 5"))).toBe(
      "xiaomi-5"
    );
  });

  it("un usado se identifica por su título: la ficha que llena el particular no le pone modelo", () => {
    // Reportado por la tienda el 19/12/2026: este aviso usado, de otra bici, bajaba la autonomía de la F500.
    const used = (title: string, fichaModel: string): IdentifyInput => ({
      ...ml(title, "Snake", fichaModel),
      category: "bicicleta-electrica",
      condition: "used",
    });
    expect(key(used("Bicicleta Eléctrica Plegable", "F500"))).toBe(null);
    expect(key(used("Bicicleta Electrica Snake F500 2027 Usada", "F500"))).toBe("snake-f500");
    expect(key({ ...used("Bicicleta Eléctrica Plegable", "F500"), condition: "new" })).toBe("snake-f500");
  });

  it("la ficha limpia el ruido del título, pero nunca le saca la gama", () => {
    expect(key(ml("Monopatin Electrico Enxuta 45 Meenx552n Negro Mate Plegable", "Enxuta", "MEENX552N"))).toBe(
      "enxuta-meenx552n"
    );
    expect(key(ml("Monopatin Electrico Plegable Proove Urban Circuit 35km/h Dimm", "Proove", "Urban"))).toBe(
      "proove-urban"
    );
    expect(key(ml("Monopatin Scooter Electrico Xiaomi 6 Pro Negro", "Xiaomi", "Electric Scooter 6"))).toBe(
      "xiaomi-6-pro"
    );
  });

  it("sin marca, con marca que no está en el título y no es conocida, o desde Facebook: sin modelo", () => {
    expect(key(ml("Monopatín Eléctrico 250w Con 3 Modos Y Velocidad 25 Km/h", null, "universal"))).toBe(null);
    expect(key(ml("Monopatín Eléctrico para Adulto Premium Metal Reforzado 30km", "Link Sport", "eléctrico"))).toBe(
      null
    );
    expect(key({ ...ml("Monopatin Xiaomi 6 Pro", "Xiaomi"), source: "facebook" })).toBe(null);
  });

  it("la generación se escribe de cuatro formas y es un solo modelo (medido 4/11)", () => {
    const gen = [
      "Monopatín Xiaomi Mi Electric Scooter 4 Lite Gen2 25km/h",
      "Monopatín Eléctrico Xiaomi 4 Lite 2nd Plegable Carga 100kg",
      "Monopatín Eléctrico Xiaomi Electric Scooter 4 Lite 2da Gen",
      "Xiaomi Electric Scooter 4 Lite Gen 2 Negro",
    ].map((title) => key(ml(title, "Xiaomi")));
    expect(new Set(gen)).toEqual(new Set(["xiaomi-4-lite-gen2"]));
    expect(key(ml("Monopatín Eléctrico Xiaomi Electric Scooter 4 Lite Plegable", "Xiaomi"))).toBe("xiaomi-4-lite");
  });

  it("'2.0' es la versión del modelo, '8.5' es la rueda", () => {
    expect(key(ml("Monopatin Eléctrico S-pro Move 2.0 Rodado 10 600w 37km", "S-Pro"))).toBe("s-pro-move-2");
    expect(key(ml("Monopatin Eléctrico S-pro Move Rodado 10 600w 30km", "S-Pro"))).toBe("s-pro-move");
    expect(key(ml("Monopatin Electrico Scooter Gogreen Chill 8.5 30km/h", "Gogreen"))).toBe("gogreen-chill");
  });

  it("'rodado' y los accesorios no son parte del modelo", () => {
    expect(key(ml("Monopatin Electrico Enxuta Meenx552n Rodado 10", "Enxuta"))).toBe("enxuta-meenx552n");
    expect(key(ml("Monopatin Xiaomi Timbre Original", "Xiaomi"))).toBe(null);
  });

  it("nombra el modelo como lo vende la marca", () => {
    const six = identifyModel(ml("Monopatin Scooter Electrico Xiaomi 6 Pro Negro", "Xiaomi"))!;
    expect(six.label).toBe("Electric Scooter 6 Pro");
    expect(identifyModel(ml("Mistyle ME1000 1300W", "Mistyle"))!.label).toBe("ME1000");
    expect(identifyModel(ml("Atom Kaizen Pro Plegable", "Atom"))!.label).toBe("Kaizen Pro");
    expect(identifyModel(ml("Xiaomi 4 Lite Gen2", "Xiaomi"))!.label).toBe("Electric Scooter 4 Lite Gen 2");
  });
});

describe("marcas medidas el 4/11", () => {
  it("reconoce Proove, Maxwheel y Mirrend", () => {
    expect(brandFromTitle("Monopatín Eléctrico Proove City Pulse 350w")).toBe("Proove");
    expect(brandFromTitle("Monopatín Electrico Maxwheel D2pro 40/60 Km")).toBe("Maxwheel");
    expect(brandFromTitle("Scooter Electrico Barato Mirrend E01 150w")).toBe("Mirrend");
  });
});

describe("mlCatalogId y unifyByCatalog", () => {
  const id = (k: string): ModelIdentity => ({ brandKey: "xiaomi", brandLabel: "Xiaomi", tokens: [], key: k, label: k });

  it("lee el id de catálogo sólo de /p/", () => {
    expect(mlCatalogId("https://www.mercadolibre.com.uy/scooter/p/MLU35709336#x")).toBe("MLU35709336");
    expect(mlCatalogId("https://www.mercadolibre.com.uy/scooter/up/MLUU3740163485")).toBe(null);
  });

  it("los avisos del mismo producto de catálogo toman el modelo mayoritario", () => {
    const rows = unifyByCatalog([
      { url: "https://x/p/MLU1", identity: id("xiaomi-6-pro") },
      { url: "https://x/p/MLU1", identity: id("xiaomi-6-pro") },
      { url: "https://x/p/MLU1", identity: id("xiaomi-6") },
      { url: "https://x/p/MLU1", identity: null },
      { url: "https://x/up/MLUU2", identity: null },
    ]);
    expect(rows.map((row) => row.identity?.key ?? null)).toEqual([
      "xiaomi-6-pro",
      "xiaomi-6-pro",
      "xiaomi-6-pro",
      "xiaomi-6-pro",
      null,
    ]);
  });
});

describe("revisión final de rama (4/11)", () => {
  const raw = (title: string, brand: string, brandKey: string, fichaModel: string | null = null): IdentifyInput => ({
    title,
    brand,
    brandKey,
    fichaModel,
    source: "store",
  });

  it("la clave es un slug aunque la marca guardada traiga espacios o apóstrofo", () => {
    expect(key(raw("Monopatín Segway Ninebot Max G2", "Segway Ninebot", "segway ninebot"))).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)+$/);
    expect(key(raw("Monopatín K'NEX Speedy 350w", "K'NEX", "k'nex"))).toBe("knex-speedy");
  });

  it("Segway/Ninebot: el alias de la marca no es modelo, y G30 no se une con G2", () => {
    expect(key(ml("Segway Ninebot Kickscooter Max G30", "Segway"))).toBe("segway-max-g30");
    expect(key(ml("Segway Ninebot Kickscooter Max G2", "Segway"))).toBe("segway-max-g2");
    expect(key(ml("Ninebot Max G30 Segway", "Segway"))).toBe("segway-max-g30");
  });

  it("G30 LP es otro modelo que el G30, y si el nombre sigue más allá del tope no se trunca", () => {
    expect(key(ml("Segway Ninebot Max G30 LP Negro", "Segway"))).toBe("segway-max-g30-lp");
    expect(key(ml("Monopatin Kugoo Kirin M4 Pro Max Negro", "Kugoo"))).toBe(null);
  });

  it("la marca se nombra como la vende el fabricante, no como la escribió la tienda", () => {
    expect(identifyModel(raw("XIAOMI Electric Scooter 6 Pro", "XIAOMI", "xiaomi"))!.brandLabel).toBe("Xiaomi");
  });

  it("la ficha nunca le saca la generación ni el número al título", () => {
    expect(key(ml("Xiaomi 4 Lite Gen2", "Xiaomi", "Electric Scooter 4 Lite"))).toBe("xiaomi-4-lite-gen2");
    expect(key(ml("Monopatin Atom Tenacity 2 Plegable", "Atom", "Tenacity"))).toBe("atom-tenacity-2");
  });

  it("las palabras de venta y 'pulg'/'kms' no son modelo", () => {
    expect(key(ml("Monopatin Xiaomi 6 Lite Entrega Inmediata", "Xiaomi"))).toBe("xiaomi-6-lite");
    expect(key(ml("Monopatin Atom Tenacity 10 Pulg", "Atom"))).toBe("atom-tenacity");
    expect(key(ml("Monopatin Atom Kaizen Pro 50 Kms", "Atom"))).toBe("atom-kaizen-pro");
  });

  it("un empate en el catálogo de ML no elige: cada aviso conserva el suyo", () => {
    const id = (k: string): ModelIdentity => ({ brandKey: "xiaomi", brandLabel: "Xiaomi", tokens: [], key: k, label: k });
    const rows = unifyByCatalog([
      { url: "https://x/p/MLU9", identity: id("xiaomi-6") },
      { url: "https://x/p/MLU9", identity: id("xiaomi-6-pro") },
      { url: "https://x/p/MLU9", identity: null },
    ]);
    expect(rows.map((row) => row.identity?.key ?? null)).toEqual(["xiaomi-6", "xiaomi-6-pro", null]);
  });
});

// Bicicletas: títulos reales de movilidadlistings, medidos el 4/11/2026 sobre los 441 avisos de bici
// que quedan después de sacar los accesorios.
describe("identifyModel en bicicleta", () => {
  const bike = (title: string, fichaModel: string | null = null): string | null => {
    const brand = brandFromTitle(title, "bicicleta-electrica");
    return (
      identifyModel({
        title,
        brand,
        brandKey: brand ? brand.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-") : null,
        fichaModel,
        source: "mercadolibre",
        category: "bicicleta-electrica",
      })?.key ?? null
    );
  };

  it("el rodado antes del código no es el modelo, y el de después lo cierra", () => {
    expect(bike("Bicicleta Electrica Gyroor 20 Eb033 Premium Tx")).toBe("gyroor-eb033");
    expect(bike("Bicicleta Eléctrica Plegable Rodado 20 Gyroor Eb033 Gris")).toBe("gyroor-eb033");
    expect(bike("Bicicleta Eléctrica Gyroor Eb021 R20 En Aluminio Y Plegable Color Negro")).toBe("gyroor-eb021");
    expect(bike("Bicicleta Eléctrica Plegable Gyroor R14 C3 Adultos Circuit")).toBe("gyroor-c3");
    expect(bike("Bicicleta Eléctrica Gyroor 14 Pulgadas C3-14")).toBe("gyroor-c3");
  });

  it('"Eb-041" y "EB041" son el mismo código; "27,5" es un rodado', () => {
    expect(bike("Bicicleta Electrica Gyroor 27.5 Eb-041 Dorado")).toBe("gyroor-eb041");
    expect(bike("Bicicleta Eléctrica Gyroor EB041 27.5'' 48V Dorada Freno Disco Shimano")).toBe("gyroor-eb041");
    expect(bike("Bicicleta Eléctrica Gyroor Eb041 500 W 27,5 Dorada")).toBe("gyroor-eb041");
    expect(bike("Bicicleta Electrica Gyroor 27.5 Cd-2614 Plateada")).toBe("gyroor-cd2614");
  });

  it("un número en el medio sigue siendo parte del nombre: Air 20 y Air 28 no se juntan", () => {
    expect(bike("Ado Air 28 Lite Bicicleta Electrica Urbana Rodado 28")).toBe("ado-air-28-lite");
    expect(bike("Ado Air 20 Pro Bicicleta Electrica Plegable")).toBe("ado-air-20-pro");
  });

  it("la tienda y Mercado Libre caen en el mismo modelo", () => {
    expect(bike("Bicicleta Eléctrica S PRO e Clipper")).toBe("s-pro-clipper");
    expect(bike("Bicicleta Eléctrica Plegable S-pro E-clipper Rodado 20")).toBe("s-pro-clipper");
    expect(bike("Bicicleta Eléctrica S PRO e Strada DLX")).toBe("s-pro-strada-dlx");
    expect(bike("Bicicleta Eléctrica De Paseo S-pro E-strada Rodado 26 Gris")).toBe("s-pro-strada");
  });

  it("Bosch, Shimano y las palabras de bici no nombran un modelo", () => {
    expect(bike("Bicicleta Eléctrica Tern Quick Haul P9 / Bosch / Urban Bikes")).toBe("tern-quick-haul-p9");
    expect(bike("Bicicleta Eléctrica Tern Hsd P9 Bosch 500 / Urban Bikes")).toBe("tern-hsd-p9");
    expect(bike("Bicicleta Electrica Gogreen Compact Plegable Rod 20 250w 36v")).toBe("gogreen-compact");
  });

  it('"Trinx Swft Zip S" es una Swft, y el nombre del vendedor al final no es parte del modelo', () => {
    expect(bike("Bicicleta Eléctrica Trinx Swft Zip S Mmsports")).toBe("swft-zip-s");
    expect(bike("Bicicleta Eléctrica Swft Zip S")).toBe("swft-zip-s");
  });

  it("sin el perfil de bici, el monopatín se identifica igual que antes", () => {
    expect(key(ml("Monopatin Electrico Luxor E9 Pro 350w", "Luxor"))).toBe("luxor-e9-pro");
  });
});

describe("identifyModel en bicicleta: lo que mostró la vista previa con datos reales (4/11/2026)", () => {
  const bike = (title: string): string | null => {
    const brand = brandFromTitle(title, "bicicleta-electrica");
    return (
      identifyModel({
        title,
        brand,
        brandKey: brand ? brand.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-") : null,
        fichaModel: null,
        source: "mercadolibre",
        category: "bicicleta-electrica",
      })?.key ?? null
    );
  };
  it('"Rodado20" pegado cierra el modelo como "R20"', () => {
    expect(bike("Bicicleta Eléctrica Wheele Manhattan Flex Rodado20 Negra")).toBe("wheele-manhattan-flex");
  });
  it('"Electro" no es parte del nombre', () => {
    expect(bike("Bicicleta Eléctrica S-pro Carrot Electro")).toBe("s-pro-carrot");
  });
});

describe("marca de bici: 'Shimano Nexus' es el buje, no la marca (revisión de rama, 4/11/2026)", () => {
  it("no lee Nexus detrás de Shimano, sí sola", () => {
    expect(brandFromTitle("Bicicleta Electrica Shimano Nexus 7 Velocidades", "bicicleta-electrica")).toBeNull();
    expect(brandFromTitle("Bicicleta Electrica Nexus Xc920 R28", "bicicleta-electrica")).toBe("Nexus");
  });
});
