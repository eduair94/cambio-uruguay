import { describe, expect, it } from "vitest";
import { specsFor, variantFor } from "../../classes/equipar/classify";
import { EQUIPAR_CATEGORIES } from "../../classes/equipar/registry";
import { TECNOLOGIA_CATEGORIES, TECNOLOGIA_KEYS, TECNOLOGIA_STORE_KEYS } from "../../classes/tecnologia/registry";
import { TECNOLOGIA_FLOOR_USD } from "../../classes/tecnologia/build";
import { retailStores } from "../../classes/retail/stores";

// Every title is a real one, from the dry run of sync_tecnologia.ts of 29/12/2026 (4.682 adverts).
// An advert goes to the first category whose `accept` says yes, as in the shared harvester.
const specs = specsFor(TECNOLOGIA_CATEGORIES);
const claim = (title: string): string | null => specs.find((spec) => spec.accept(title, ""))?.key ?? null;
const variant = (title: string): string | null => {
  const category = TECNOLOGIA_CATEGORIES.find((candidate) => candidate.key === claim(title));
  return category ? (variantFor(category, title)?.key ?? null) : null;
};

describe("tecnología: which directory and which kind an advert is", () => {
  it.each([
    ["Consola Ps5 Slim Digital + Juego Astro Bot Y Gran Turismo 7 Blanco/negro", "consola", "ps5"],
    ["Ps5 Portal Cfi-y100101 Negro", "consola", "psp"],
    ["Playstation Sony 4 Modelo Fat + Transformador + Mando. 1 Tb", "consola", "ps4"],
    ["Play Stations 4 Con 2 Joystick Originales Con Cargador", "consola", "ps4"],
    ["Playstation 4 Slim 2 Joystick Y Juegos De Regalo Y Garantia", "consola", "ps4"],
    ["Consola Xbox Series S, De 512gb + Volante Y Pedales Compatib", "consola", "xbox-series"],
    ["Pack Nintendo Switch 2 + Ea Sports Fc 27 + Estuche 6 En 1", "consola", "switch-2"],
    ["Nintendo Switch Lite 32 Gb Gris", "consola", "switch"],
    ["Consola Portátil Valve Steam Deck Oled 512gb", "consola", "pc-portatil"],
    ["Apple iPad Air 13 M2 128gb Wifi + Pencil Pro + Funda Teclado", "tablet", "ipad"],
    ["Tablet Samsung Galaxy Tab A9 Pantalla De 8.7'' 64gb 4gb Ram", "tablet", "galaxy-tab"],
    ["Tablet Oangcc Tab A6 10,1 pulgadas 8+6gb 128gb 8+5mp", "tablet", "otras"],
    ["Monitor Gigabyte Gs34wqc 34 Curvo Gaming + Brazo Hidráulico", "monitor", "ultraancho"],
    ["Monitor Gamer Acer Xf240h 24  144hz 1ms - Ergonómico", "monitor", "gamer"],
    ["Monitor Viewsonic Vg2441v 24  Full Hd Usb-c Con Camara Web", "monitor", "oficina"],
    ["Apple Watch Series 11 GPS • Caja de aluminio negro azabache de 42 mm • Correa deportiva negra – S/M", "smartwatch", "apple-watch"],
    ["Smartwatch Samsung Galaxy Watch 9 de 40 mm Black con Malla Mesh", "smartwatch", "galaxy-watch"],
    ["Reloj Garmin Forerunner 55 Gps Para Correr Negro", "smartwatch", "garmin"],
    ["Kindle Colorsoft Kids 16 Gb Lector A Color Con Funda", "ereader", "kindle"],
    ["Tablet E Reader Boox Note Air 5 C 10.3 Pulgadas 6gb Ram 64gb", "ereader", "otros"],
    ["Mini Proyector Portátil Wifi Bt Control Remoto Calidad", "proyector", "mini"],
    ["Proyector Inteligente Xiaomi L1 Con Soporte", "proyector", "proyector"],
    ["Kawasaki Brute Force 750 4x4i Eps", "cuatriciclo", "cuatriciclo"],
    ["Honda 4x4 Trx 420 Nuevo!", "cuatriciclo", "cuatriciclo"],
    ["Can Am Outlander 500", "cuatriciclo", "cuatriciclo"],
    ["Honda Reccon", "cuatriciclo", "cuatriciclo"],
    ["Zanella Fx250", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Cfmoto 450l Para 2 Personas 4x4", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo 125 cc sin empadronar", "cuatriciclo", "cuatriciclo"],
    ["Cfmoto  Utv Uforce600, No Cuatriciclo, No Terix", "cuatriciclo", "utv"],
    ["Polaris Rzr1000", "cuatriciclo", "utv"],
    ["Cfmoto U6 Ev Electrico 100% Financiado Sin Interes", "cuatriciclo", "utv"],
    ["Honda Pioneer 520", "cuatriciclo", "utv"],
    ["Cuatriciclo Infantil A Nafta", "cuatriciclo", "infantil"],
    ["Mini Cuatriciclo Para Niño - 50cc - Mundomotos.uy", "cuatriciclo", "infantil"],
    ["Can-Am Outlander 650", "cuatriciclo", "cuatriciclo"],
    ["Can-Am Maverick X3 Side-by-side", "cuatriciclo", "utv"],
    ["Cuatriciclo Honda muy buen estado general", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Honda 250, service recién hecho", "cuatriciclo", "cuatriciclo"],
    ["Vendo o permuto cuatriciclo Yamaha Grizzly 660", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Suzuki LTZ 400 con repuestos", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Yumbo 200 arranque eléctrico batería nueva", "cuatriciclo", "cuatriciclo"],
    ["Vendo cuatriciclo Kymco 300", "cuatriciclo", "cuatriciclo"],
    ["Vendo Ps4 o cambio por ps5", "consola", "ps4"],
    ["Cuatri de niñ@", "cuatriciclo", "infantil"],
    ["Honda TRX 420 dirección eléctrica", "cuatriciclo", "cuatriciclo"],
    ["Honda Rancher 420 ES cambio eléctrico 4x4", "cuatriciclo", "cuatriciclo"],
    ["Kymco MXU 300 malacate eléctrico", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Yumbo 110 partida eléctrica", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Honda 250 batería y cubiertas nuevas", "cuatriciclo", "cuatriciclo"],
    ["Cuatriciclo Zanella 200 nueva bateria", "cuatriciclo", "cuatriciclo"],
    ["Quad Honda 250", "cuatriciclo", "cuatriciclo"],
    ["Yumbo 4track 125t - 100% Financiado", "cuatriciclo", "cuatriciclo"],
    ["UTV CFMoto Uforce 1000 equipo de música", "cuatriciclo", "utv"],
    ["Quad 110cc infantil nafta", "cuatriciclo", "infantil"],
  ])("%s → %s / %s", (title, category, kind) => {
    expect([claim(title), variant(title)]).toEqual([category, kind]);
  });

  it.each([
    "Xbox Wireless Controller Shock Blue",
    "Consola para Stream Redragon StreamCraft SS-550",
    "Playstation Bundle Horizon Call of the Mountain™ y VR2 | Casco y Mandos VR2 Sense",
    "Joystick Ps5 Dualsense Blanco",
    "God Of War Ragnarok Ps5",
    "Funda Para Kindle Paperwhite",
    "Kindle Paperwhite Amazon Cubierta Exclusiva Para Agua, La Ba",
    "Klip Xtreme Desktop to monitor mounting kit Dual Spring 13 32in",
    "Monitor Coospo H9z Con Correa Bluetooth 5.0 Ant+",
    "Monitor De Presión Arterial Omron",
    "Hidrogel Xiaomi Smart Watch Band - Pack X6 - Privacidad",
    "Combo Apple: iPhone 16 De 128 Gb + Apple Watch Series 7 Gps",
    "Mini Proyector Soporte De Montaje En Techo De Pared 5 Kg Sop",
    "Pyle Portátil Proyector Soporte, Heavy Duty,",
    "Proyector Astronauta Galaxia Estrellas",
    "Trailer Para Utv, Autos, Cuatriciclos",
    "Cuatriciclo Electrico Infantil Con Musica Y Luces Led 6v",
    "Cuatriciclo A Bateria Para Niños Azul",
    "Combo Cuatriciclo Pata Pata Y Triciclo Infantil",
    "Cubierta Para Cuatriciclo 25x8-12",
    "Vendo cubiertas de cuatriciclo",
    "4 cubiertas cuatriciclo 22x10",
    "Eje trasero cuatriciclo Honda 300",
    "Diferencial cuatriciclo Yamaha",
    "Fumigadora cuatriciclo 100 litros",
    "Vendo trailer cuatriciclo",
    "Repuestos cuatriciclo Yumbo",
    "Permuto cuatriciclo por auto",
    "Cuatriciclo Eléctrico Con Luces Y Música",
    "Cuatriciclo eléctrico",
    "Cuatriciclo Infantil Con Bateria",
    "Cuatriciclo 24 Volt",
    "Cuatriciclo a pilas",
    "Cuatriciclo Power Wheels",
    "PLAY 5 NO PAGO MAS DE ESO",
    "Vendo cuatriciclo automático se rompió los patines de embrague",
    "Cuatriciclo Honda 250 para repuestos",
    "Cuatriciclo Yumbo motor roto",
    "Lote repuestos cuatriciclo Honda",
    "Service cuatriciclos y motos",
    "Zorra cuatriciclo",
    "Embrague cuatriciclo Honda 300",
    "Parabrisas UTV Cfmoto",
    "Cuatriciclo Yamaha infantil con batería",
    "Cuatriciclo a batería Honda",
    "Grabador 4 track Tascam",
    "Quad Lock Funda Iphone",
    "Notebook Lenovo Intel Quad Core 8gb",
    "Cuatriciclo. Excelente Estado.  No Funciona La Batería",
    "Land Rover Freelander 2008",
    "Radio Pioneer Bluetooth",
    "Proyector De Galaxias Con 12 Discos Vía Láctea Real",
    "Ezcast Pro Dongle Hdmi Inalambrico Wifi Proyector Tv 1080p",
    "Psp 2000 Spiderman Falla Botones Leer Descripcion",
    "Monitor Dell 24 No Funciona Para Repuestos",
  ])("is none of them: %s", (title) => {
    expect(claim(title)).toBeNull();
  });
});

describe("tecnología: the registry", () => {
  it("shares no category with equipar, so no basket can count a console", () => {
    const equipar = new Set(EQUIPAR_CATEGORIES.map((category) => category.key));
    expect(TECNOLOGIA_KEYS.filter((key) => equipar.has(key))).toEqual([]);
  });

  it("has a price floor for every kind it publishes", () => {
    for (const category of TECNOLOGIA_CATEGORIES)
      for (const kind of category.variants)
        expect(TECNOLOGIA_FLOOR_USD[category.key]?.[kind.key], `${category.key}/${kind.key}`).toBeGreaterThan(0);
  });

  it("names only shops that exist", () => {
    const known = new Set(retailStores().map((store) => store.key));
    expect(TECNOLOGIA_STORE_KEYS.filter((key) => !known.has(key))).toEqual([]);
  });
});
