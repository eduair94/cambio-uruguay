import { describe, expect, it } from "vitest";
import { buildComputerCatalog, locationOf, readListings, usageOf, usedPartObservations } from "../../classes/computadoras/catalog";
import { buildPartTable } from "../../classes/computadoras/parts";
import type { FacebookComputerDetail, PartObservation, RawComputerListing } from "../../classes/computadoras/types";

const USD_UYU = 40;
let serial = 100000001;
const raw = (title: string, price: number, currency: "UYU" | "USD", over: Partial<RawComputerListing> = {}): RawComputerListing => {
  const id = String(serial++);
  return { slug: `fb-${id}`, source: "facebook", sourceId: id, url: `https://www.facebook.com/marketplace/item/${id}/`, title, price, currency, image: null, location: "Montevideo, Uruguay", category: null, condition: null, officialStore: false, sellerId: null, firstSeen: "2026-11-23", lastSeen: "2026-11-23", ...over };
};
const newObs = (slug: string, role: PartObservation["role"], priceUsd: number, seller: string): PartObservation => ({ slug, role, label: slug, facts: {}, condition: "new", priceUsd, sellerId: seller, title: `${slug} ${seller}`, url: "https://example.invalid", image: null });

describe("el catálogo público", () => {
  const listings = [
    raw("PC Gamer Ryzen 5 5600 | RTX 4060 8GB | 8GB RAM 3600MHz | SSD 1TB NVMe", 950, "UYU"),
    raw("Tarjeta Gráfica - RTX 3060 12GB", 16000, "UYU"),
    raw("Gráfica RTX 3060 12GB poco uso", 15500, "UYU"),
    raw("RTX 3060 12gb impecable", 17000, "UYU"),
    raw("PC gamer", 20000, "UYU"),
    raw("Vendo Smart TV Enxuta 65”", 27000, "UYU"),
    raw("Pc gamer completa", 0, "UYU"),
    raw("Rtx 3090 24gb evga ftw3", 825, "UYU"),
    raw("Laptop dell", 1000, "UYU"),
    raw("Variedad de notebook. Muy buen estado", 123456, "UYU"),
    raw("Notebook LENOVO", 111111, "UYU"),
    raw("Memoria ram 16gb DDR4 Sodimm 3200Mhz", 2000, "UYU"),
    raw("Laptop Toshiba buen estado", 1500, "UYU"),
    raw("Pc Gamer", 1300, "UYU"),
    raw("Notebook HP 15 Core i3 - Prende - Bloqueada - Sin Cargador", 2000, "UYU"),
    raw("PC Gamer", 650, "UYU"),
  ];
  const details = new Map<string, FacebookComputerDetail>([
    [listings[12]!.sourceId, { id: listings[12]!.sourceId, readAt: "2026-11-23T00:00:00Z", found: true, description: "Anda bien, la vendo porque me compre otra", attributes: {}, createdAt: null, gone: false }],
    [listings[15]!.sourceId, { id: listings[15]!.sourceId, readAt: "2026-11-23T00:00:00Z", found: true, description: "Vendo por viaje, escucho ofertas", attributes: {}, createdAt: null, gone: false }],
    [listings[4]!.sourceId, { id: listings[4]!.sourceId, readAt: "2026-11-23T00:00:00Z", found: true, description: "Procesador i5 10400f\nRTX 3060 12gb\n16gb ram ddr4\nSSD 480gb\nllamame al 099 123 456", attributes: { Condition: "used_good" }, createdAt: "2026-11-20T10:00:00.000Z", gone: false }],
  ]);
  const read = readListings(listings, details);
  const table = new Map(
    buildPartTable({
      newObservations: [
        ...["a", "b", "c"].map((seller, index) => newObs("cpu:ryzen-5-5600", "cpu", 180 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("gpu:rtx-4060", "gpu", 600 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("ram:ddr4:8", "ram", 110 + index, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("storage:nvme:1000", "storage", 250 + index, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("motherboard:socket-am4", "motherboard", 90 + index * 5, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("psu:650", "psu", 70 + index, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("case:basico", "case", 50 + index * 5, seller)),
      ],
      usedObservations: usedPartObservations(read, USD_UYU),
      previous: [],
      newOk: true,
      day: "2026-11-23",
      usage: usageOf(read),
    }).map((row) => [row.slug, row])
  );
  const stats = { heldForDetail: 0 };
  const rows = buildComputerCatalog({ read, table, notebookRefs: new Map(), usdUyu: USD_UYU, stats });
  const bySlug = new Map(rows.map((row) => [row.slug, row]));

  it("deja afuera lo que no es (un televisor) y lo que no tiene precio", () => {
    expect(bySlug.has(listings[5]!.slug)).toBe(false);
    expect(bySlug.has(listings[6]!.slug)).toBe(false);
  });

  it("nunca publica la descripción, el vendedor ni un teléfono", () => {
    const text = JSON.stringify(rows);
    expect(text).not.toContain("099 123 456");
    expect(text).not.toContain("llamame");
    for (const row of rows) {
      expect(row).not.toHaveProperty("description");
      expect(row).not.toHaveProperty("sellerId");
    }
  });

  it("la PC que sólo cierra en dólares se marca deducida y no tiene veredicto", () => {
    const pc = bySlug.get(listings[0]!.slug)!;
    expect(pc).toMatchObject({ currency: "USD", currencyInferred: true, priceUsd: 950, kind: "desktop" });
    expect(pc.valuation?.newTotalUsd).toBeGreaterThan(0);
    expect(pc.valuation?.verdict).toBeNull();
  });

  it("las piezas sueltas forman el precio usado y se comparan contra él", () => {
    const part = bySlug.get(listings[1]!.slug)!;
    expect(part).toMatchObject({ kind: "gpu", kindGroup: "part", gpuSlug: "gpu:rtx-3060" });
    expect(table.get("gpu:rtx-3060-12gb")?.used).toMatchObject({ n: 3, medianUsd: 400 });
    expect(part.valuation).toMatchObject({ reference: "used", verdict: "parejo" });
  });

  it("cada fila lleva el modelo de su placa y su índice de rendimiento", () => {
    const pc = bySlug.get(listings[0]!.slug)!;
    expect(pc.gpuModel).toBe("rtx-4060");
    expect(pc.performance).toMatchObject({ approx: false, ram: 40, storage: 100 });
    // La placa suelta lleva el índice de la pieza; lo que no declara piezas, ninguno.
    const part = bySlug.get(listings[1]!.slug)!;
    expect(part).toMatchObject({ gpuModel: "rtx-3060", performance: { cpu: null } });
    expect(part.performance!.score).toBe(part.performance!.gpu);
    expect(bySlug.get(listings[12]!.slug)).toMatchObject({ gpuModel: null, performance: null });
    // La PC con la ficha leída (i5 10400F + RTX 3060) rinde menos que la del Ryzen 5 5600 + RTX 4060.
    expect(pc.performance!.score).toBeGreaterThan(bySlug.get(listings[4]!.slug)!.performance!.score);
  });

  it("la ficha completa lo que el título no dice, y su fecha de publicación manda", () => {
    const pc = bySlug.get(listings[4]!.slug)!;
    expect(pc).toMatchObject({ detailRead: true, condition: "good", ramGb: 16, publishedAt: "2026-11-20T10:00:00.000Z" });
    expect(pc.cpu?.slug).toBe("cpu:i5-10400f");
  });

  it("en pesos chicos sin referencia: una pieza moderna no se publica, un aviso sin piezas sí", () => {
    // «$ 825» por una 3090 serían US$ 20: no se sabe si son pesos o dólares.
    expect(bySlug.has(listings[7]!.slug)).toBe(false);
    expect(bySlug.has(listings[8]!.slug)).toBe(false);
  });

  it("un precio dudoso espera su ficha: sin leerla no se publica, leída y sin nada en contra va en pesos", () => {
    // «Laptop dell — $ 1.000» y «Pc Gamer — $ 1.300» de Facebook: pueden ser pesos o dólares.
    expect(bySlug.has(listings[8]!.slug)).toBe(false);
    expect(bySlug.has(listings[13]!.slug)).toBe(false);
    expect(stats.heldForDetail).toBe(2);
    // Con la ficha leída y una descripción que no dice dólares ni piezas, el número es en pesos.
    expect(bySlug.get(listings[12]!.slug)).toMatchObject({ kind: "notebook", currency: "UYU", currencyInferred: false, detailRead: true });
    // Una falla declarada explica el precio: un equipo roto sí vale $ 2.000 y no espera.
    expect(bySlug.get(listings[14]!.slug)).toMatchObject({ kind: "notebook", currency: "UYU" });
  });

  it("gamer por menos de $ 3.000, con la ficha leída y sin una pieza declarada: no se publica", () => {
    expect(bySlug.has(listings[15]!.slug)).toBe(false);
    // No cuenta como «esperando su ficha»: ya se leyó.
    expect(stats.heldForDetail).toBe(2);
  });

  it("los precios de relleno no entran", () => {
    expect(bySlug.has(listings[10]!.slug)).toBe(false);
  });

  it("una pieza usada sin mediana usada no tiene veredicto: contra la nueva es sólo un porcentaje", () => {
    const ram = bySlug.get(listings[11]!.slug);
    expect(ram?.kind).toBe("ram");
    expect(ram?.valuation?.verdict ?? null).toBeNull();
  });

  it("departamento desde la ubicación de Facebook", () => {
    expect(locationOf(raw("pc", 1, "UYU", { location: "Colonia Nicolich, Canelones, Uruguay" }))).toEqual({ department: "Canelones", city: "Colonia Nicolich" });
    expect(locationOf(raw("pc", 1, "UYU", { location: "Las Piedras, Uruguay" }))).toEqual({ department: "Canelones", city: "Las Piedras" });
    expect(locationOf(raw("pc", 1, "UYU", { location: "Montevideo, Uruguay" }))).toEqual({ department: "Montevideo", city: "Montevideo" });
  });
});

describe("la moneda de una máquina potente (18/12/2026)", () => {
  // Los seis avisos son de producción: estaban publicados en pesos, entre US$ 56 y US$ 234.
  const read = (listing: RawComputerListing, description: string): [string, FacebookComputerDetail] => [
    listing.sourceId,
    { id: listing.sourceId, readAt: "2026-12-18T00:00:00Z", found: true, description, attributes: {}, createdAt: null, gone: false },
  ];
  const sold = (title: string, priceUsd: number): RawComputerListing => raw(title, priceUsd, "USD", { source: "mercadolibre", condition: "Usado" });

  const tope = raw("PC Gamer Tope de gama Leer!!", 10000, "UYU");
  const i7 = raw("PC GAMER | i7 13700k RTX 4070ti", 2600, "UYU");
  const sinTitulo = raw("Pc gamer", 6500, "UYU");
  const tope5090 = raw("PC Gamer RTX 5090 Ryzen 9 9950X3D", 7500, "UYU");
  const relleno = raw("Pc gamer", 1111, "UYU");
  const rotaEnDolares = raw("PC Gamer i7 13700k RTX 4070 ti no enciende", 2600, "UYU");
  const lote = raw("Macbook 6.1 2009", 2000, "UYU");
  const paraPiezas = raw("MacBook Pro a2338 repuestos", 500, "UYU");
  const strix = raw("Notebook Gamer Asus Rog Strix G18, Ultra Core9 275HX , RTX5070TI 12gb", 3950, "UYU");
  const soloDisco = raw("PC Gamer i9 14900K RTX 4090", 3500, "UYU");
  const niPesosNiDolares = raw("PC GAMER", 2900, "UYU");
  const macI9 = raw("Macbook Pro Core i9+32Gb RAM", 1200, "UYU");
  const rota = raw("PC Gamer i7 13700k RTX 4070 ti no enciende", 9000, "UYU");
  const pentium = raw("Torre de pc Intel pentium dual e2200", 800, "UYU");
  const prodesk = raw("Pc torre HP Prodesk i5-6500 8gb ssd 240gb", 5500, "UYU");
  // Lo que se pide, sin duda de moneda, por máquinas del mismo nivel y de OTRO procesador: no son
  // «iguales» de ninguna de las de arriba, sólo dicen cuánto cuesta ese rendimiento.
  const notebooks = [3200, 3400, 3500, 3600, 3800, 3900, 4000, 4200].map((price, index) =>
    sold(["Notebook MSI Raider GE78 Core i9-14900HX, RTX 4090, 32 GB RAM", "Notebook Gamer MSI Titan i9-13980HX RTX 4090 64gb ram", "Notebook Asus ROG Zephyrus Ryzen 9 7945HX RTX 4080 32gb ram"][index % 3]!, price)
  );
  const desktops = [2900, 3000, 3100, 3200, 3400, 3600, 3900, 4000].map((price) => sold("PC Gamer Ryzen 7 7800X3D RTX 4080 32GB SSD 2TB", price));
  const listings = [tope, i7, sinTitulo, tope5090, relleno, rotaEnDolares, lote, paraPiezas, strix, soloDisco, niPesosNiDolares, macI9, rota, pentium, prodesk, ...notebooks, ...desktops];
  const details = new Map<string, FacebookComputerDetail>([
    read(tope, 'Monitor Samsung Odyssey g8 32" 4k olde 240hz\nintel core ultra 7 265k\nAero Rtx 5080\nplaca Asus AYW Gaming z890 ddr5\nRam Predator ddr5 32gb 6800hz\nFuente Bquiet 1000w gold\nNvme 2TB\nTodos sus cables y cajas correspondientes. Precio: 10mil dolares'),
    read(i7, "32gb ram ddr5\nSSD nvme 1tb\nmother z790\nfuente 1000w"),
    read(sinTitulo, "i5 14600kf\nrtx 5070 ti 16gb\n64gb ram ddr4\nnvme 2tb\nmother z690"),
    read(strix, "CPU Intel Core Ultra 9 275HX 2.7GHz\nGPU NVIDIA GeForce RTX 5070TI GDDR7 12gb vRAM\nRAM 32GB DDR5 5600Hz"),
    read(soloDisco, "ssd 240gb"),
    read(tope5090, "64gb ram ddr5\nnvme 2tb"),
    read(relleno, "i7 9700\n32gb ram ddr4"),
    read(rotaEnDolares, "32gb ram ddr5\nSSD nvme 1tb"),
    read(lote, "vendo todo 7000 o se negocia\n1:macbook 6,1 especificaciones en foto, viene con funda y cargador\n2:PC de escitorio placa h310ch5-m2, Pentium gold 5420g, 8gb de ram, lectora, fuente y gt zotac 640 no da video, la pc prende con los graficos integrados! va sin disco duro."),
    read(paraPiezas, "consultar"),
    read(niPesosNiDolares, "Core i9\nrtx 3060\n32gb ram\nssd 1tb"),
    read(macI9, "impecable"),
    read(rota, "32gb ram ddr5\nSSD nvme 1tb"),
    read(pentium, "funciona bien"),
  ]);
  const readAll = readListings(listings, details);
  const table = new Map(
    buildPartTable({
      newObservations: [
        ...["a", "b", "c"].map((seller, index) => newObs("ram:ddr5:32", "ram", 1050 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("storage:nvme:1000", "storage", 240 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("storage:nvme:2000", "storage", 485 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("gpu:rtx-5070-ti", "gpu", 1990 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("gpu:rtx-5090", "gpu", 4490 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("ram:ddr4:32", "ram", 457 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("gpu:rtx-3060", "gpu", 813 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("storage:ssd:1000", "storage", 199 + index * 10, seller)),
        ...["a", "b", "c"].map((seller, index) => newObs("storage:ssd:256", "storage", 60 + index * 5, seller)),
      ],
      usedObservations: usedPartObservations(readAll, USD_UYU),
      previous: [],
      newOk: true,
      day: "2026-12-18",
      usage: usageOf(readAll),
    }).map((row) => [row.slug, row])
  );
  const stats = { heldForDetail: 0, impossiblePrice: 0 };
  const rows = buildComputerCatalog({ read: readAll, table, notebookRefs: new Map(), usdUyu: USD_UYU, stats });
  const bySlug = new Map(rows.map((row) => [row.slug, row]));

  it("«Precio: 10mil dolares» en la descripción: son dólares dichos, no deducidos", () => {
    expect(bySlug.get(tope.slug)).toMatchObject({ currency: "USD", currencyInferred: false, priceUsd: 10000 });
  });

  it("con la placa y el procesador sin precio, sus piezas nuevas ponen el techo: 2.600 dólares, no US$ 65", () => {
    expect(bySlug.get(i7.slug)).toMatchObject({ currency: "USD", currencyInferred: true, priceUsd: 2600 });
  });

  it("por encima de $ 6.000 también se mira: 7.500 dólares por una PC con RTX 5090", () => {
    expect(bySlug.get(tope5090.slug)).toMatchObject({ currency: "USD", currencyInferred: true, priceUsd: 7500 });
  });

  it("el techo no es un cheque en blanco: más que sus piezas nuevas por dos y que los más caros de su nivel, no se deduce", () => {
    // «Pc gamer — $ 6.500» (i5-14600KF + RTX 5070 Ti): US$ 162 en pesos no puede ser, y 6.500 dólares
    // es más de lo que cuesta nueva. Nada en el aviso dice dólares: no se publica.
    expect(bySlug.has(sinTitulo.slug)).toBe(false);
    // «Pc gamer — $ 1.111»: un i7-9700 sin placa de video y un precio de relleno.
    expect(bySlug.has(relleno.slug)).toBe(false);
  });

  it("con una falla declarada el techo no se ensancha: la PC rota a $ 2.600 queda en pesos", () => {
    expect(bySlug.get(rotaEnDolares.slug)).toMatchObject({ currency: "UYU", currencyInferred: false, priceUsd: 65 });
  });

  it("«placa h310ch5-m2» no es un Apple M2: el lote con un MacBook de 2009 sigue en pesos", () => {
    const row = bySlug.get(lote.slug)!;
    expect(row).toMatchObject({ currency: "UYU", currencyInferred: false, priceUsd: 50 });
    expect(row.cpu?.family).not.toBe("apple-m");
  });

  it("un título que termina en «repuestos» declara que el equipo es para piezas", () => {
    expect(readAll.find(({ raw: listing }) => listing.slug === paraPiezas.slug)?.specs.faults).toContain("para-repuesto");
  });

  it("una notebook sin iguales se mide contra lo que se pide por su nivel de rendimiento", () => {
    expect(bySlug.get(strix.slug)).toMatchObject({ kind: "notebook", currency: "USD", currencyInferred: true, priceUsd: 3950 });
  });

  it("si de sus piezas sólo tiene precio el disco, la referencia es su nivel y no el disco", () => {
    expect(bySlug.get(soloDisco.slug)).toMatchObject({ currency: "USD", currencyInferred: true, priceUsd: 3500 });
  });

  it("lo deducido no tiene veredicto ni es oportunidad", () => {
    for (const listing of [i7, tope5090, strix, soloDisco]) {
      const row = bySlug.get(listing.slug)!;
      expect(row.valuation?.verdict ?? null).toBeNull();
      expect(row.opportunity).toBeNull();
    }
  });

  it("ni en pesos ni en dólares: no se publica, y se cuenta", () => {
    // Core i9 + RTX 3060 a «$ 2.900»: US$ 72 en pesos, y 2.900 dólares es el triple de sus piezas nuevas.
    expect(bySlug.has(niPesosNiDolares.slug)).toBe(false);
    // …y las dos de «el techo no es un cheque en blanco».
    expect(stats.impossiblePrice).toBe(3);
  });

  it("un «Core i9» sin modelo es una pieza moderna: a US$ 30 no se publica", () => {
    expect(bySlug.has(macI9.slug)).toBe(false);
  });

  it("lo que sí vale pocos pesos sigue en pesos", () => {
    expect(bySlug.get(pentium.slug)).toMatchObject({ currency: "UYU", currencyInferred: false, priceUsd: 20 });
    expect(bySlug.get(prodesk.slug)).toMatchObject({ currency: "UYU", currencyInferred: false });
    // Una falla declarada explica el precio: la misma PC que arriba, rota, a $ 9.000.
    expect(bySlug.get(rota.slug)).toMatchObject({ currency: "UYU", currencyInferred: false, priceUsd: 225 });
  });
});
