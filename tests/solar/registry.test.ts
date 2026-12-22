import { describe, expect, it } from "vitest";
import { EQUIPAR_STORE_KEYS } from "../../classes/equipar/budget";
import { categoryFor, variantFor } from "../../classes/equipar/classify";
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
    // Read on 2026-12-22, in the first dry run with MercadoLibre.
    "Inversor Convertidor De Corriente 12v A 220v 4000w Ph Ventas",
    "Inversor De Corriente Coche De 1000 W, Convertidor De C...",
    "Inversor De Corriente Vehículos De 1500w, Inversor De ...",
    "Inversor De Onda Sinusoidal Pura De 1100 W Cc 12 V Ca 1...",
    "Inversor Grid Tie Y&h 1400w Mppt Sine Wave Dc16-28v A Ac90-1",
    "Panel Led Solar 330w Genérico",
    "Kit Laboratorio Fotovoltaico Censolar Pv Sun + Software Uned",
    "520015 Kit De Panel Solar Panel De 5 Vatios Abridores D...",
    "Kit De Panel Solar Monocristalino Ghost Controls De 30 ...",
  ])("no entra: %s", (title) => {
    expect(placeOf(title)).toBeNull();
  });

  it.each([
    ["INVERSOR OFF SOROTEC REVO VM II 48V 5500W", "bateria"],
    ["INVERSOR MPPT 3000VA 24V 60A ONDA PURA", "bateria"],
    ["Inversor Must  1000 W Pv18-1012 12v", "bateria"],
    ["Inversor Solar 3 Kw On Grid", "ongrid"],
    ["Inversor Growatt Min 5000tl-x2", "ongrid"],
    ["Inversor On Grid 5kw 2 Mppt", "ongrid"],
    ["Inversor 2000W 12Vcc UNITECH 220Vca Sinusoidal Puro", "de-bateria"],
    ["Inversor Onda Pura UNITECH 1500W 12V a 230V", "de-bateria"],
    ["Inversor 12 Volt 2000 Watt Onda Sinusoidal Pura", "de-bateria"],
    ["Inversor Monofásico Growatt 3 kW", "sin-dato"],
  ])("el inversor «%s» es de tipo %s", (title, variant) => {
    const category = categoryFor(title, "", SOLAR_CATEGORIES);
    expect(category?.key).toBe("solar-inversor");
    expect(variantFor(category!, title).key).toBe(variant);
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
