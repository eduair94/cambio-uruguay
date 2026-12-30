import { describe, expect, it } from "vitest";
import { tecnologiaBrand, tecnologiaModel, tecnologiaSpecs } from "../../classes/tecnologia/models";

// Real titles of the dry run of 29/12/2026. A title that names no model it knows has none.
describe("tecnología: the model a title names", () => {
  it.each([
    ["consola", "Sony Playstation 5 Pro 2tb Color Blanco Ps5 Oficial", "PlayStation 5 Pro"],
    ["consola", "Sony Playstation 4 Slim 1tb Con Fc 26 Y Juegos (Reacondicionado)", "PlayStation 4 Slim"],
    ["consola", "Playsation 5 Slim 1tb Con Lector Y Funda Tipo 30 Aniversario", "PlayStation 5 Slim"],
    ["consola", "Nintendo Switch Oled 64gb Standard - Cover Company", "Nintendo Switch OLED"],
    ["consola", "Nintendo Switch 2", "Nintendo Switch 2"],
    ["tablet", "iPad air De 13 pulgadas Wi-fi 256 gb - Gris Espacial (m4)", "iPad Air"],
    ["tablet", "Tablet Samsung X400 Tab S10 Lite 6+128gb 11 Gris 2025 Lapiz", "Galaxy Tab S10 Lite"],
    ["tablet", "Tablet Redmi Pad 2 Xiaomi 11 pulgadas 4gb 256gb 8mp+5mp", "Redmi Pad 2"],
    ["monitor", "Monitor Dell P2725de 27 Pulgadas Qhd Ips 100hz Usb-c Hub", "Dell P2725DE"],
    ["smartwatch", "Apple Watch Se 2a Gen 40mm Gps Starlight Aluminio", "Apple Watch SE 2"],
    ["smartwatch", "Reloj inteligente Samsung Galaxy Watch9 de 44 mm BT, Galaxy Ai, negro", "Galaxy Watch 9"],
    ["smartwatch", "Reloj GPS Garmin Forerunner 170 Music negro y amarillo", "Garmin Forerunner 170"],
    ["ereader", "Lector Digital Amazon Kindle Scribe Colorsoft 32gb Pantalla", "Kindle Scribe Colorsoft"],
    ["proyector", "Proyector Mini Viewsonic Value Pa503s 4000lm Blanco/gris", "ViewSonic PA503S"],
    ["cuatriciclo", "Honda Trx 420 Fe 4x4 2025 0km", "Honda TRX 420"],
    ["cuatriciclo", "Nuevo Cfmoto Uforce 1000 Pro 100% Financiado Sin Intereses", "CFMoto UForce 1000"],
    ["cuatriciclo", "Can Am Outlander Max Dps 700", "Can-Am Outlander 700"],
    ["cuatriciclo", "Cuatriciclo Can-Am Outlander 570", "Can-Am Outlander 570"],
    ["cuatriciclo", "Cuatriciclo Kymco Mxu 700i Le Eps", "Kymco MXU 700"],
    ["cuatriciclo", "Cuatri Verado Racing 250", "Verado Racing 250"],
  ])("%s: %s → %s", (category, title, label) => {
    expect(tecnologiaModel(category, title)?.label).toBe(label);
  });

  it("names none when the title does not", () => {
    expect(tecnologiaModel("monitor", "Monitor Gaming LG Ultragear Curvo 34")).toBeNull();
    expect(tecnologiaBrand("monitor", "Monitor Gaming LG Ultragear Curvo 34")).toBe("LG");
    expect(tecnologiaModel("tablet", "Tablet Intouch Casi Nueva")).toBeNull();
    expect(tecnologiaModel("proyector", "Proyector Portátil Con Poquisimo Uso")).toBeNull();
  });

  it("keeps the key fit for a URL", () => {
    expect(tecnologiaModel("tablet", "Samsung Galaxy Tab A11+ 128gb")?.key).toBe("galaxy-tab-a11-plus");
  });
});

describe("tecnología: what a title says of the machine", () => {
  it.each([
    ["tablet", "iPad Pro 11 Chip M5 Wifi 256gb 12mp Video 4k Negro Espacial", { pulgadas: 11, almacenamientoGb: 256 }],
    ["monitor", "Monitor Curvo Gamer Gawfolk Gfty985 34 Pulgadas Uwqhd 240hz", { pulgadas: 34, resolucion: "qhd", hz: 240, modosPantalla: { qhd: 240 }, curvo: true }],
    ["monitor", "Monitor MSI PRO MAX 241PHW E14 23.8″ 1080p 144Hz IPS", { pulgadas: 23.8, resolucion: "fhd", hz: 144, modosPantalla: { fhd: 144 }, panel: "ips" }],
    ["consola", "Sony Playstation 3 Slim 320 Gb, Color Estándar, Negro", { almacenamientoGb: 320 }],
    ["ereader", "Lector Electrónico Amazon Kindle 2024 16gb Wi-fi Negro", { almacenamientoGb: 16 }],
    ["cuatriciclo", "Kawasaki Kvf 300 271 Cc. 2018 Impecable! - Alta Gama", { cc: 271 }],
    ["cuatriciclo", "Can Am Outlander 500", { cc: 500 }],
    ["cuatriciclo", "Yumbo 4track 125t - 100% Financiado - Tomamos Tu Usado", { cc: 125 }],
  ])("%s: %s", (category, title, specs) => {
    expect(tecnologiaSpecs(category, title)).toEqual(specs);
  });

  it("says nothing it was not told", () => {
    expect(tecnologiaSpecs("consola", "Nintendo Switch 2")).toBeNull();
    expect(tecnologiaSpecs("proyector", "Proyector Epson 4k")).toBeNull();
    // A Mule 610 has 401 cc; the 2009 is a year.
    expect(tecnologiaSpecs("cuatriciclo", "Kawasaki Mule 610 4x4 100% Financiado Sin Interés")).toBeNull();
    expect(tecnologiaSpecs("cuatriciclo", "Honda Reccon 2009")).toBeNull();
    expect(tecnologiaBrand("cuatriciclo", "Arctic Cat Wildcat 1000 4x4 No Can Am Cfmoto Kawasaki")).toBe("Arctic Cat");
  });
});

describe("monitores: frecuencia por modo", () => {
  it.each([
    ["Monitor Gamer Msi Mag 275upd E14 27 Uhd 144hz Fhd 288hz Ips Negro", { "4k": 144, fhd: 288 }],
    ["Monitor Gigabyte 27 M27up 4k 160hz Fhd 320hz Dual Mode", { "4k": 160, fhd: 320 }],
    ["FHD 288 Hz UHD 144 Hz MSI MAG 275UPD", { "4k": 144, fhd: 288 }],
    ["288 Hz FHD 144 Hz 4K MSI MAG 275UPD", { "4k": 144, fhd: 288 }],
    ["Samsung Odyssey G8 G80SH 27 4K UHD 240 Hz", { "4k": 240 }],
    ["Monitor 4K/FHD 144/288Hz", { "4k": null, fhd: null }],
    ["Monitor Samsung Odyssey G7 27 IPS 4K 180hz/360hz", { "4k": null }],
    ["Monitor 4K 180/360Hz", { "4k": null }],
    ["Monitor 4K dual mode 288 Hz", { "4k": null }],
    ["Monitor 3840×2160 240 Hz", { "4k": 240 }],
    ["Monitor 4K/FHD", { "4k": null, fhd: null }],
  ])("%s", (title, modes) => {
    expect(tecnologiaSpecs("monitor", title)?.modosPantalla).toEqual(modes);
  });
  it("does not confuse maximum rate with the 4K mode", () => {
    expect(tecnologiaSpecs("monitor", "4K 144 Hz FHD 288 Hz")).toMatchObject({
      resolucion: "4k", hz: 288, modosPantalla: { "4k": 144, fhd: 288 },
    });
  });
});
