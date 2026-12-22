import { describe, expect, it } from "vitest";
import { EQUIPAR_STORE_KEYS } from "../../classes/equipar/budget";
import { categoryFor } from "../../classes/equipar/classify";
import { EQUIPAR_CATEGORIES } from "../../classes/equipar/registry";
import { RETAIL_STORES } from "../../classes/retail/stores";
import { SOLAR_CATEGORIES, SOLAR_STORE_KEYS } from "../../classes/solar/registry";

/** Every title here was read on 2026-12-21 from MercadoLibre or from one of the seven shops. */
const placeOf = (title: string): string | null =>
  categoryFor(title, "", SOLAR_CATEGORIES)?.key ?? null;

describe("equipos solares: qué aviso entra en cada tipo", () => {
  it.each([
    ["Sistema Solar Fotovoltaico Instalado 5 Kwp On Grid", "solar-instalado"],
    ["Kit Solar On Grid 3 Kw Con Paneles Growatt", "solar-kit"],
    ["Panel Solar 550w Monocristalino", "solar-panel"],
    ["Inversor Solar Growatt Min 6000tl-x On Grid", "solar-inversor"],
    ["Growatt Off Grid Spf 3000w", "solar-inversor"],
    ["Batería de Litio LiFePO4 48V 100Ah", "solar-bateria"],
    ["Batería Gel Solar 12V 200Ah Ciclo Profundo", "solar-bateria"],
    ["Batería 12V 200Ah AGM", "solar-bateria"],
  ])("%s → %s", (title, key) => {
    expect(placeOf(title)).toBe(key);
  });

  it.each([
    "Bomba Solar Sumergible 24v Para Pozo",
    "Reflector Led Solar 100w Con Panel Solar",
    "Foco Solar Exterior Jardín",
    "Power Bank Solar 20000mah",
    "Cargador Solar Portátil Plegable 21w",
    "Regulador De Carga Solar 30a Pwm",
    "Soporte Para Panel Solar Techo Chapa",
    "Cable Solar 6mm Rojo Por Metro",
    "Kit Solar Camping 12v Motorhome",
    "Inversor De Corriente 12v A 110v 2000w",
    "Batería De Auto 12v 65ah",
    "Alquiler De Panel Solar Para Eventos",
  ])("no entra: %s", (title) => {
    expect(placeOf(title)).toBeNull();
  });

  it("un kit dice «con instalación» sólo si el aviso lo dice", () => {
    expect(placeOf("Kit Solar Fotovoltaico 5 Kw On Grid")).toBe("solar-kit");
    expect(placeOf("Kit Solar Fotovoltaico 5 Kw On Grid Instalado")).toBe("solar-instalado");
  });
});

describe("el registro no toca al resto", () => {
  it("ninguna categoría solar está en equipar ni abre Facebook", () => {
    const equipar = new Set(EQUIPAR_CATEGORIES.map((category) => category.key));
    for (const category of SOLAR_CATEGORIES) {
      expect(equipar.has(category.key), category.key).toBe(false);
      expect(category.fbQueries, category.key).toEqual([]);
      expect(category.room).toBe("solar");
    }
  });

  it("sus tiendas existen, están activas y no se cuelan en equipar", () => {
    const enabled = new Set(RETAIL_STORES.filter((store) => store.enabled).map((store) => store.key));
    for (const key of SOLAR_STORE_KEYS) {
      expect(enabled.has(key), key).toBe(true);
      expect(EQUIPAR_STORE_KEYS, key).not.toContain(key);
    }
  });
});
