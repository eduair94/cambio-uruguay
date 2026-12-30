// Las tiendas que publican el catálogo entero, la identidad de cada oferta y cuánto vive una oferta
// que no se volvió a ver.
import { describe, expect, it } from "vitest";
import { boardRamType, boardSupportOf } from "../../classes/computadoras/compat";
import { coolerLevelFor, coolerOf, includesCooler } from "../../classes/computadoras/coolers";
import { readCpu } from "../../classes/computadoras/cpu";
import { hasFreshNewOffers, isSinglePart, mergeOffers, offerId, offerInputFromStore, readOffers, usedOffersFrom, type OfferInput } from "../../classes/computadoras/offers";
import { PART_CATALOGS, parseCsv, parseGamer, parseTcomponentes } from "../../classes/computadoras/sources/catalogs";
import { PART_STORE_NAMES } from "../../classes/computadoras/sources/stores";
import { norm } from "../../classes/computadoras/text";
import type { PartOffer } from "../../classes/computadoras/types";

const AT = "2026-12-23T17:20:00.000Z";
const card = ({ sku = "CAR8400F", ...over }: { sku?: string; price?: string; sub?: string; consultar?: string; title: string }): string => `<div class="product-card" data-sku="${sku}" data-price="${over.price ?? "226.8"}" data-brand="AMD" data-subcategory="${over.sub ?? "Procesadores"}" data-platform="AM5" data-screen="" data-ram="" data-order="3" data-consultar="${over.consultar ?? "0"}">
  <div class="product-img-wrapper"><a href="/${sku.toLowerCase()}.html"><img src="https://gamer.com.uy/uploads/images/auto/a.webp" alt="" loading="lazy"></a></div>
  <div class="product-info"><a href="/${sku.toLowerCase()}.html" class="product-title">${over.title}</a><span class="product-price">USD 227</span></div></div>`;

describe("Gamer.com.uy: una página con todo", () => {
  it("lee precio, enlace, foto y rubro, y deja afuera lo que dice «consultar» y los rubros que no son piezas", () => {
    const rows = parseGamer(
      [
        card({ title: "Cpu Amd Ryzen 5 8400f Am5 Box" }),
        card({ sku: "B2", title: "Procesador AMD Ryzen 7 5700G", price: "0", consultar: "1" }),
        card({ sku: "C3", title: "WATERCOOLING LUNA 360", sub: "Refrigeracion" }),
        card({ sku: "D4", title: "Case Cooler Master Elite 301", sub: "Gabinetes", price: "61" }),
        card({ sku: "E5", title: "Mouse Logitech G203", sub: "Perifericos" }),
      ].join("\n"),
      AT
    )!;
    expect(rows.map((row) => row.title)).toEqual(["Cpu Amd Ryzen 5 8400f Am5 Box", "WATERCOOLING LUNA 360", "Case Cooler Master Elite 301"]);
    expect(rows[0]).toMatchObject({ price: 226.8, currency: "USD", url: "https://gamer.com.uy/car8400f.html", image: "https://gamer.com.uy/uploads/images/auto/a.webp", condition: "new" });
  });

  it("una página sin tarjetas no es un catálogo vacío: es una falla", () => {
    expect(parseGamer("<html>Just a moment...</html>", AT)).toBeNull();
  });
});

describe("TCOMPONENTES: el CSV de su web", () => {
  const HEADER = "id,nombre,categoria,marca,estado,precio_usd,precio_oferta_usd,stock,destacado,visible,foto,specs,descripcion,garantia_meses,gama,etiqueta";
  it("usa el precio de oferta cuando baja, respeta stock y visible, y marca lo usado", () => {
    const rows = parseTcomponentes(
      [
        HEADER,
        'placa-palit-5060,PLACA DE VIDEO PALIT GEFORCE RTX 5060 INFINITY 2 OC 8GB D,Placa de video,PALIT,Nuevo,699,682,SI,NO,SI,a b.webp|c.webp,,"Dos líneas, con coma\ny ""comillas""",,,',
        "sin-stock,PROCESADOR AMD RYZEN 7 5700X AM4,Procesador,AMD,Nuevo,296,,0,NO,SI,,,,,,",
        "oculta,PROCESADOR AMD RYZEN 5 5600XT,Procesador,AMD,Nuevo,219,,SI,NO,NO,,,,,,",
        "usada-1070,PLACA DE VIDEO GTX 1070 8GB,Placa de video,MSI,Usado,150,,1,NO,SI,,,,,,",
        "tele,TELEVISOR 50,Monitor,LG,Nuevo,300,,SI,NO,SI,,,,,,",
      ].join("\r\n"),
      AT
    )!;
    expect(rows.map((row) => [row.listingId, row.price, row.condition])).toEqual([
      ["store:tcomponentes:placa-palit-5060", 682, "new"],
      ["store:tcomponentes:usada-1070", 150, "used"],
    ]);
    expect(rows[0]!.image).toBe("https://www.tcomponentes.com.uy/assets/productos/a%20b.webp");
  });

  it("sin las columnas que se leen, no es el catálogo", () => {
    expect(parseTcomponentes("<!doctype html><html></html>", AT)).toBeNull();
    expect(parseCsv('a,"b ""c"", d"\n1,2')).toEqual([["a", 'b "c", d'], ["1", "2"]]);
  });
});

const input = (title: string, over: Partial<OfferInput> = {}): OfferInput => ({ id: `store:thot:${title}`, source: "store", sellerId: "store:thot", sellerName: "Thot Computación", title, url: "https://thotcomputacion.com.uy/p", image: null, price: 100, currency: "USD", condition: "new", category: null, day: "2026-12-23", ...over });

describe("readOffers", () => {
  it("identifica la pieza y guarda lo que decide si entra en una PC", () => {
    const { offers } = readOffers(
      [
        input("Procesador AMD Ryzen 5 5600 AM4"),
        input("Procesador Intel Core i5-12400F LGA1700"),
        input("Motherboard Asus Prime B550M-K AM4"),
        input("Mother Asus Prime H610M-F D4 LGA 1700"),
        input("Placa de video MSI GeForce RTX 4060 Ventus 8GB"),
        input("Memoria RAM Kingston Fury 16GB DDR5 5600"),
        input("Memoria RAM notebook SODIMM 8GB DDR4 3200"),
      ],
      42
    );
    const byRole = (role: string) => offers.filter((offer) => offer.role === role);
    const [ryzen, intel] = byRole("cpu");
    expect(ryzen!.facts.graphics).toBeNull();
    expect(ryzen!.facts.chipsets).toContain("b550");
    expect(ryzen!.facts.biosChipsets).toContain("b450");
    expect(intel!.facts.socket).toBe("LGA1700");
    expect(ryzen!.score).toBeGreaterThan(40);
    expect(byRole("motherboard").map((offer) => [offer.facts.chipset, offer.facts.ramType, offer.facts.socket])).toEqual([["b550", "ddr4", "AM4"], ["h610", "ddr4", "LGA1700"]]);
    expect(byRole("gpu")[0]!.facts.needsWatts).toBe(650);
    expect(byRole("ram").map((offer) => [offer.facts.ramType, offer.facts.gb, offer.facts.sodimm])).toEqual([["ddr5", 16, false], ["ddr4", 8, true]]);
  });

  it("un procesador F no trae gráficos, sea de la marca y la serie que sea", () => {
    const graphics = (name: string) => readOffers([input(`Procesador ${name}`)], 42).offers[0]!.facts.graphics;
    for (const name of ["Intel Core i5-12400F", "Intel Core Ultra 5 225F", "Intel Core Ultra 5 245KF", "Intel Core Ultra 7 265KF", "AMD Ryzen 5 7500F", "AMD Ryzen 5 8400F", "AMD Ryzen 7 8700F"]) expect(graphics(name), name).toBeNull();
    for (const name of ["Intel Core i5-12400", "Intel Core Ultra 5 225", "Intel Core Ultra 7 265K", "AMD Ryzen 5 7600", "AMD Ryzen 5 8600G", "AMD Ryzen 7 7800X3D"]) expect(graphics(name), name).toBeGreaterThan(0);
  });

  it("una mother B760 no es una Arc, y un disco de 8 TB no se llama de 4", () => {
    const read = (title: string, category: string | null = null) => readOffers([input(title, { category })], 42).offers.map((offer) => [offer.role, offer.label]);
    expect(read("Gigabyte B760M DS3H AX Motherboard ATX LGA1700 Socket Intel B760").flat()).not.toContain("gpu");
    expect(read("Placa de video ASRock Intel Arc B580 12GB Challenger")).toEqual([["gpu", "Intel Arc B580 12 GB"]]);
    expect(read("Placa de video Intel Arc A380 6GB")).toEqual([["gpu", "Intel Arc A380 6 GB"]]);
    expect(read("DISCO DURO SEAGATE SKYHAWK AI 8TB 3.5 pulgadas SATA 7200 RPM")).toEqual([["storage", "Disco HDD 4 TB o más"]]);
  });

  it("en el título de una placa suelta, la memoria vale aunque esté lejos del modelo", () => {
    const slug = (title: string) => readOffers([input(title, { category: "MLU1658" })], 42).offers[0]?.slug;
    expect(slug("Tarjeta Gráfica Gigabyte GeForce RTX 3060 GAMING OC 12G")).toBe("gpu:rtx-3060-12gb");
    expect(slug("Tarjeta Gráfica Palit GeForce RTX 5060 Ti Infinity 3 OC 16GB")).toBe("gpu:rtx-5060-ti-16gb");
    expect(slug("Tarjeta De Video Xfx Swift Rx 9060 Xt Oc Gaming Edition 8gb")).toBe("gpu:rx-9060-xt-8gb");
    expect(slug("Tarjeta De Video Msi Geforce Gt 1030 4gd4 Lp Oc 4gb Ddr4 Low")).toBe("gpu:gt-1030-4gb");
    // Lo que se pide a cambio no es de la placa, y una RTX 3060 nunca salió con 16.
    expect(slug("Placa de video GT1030 ASUS (Vendo o permuto por 4gb RAM)")).toBe("gpu:gt-1030");
    expect(slug("Placa de video RTX 3060 Gaming OC 16GB")).toBe("gpu:rtx-3060");
  });

  it("un disco suelto es NVMe si el título lo dice en cualquier lado, y un M.2 SATA no lo es", () => {
    const slug = (title: string) => readOffers([input(title, { category: "MLU1672" })], 42).offers[0]?.slug;
    expect(slug("Disco SSD Kingston Fury Renegade 1Tb con disipador M.2 NVMe PCIe 4.0")).toBe("storage:nvme:1000");
    expect(slug("Disco Duro Interno Msi Spatium M450 1tb Pcie 4.0 Nvme M.2 V1")).toBe("storage:nvme:1000");
    expect(slug("Disco SSD ADATA Ultimate SU650 480Gb M.2 SATA")).toBe("storage:ssd:512");
    expect(slug("Disco Sólido Kingston Nv3 1tb M.2 2280")).toBe("storage:nvme:1000");
    expect(slug("Disco SSD Kingston A400 480GB SATA")).toBe("storage:ssd:512");
  });

  it("un disco que nombra NVMe para decir que no lo es, es SATA", () => {
    const slug = (title: string) => readOffers([input(title, { category: "MLU1672" })], 42).offers[0]?.slug;
    expect(slug("Megapc 1TB M.2 SATA III 2280 SSD, NOT for NVMe Slots")).toBe("storage:ssd:1000");
    expect(slug("Disco SSD M.2 1TB SATA no es NVMe")).toBe("storage:ssd:1000");
    expect(slug("SSD M.2 1TB SATA no compatible con NVMe")).toBe("storage:ssd:1000");
    expect(slug("SSD 1TB NVMe M.2 no SATA")).toBe("storage:nvme:1000");
    expect(slug("Unidad Ssd 500 Gb Nvme M.2 2280 Sin Partes Móviles")).toBe("storage:nvme:512");
  });

  it("una memoria «para notebooks» es SO-DIMM también en plural", () => {
    const { offers } = readOffers([input("Memoria Ram Samsung 8gb Ddr5 5600mhz Para Notebooks - Pulled", { category: "MLU1694" })], 42);
    expect(offers[0]).toMatchObject({ slug: "ram:ddr5-sodimm:8", facts: { sodimm: true } });
  });

  it("la potencia de una fuente también va en su modelo, y nunca dentro de un código más largo", () => {
    const watts = (title: string) => readOffers([input(title, { category: "MLU1695" })], 42).offers[0]?.facts.watts ?? null;
    expect(watts("FUENTE 80 PLUS UD850GM GOLD")).toBe(850);
    expect(watts("FUENTE DE PODER CORSAIR CX750 80 PLUS BRONCE ATX CP-9020279-NA")).toBe(750);
    expect(watts("FUENTE XPG KYBER 80 PLUS")).toBeNull();
  });

  it("la tienda que archiva un «Case» como gabinete lo dice; sin rubro hace falta la palabra", () => {
    const row = (title: string, category: string | null) => readOffers([input(title, { category })], 42).offers.map((offer) => offer.role);
    expect(row("Case Cooler Master Elite 301", "MLU1696")).toEqual(["case"]);
    expect(row("Case Cooler Master Elite 301", null)).toEqual([]);
    expect(row("Combo Case CMP 520+Fuente Elite NEX W600", "MLU1696")).toEqual([]);
  });

  it("un disco externo o una tarjeta SD no son el disco de una PC", () => {
    const roles = ["DISCO EXTERNO TOSHIBA CANVIO READY 1TB", "Toshiba Canvio Advance 4TB Verde", "Memoria SDXC Lexar Pro 1800X 128GB", "PENDRIVE ADATA UV128 256GB"].flatMap((title) => readOffers([input(title, { category: "MLU1672" })], 42).offers);
    expect(roles).toEqual([]);
  });

  it("lo usado de una tienda se ofrece, pero no entra en la mediana de lo nuevo", () => {
    const { offers, observations } = readOffers([input("Placa de video GTX 1070 8GB", { condition: "used" })], 42);
    expect(offers[0]!.condition).toBe("used");
    expect(observations).toEqual([]);
  });

  it("convierte los pesos con la cotización de la corrida", () => {
    const [offer] = readOffers([input("Procesador AMD Ryzen 5 5600", { price: 8_400, currency: "UYU" })], 42).offers;
    expect(offer).toMatchObject({ priceUsd: 200, priceUyu: 8_400, currency: "UYU" });
  });
});

describe("compatibilidad", () => {
  const support = (text: string) => boardSupportOf(readCpu(norm(text))!)!;
  it("las 8ª y 9ª de Intel no van en una mother de la serie 200 aunque el zócalo se llame igual", () => {
    expect(support("i5-9400F").chipsets).toContain("b365");
    expect(support("i5-9400F").chipsets).not.toContain("b250");
    expect(support("i5-7400").chipsets).not.toContain("b365");
  });
  it("un Ryzen 3 3200G no va en una B550; un 5600 en una B450 pide BIOS", () => {
    expect(support("Ryzen 3 3200G").chipsets).not.toContain("b550");
    expect(support("Ryzen 5 5600").biosChipsets).toContain("b450");
    expect(support("Ryzen 5 7600").chipsets).toContain("b650");
  });
  it("una mother 1700 que no dice su memoria queda sin memoria, no con una inventada", () => {
    expect(boardRamType("Mother Asrock B760M PG Sonic LGA 1700", "b760")).toBeNull();
    expect(boardRamType("Motherboard Asrock Z790 Pro Rs Wifi D5 S1700", "z790")).toBe("ddr5");
    expect(boardRamType("MOTHERBOARD A520M K V2", "a520")).toBe("ddr4");
  });
});

describe("el cooler del procesador", () => {
  it("lee el tipo y cuánto disipa, y no confunde ventiladores, pasta térmica ni la marca Cooler Master", () => {
    expect(coolerOf("Water Cooler Deepcool LE520 240mm")).toMatchObject({ slug: "cooler:liquida-240", level: 3 });
    expect(coolerOf("WATERCOOLING LUNA 360", true)).toMatchObject({ slug: "cooler:liquida-360", level: 3 });
    expect(coolerOf("Disipador Deepcool AK620 doble torre")).toMatchObject({ level: 3 });
    expect(coolerOf("Cooler para CPU Deepcool AG400")).toMatchObject({ slug: "cooler:aire", level: 2 });
    expect(coolerOf("Kit Ventiladores 120mm RGB x3")).toBeNull();
    expect(coolerOf("Pasta termica Arctic MX-4", true)).toBeNull();
    expect(coolerOf("Fuente Cooler Master 650W")).toBeNull();
  });
  it("sabe qué procesador trae cooler en la caja; un usado que no lo dice cuenta como sin cooler", () => {
    const cpu = (text: string) => readCpu(norm(text))!;
    expect(includesCooler(cpu("Ryzen 5 5600"), "Ryzen 5 5600", false)).toBe(true);
    expect(includesCooler(cpu("Ryzen 5 5600"), "Ryzen 5 5600 tray", false)).toBe(false);
    expect(includesCooler(cpu("Ryzen 5 5600"), "Ryzen 5 5600", true)).toBe(false);
    expect(includesCooler(cpu("Ryzen 7 7800X3D"), "Ryzen 7 7800X3D", false)).toBe(false);
    expect(includesCooler(cpu("i7-14700K"), "Intel Core i7-14700K", false)).toBe(false);
    expect(includesCooler(cpu("i5-12400F"), "Intel Core i5-12400F", false)).toBe(true);
    expect(coolerLevelFor(cpu("i7-14700K"))).toBe(3);
    expect(coolerLevelFor(cpu("Ryzen 5 5600"))).toBe(1);
  });
});

describe("una pieza sola", () => {
  it("un combo, una máquina entera, una pieza de servidor o algo para reparar no sirven para armar", () => {
    for (const [title, role] of [
      ["Ryzen 5 2400G + Monitor 24 Pulgadas", "cpu"],
      ["Asus M5A88-M Cpu Fx 6300", "cpu"],
      ["Placa RTX 4060 con Ryzen 5 5600", "gpu"],
      ["Mother B450 + Ryzen 5 3600", "motherboard"],
      ["Memoria DDR4 16GB ECC Registered", "ram"],
      ["Placa de video GTX 1060 no funciona", "gpu"],
      ["GPU EXTERNA GIGABYTE AORUS RTX 3080 GAMING BOX 10GB THUNDERBOLT 3", "gpu"],
      ["eGPU RTX 3080 ASUS ROG XG Mobile", "gpu"],
      ["Gigabyte Motherboard B760M D3HP DDR4 4 DIMM Socket", "ram"],
      ["CONCENTRADOR USB 3.0 TP LINK UH700 DE 7 PUERTOS CON FUENTE DE ALIMENTACIÓN", "psu"],
      ["Bundle Gigabyte Gabinete C103G + Fuente P650G PG5 80 Plus Gold", "psu"],
      ["BLOQUE DE REFRIGERACIÓN CORSAIR XG7 RGB RTX 2070 CRD 9020008 WW", "gpu"],
      ["T129215su 87mm Ventilador De Gigabyte Gtx 1060 1050 Ti Rx Rx", "gpu"],
    ] as const) expect([title, isSinglePart(title, role)]).toEqual([title, false]);
    expect(isSinglePart("Ryzen 5 3600 + cooler Wraith", "cpu")).toBe(true);
    expect(isSinglePart("Tarjeta Gráfica Rtx 3060 Ti 8 Gb Gddr6 3 Ventiladores", "gpu")).toBe(true);
    expect(isSinglePart("Memoria Ram Hyper Fury Ddr4 4gb Con Disipador", "ram")).toBe(true);
    expect(isSinglePart("Motherboard Asus B550M-K compatible Ryzen 5000", "motherboard")).toBe(true);
  });
  it("la caja de un disco externo no es un gabinete", () => {
    const roles = (title: string) => readOffers([input(title)], 42).offers.map((offer) => offer.role);
    expect(roles("Gabinete Externo Xtreme 2.5 USB")).toEqual([]);
    expect(roles("Gabinete Ugreen Disco Duro 2.5 pulgadas")).toEqual([]);
    expect(roles("Gabinete Marvo CA-123")).toEqual(["case"]);
  });
});

describe("mergeOffers", () => {
  const offer = (id: string, over: Partial<PartOffer> = {}): PartOffer => ({ ...readOffers([input("Procesador AMD Ryzen 5 5600", { id })], 42).offers[0]!, ...over });
  const now = new Date("2026-12-23T18:00:00Z");
  it("la tienda que contestó se renueva entera; la que no, conserva lo suyo cuatro días", () => {
    const stored = [offer("store:thot:vendida"), offer("store:laaca:a", { sellerId: "store:laaca", lastSeen: "2026-12-20" }), offer("store:laaca:b", { sellerId: "store:laaca", lastSeen: "2026-12-10" })];
    const merged = mergeOffers([offer("store:thot:nueva")], stored, { okSellers: new Set(["store:thot"]), now });
    expect(merged.map((row) => row.id).sort()).toEqual(["laaca-a", "thot-nueva"]);
  });
  it("conserva el primer día en que se la vio, y nunca arrastra un aviso del directorio", () => {
    const stored = [offer("store:thot:x", { firstSeen: "2026-12-01" }), offer("fb-1", { source: "facebook", listing: "fb-1" })];
    const merged = mergeOffers([offer("store:thot:x")], stored, { okSellers: new Set(["store:thot"]), now });
    expect(merged.map((row) => [row.id, row.firstSeen])).toEqual([["thot-x", "2026-12-01"]]);
  });
  it("lo guardado que hoy no se reconoce como esa pieza sale sin esperar a que venza", () => {
    const wrong = offer("ml-ventilador", { source: "mercadolibre", role: "gpu", title: "87mm Ventilador De Gigabyte Gtx 1060", lastSeen: "2026-12-23" });
    expect(mergeOffers([], [wrong], { okSellers: new Set(), now })).toEqual([]);
  });
  it("sin ofertas nuevas vigentes la horaria lee las piezas nuevas; con una sola, no", () => {
    expect(hasFreshNewOffers([], now)).toBe(false);
    expect(hasFreshNewOffers([offer("store:thot:vencida", { lastSeen: "2026-12-10" }), offer("ml-usada", { condition: "used" })], now)).toBe(false);
    expect(hasFreshNewOffers([offer("store:thot:vigente", { lastSeen: "2026-12-22" })], now)).toBe(true);
  });
});

it("cada tienda tiene nombre público y su clave no se repite", () => {
  expect(PART_STORE_NAMES.get("gamer")).toBe("Gamer.com.uy");
  expect(new Set(PART_CATALOGS.map((catalog) => catalog.key)).size).toBe(PART_CATALOGS.length);
  expect(offerId("store:gamer:CAR8400F")).toBe("gamer-car8400f");
  expect(offerInputFromStore(parseGamer(card({ title: "Cpu Amd Ryzen 5 8400f" }), AT)![0]!, "2026-12-23").category).toBe("MLU1693");
  expect(usedOffersFrom([], [])).toEqual([]);
});
