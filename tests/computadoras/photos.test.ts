import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { buildComputerCatalog, readListings } from "../../classes/computadoras/catalog";
import { opportunityOf, type OpportunityInput } from "../../classes/computadoras/opportunity";
import { createPhotoAsker, type PhotoAsk } from "../../classes/computadoras/photos/ask";
import { digitsHeld, driveCapacity, photoSpecsOf, ramCapacity } from "../../classes/computadoras/photos/evidence";
import { buildPhotoQueue, nextPhotoTry, photoNeed, photoSig } from "../../classes/computadoras/photos/queue";
import { COMPUTER_PHOTOS_JSON_SCHEMA, COMPUTER_PHOTOS_SYSTEM, COMPUTER_PHOTOS_VERSION, computerPhotoLabel, normalizePhotoRead } from "../../classes/computadoras/photos/schema";
import { performanceOf } from "../../classes/computadoras/performance";
import { readComputerSpecs } from "../../classes/computadoras/specs";
import type { ComputerKind, FacebookComputerDetail, PhotoFinding, PhotoFindingField, RawComputerListing, SpecPhotoKind, Valuation } from "../../classes/computadoras/types";

const ROOT = path.join(__dirname, "..", "..");

// Los renglones son los que Claude Haiku transcribió de fotos reales de avisos de Facebook
// Marketplace (sonda del 18/12/2026), sin los datos del vendedor.
const finding = (field: PhotoFindingField, read: string, value: string, photo = 0, kind: SpecPhotoKind = "pantalla_sistema"): PhotoFinding => ({ field, photo, kind, read, value });
const sent = (n: number): string[] => Array.from({ length: n }, (_, index) => `fb/100/${"abcdefgh"[index]}.jpg`);
const specsOf = (findings: PhotoFinding[], kind: ComputerKind = "desktop", photos = 8) => photoSpecsOf({ findings, sent: sent(photos) }, kind);

describe("lo que contesta el modelo", () => {
  it("valida cada dato contra las fotos que se mandaron", () => {
    const out = normalizePhotoRead(
      {
        photos: [{ i: 0, kind: "producto" }, { i: 1, kind: "pantalla_sistema" }, { i: 5, kind: "caja_o_ficha" }, { i: 2, kind: "selfie" }],
        findings: [
          { field: "cpu", photo: 1, read: "Procesador  Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", value: "Intel Core i5-10400" },
          // La sonda devolvió un dato de una «foto 5» que no existía entre las cinco mandadas.
          { field: "gpu", photo: 5, read: "GPU MSI GeForce RTX 5070", value: "NVIDIA GeForce RTX 5070" },
          { field: "webcam", photo: 1, read: "HD 720p", value: "720p" },
          { field: "ram", photo: 1, read: "", value: "16 GB" },
        ],
      },
      3
    );
    expect(out?.kinds).toEqual(["producto", "pantalla_sistema", "otro"]);
    expect(out?.findings).toEqual([{ field: "cpu", photo: 1, kind: "pantalla_sistema", read: "Procesador Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", value: "Intel Core i5-10400" }]);
  });

  it("un renglón con un correo o un celular no se guarda", () => {
    const out = normalizePhotoRead(
      {
        photos: [{ i: 0, kind: "texto_vendedor" }],
        findings: [
          { field: "cpu", photo: 0, read: "i5 10400 consultas 099 123 456", value: "Intel Core i5-10400" },
          { field: "ram", photo: 0, read: "16gb escribime a juan@example.com", value: "16 GB" },
          { field: "storage", photo: 0, read: "SSD 480GB", value: "SSD 480 GB" },
        ],
      },
      1
    );
    expect(out?.findings.map((entry) => entry.field)).toEqual(["storage"]);
  });

  it("sin las dos listas no es una respuesta; con las dos vacías, sí", () => {
    expect(normalizePhotoRead(null, 2)).toBeNull();
    expect(normalizePhotoRead({ findings: [] }, 2)).toBeNull();
    expect(normalizePhotoRead({ photos: [], findings: [] }, 2)).toEqual({ kinds: ["otro", "otro"], findings: [] });
  });

  it("la pregunta prohíbe datos personales, lleva rótulo por foto y el esquema no admite campos fuera de la lista", () => {
    expect(COMPUTER_PHOTOS_SYSTEM).toMatch(/Nunca transcribas nombres de personas, el nombre del dispositivo, números de serie/);
    expect(COMPUTER_PHOTOS_SYSTEM).toMatch(/Todo número de "value" tiene que estar en "read"/);
    expect(computerPhotoLabel(3)).toBe("Foto 3");
    expect(COMPUTER_PHOTOS_JSON_SCHEMA.properties.findings.items.properties.field.enum).toEqual(["cpu", "gpu", "ram", "storage", "screen", "psu", "motherboard"]);
    expect(COMPUTER_PHOTOS_VERSION).toBeGreaterThanOrEqual(1);
  });
});

describe("qué se acepta de una foto", () => {
  it("una pantalla «Acerca de»: procesador, placa, memoria y disco", () => {
    const specs = specsOf([
      finding("cpu", "Procesador: AMD Ryzen 7 5700G with Radeon Graphics (16 CPUs), ~3.8GHz", "AMD Ryzen 7 5700G"),
      finding("ram", "Memoria: 16384MB RAM", "16 GB"),
      finding("gpu", "NVIDIA GeForce GT 1030 (2 GB)", "NVIDIA GeForce GT 1030 2GB", 1),
      finding("storage", "932 GB HDD", "HDD 1 TB", 1),
    ]);
    expect(specs).toMatchObject({ cpu: { slug: "cpu:ryzen-7-5700g" }, gpu: { slug: "gpu:gt-1030-2gb" }, ramGb: 16, storage: [{ type: "hdd", gb: 1000 }] });
    expect(specs?.photos).toEqual({ cpu: "fb/100/a.jpg", ram: "fb/100/a.jpg", gpu: "fb/100/b.jpg", storage: "fb/100/b.jpg" });
  });

  it("un número de `value` que no está en el renglón anula el dato", () => {
    // La calcomanía dice «Core i5»: el modelo no puede volverla un i5-8350U.
    expect(specsOf([finding("cpu", "CORE i5 vPro inside", "Intel Core i5-8350U", 0, "etiqueta")])).toBeNull();
    expect(specsOf([finding("cpu", "CORE i5 vPro inside", "Intel Core i5 vPro", 0, "etiqueta")])).toMatchObject({ cpu: { family: "core-i5", slug: null } });
    expect(digitsHeld("Fuente 850 W", "Fuente Corsair RM750x 750W")).toBe(false);
  });

  it("una placa sin modelo no es una placa, y la memoria de video que el renglón no dice se saca", () => {
    expect(specsOf([finding("gpu", "GEFORCE RTX", "NVIDIA GeForce RTX", 0, "etiqueta")])).toBeNull();
    const gpu = specsOf([finding("gpu", "NVIDIA GeForce GTX 1650", "NVIDIA GeForce GTX 1650 4GB")])?.gpu;
    expect(gpu).toMatchObject({ model: "GTX 1650", vramGb: null });
  });

  it("un texto que el lector del directorio no reconoce no es un dato", () => {
    // La etiqueta de una Lenovo: se lee bien y no nombra ningún procesador conocido.
    expect(specsOf([finding("cpu", "CPU: Intel ICP 847", "Intel ICP 847", 0, "etiqueta")])).toBeNull();
  });

  it("la memoria: nominal, utilizable, en megas y por módulos", () => {
    expect(ramCapacity(16, "RAM instalada 16,0 GB (15,8 GB utilizable)")).toBe(16);
    expect(ramCapacity(8, "Memoria 7,9 GB")).toBe(8);
    expect(ramCapacity(16, "Memoria: 16384MB RAM")).toBe(16);
    expect(ramCapacity(32, "MEMORIAS: 32GB RAM (2x16GB) KINGSTON FURY 3200MHz")).toBe(32);
    // La factura cuenta módulos: el total es el mismo diga el modelo el módulo o el total.
    const invoice = "4434 KF560C40BBA-16 Memoria Kingston Fury Beast RGB 16gb DDR5 6000Mhz (cantidad 2)";
    expect(ramCapacity(16, invoice)).toBe(32);
    expect(ramCapacity(32, invoice)).toBe(32);
    // «DDR4» no es una cantidad de módulos, y un número que no está no se inventa.
    expect(ramCapacity(16, "Memoria 4 GB DDR4 2400")).toBeNull();
    expect(ramCapacity(32, "RAM instalada 16,0 GB")).toBeNull();
    expect(specsOf([finding("ram", invoice, "16 GB DDR5", 0, "caja_o_ficha")])).toMatchObject({ ramGb: 32, ramType: "ddr5" });
  });

  it("el disco: la capacidad comercial se calcula acá, no la dice el modelo", () => {
    expect(driveCapacity(1000, "932 GB HDD")).toBe(1000);
    expect(driveCapacity(1000, "HDD: 1T")).toBe(1000);
    expect(driveCapacity(2000, "Disco 1,82 TB")).toBe(2000);
    expect(driveCapacity(1000, "HS-SSD-FUTURE 1024G")).toBe(1000);
    // El modelo dijo 256 por «232 GB»: son 250.
    expect(driveCapacity(256, "Capacidad: 249.481.392.128 bytes 232 GB")).toBe(250);
    expect(driveCapacity(320, "Capacidad: 319.965.622.272 bytes 297 GB")).toBe(320);
    expect(driveCapacity(256, "Disco local (C:) - 237 GB")).toBe(256);
    // Una partición de 100 GB no es ningún disco que se venda.
    expect(driveCapacity(120, "Disco local (C:) 100 GB")).toBeNull();
    expect(driveCapacity(500, "SSD Kingston A400 240GB")).toBeNull();
  });

  it("dos fotos del mismo rango que se contradicen anulan el campo; el resto queda", () => {
    const specs = specsOf([
      finding("cpu", "Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", "Intel Core i5-10400", 0),
      finding("cpu", "AMD Ryzen 5 5600X 6-Core Processor", "AMD Ryzen 5 5600X", 1),
      finding("ram", "RAM instalada 16,0 GB", "16 GB", 0),
    ]);
    expect(specs?.cpu).toBeNull();
    expect(specs?.ramGb).toBe(16);
  });

  it("la pantalla del sistema manda sobre la etiqueta, y una foto de menor rango sólo precisa", () => {
    // La etiqueta de fábrica dice 4 GB; el equipo hoy tiene 8.
    const upgraded = specsOf([finding("ram", "RAM: 4G", "4 GB", 0, "etiqueta"), finding("ram", "RAM instalada 8,00 GB", "8 GB", 1)]);
    expect(upgraded?.ramGb).toBe(8);
    expect(upgraded?.photos.ram).toBe("fb/100/b.jpg");
    // La calcomanía dice la familia y la captura de la tienda dice cuál.
    const refined = specsOf(
      [finding("cpu", "CORE i7", "Intel Core i7", 0, "etiqueta"), finding("cpu", "Notebook Gamer MSI Katana 15 HX Intel Core i7-14650HX 16GB DDR5", "Intel Core i7-14650HX", 1, "captura_web")],
      "notebook"
    );
    expect(refined?.cpu?.slug).toBe("cpu:i7-14650hx");
    // …pero no la contradice.
    const other = specsOf([finding("cpu", "CORE i7", "Intel Core i7", 0, "etiqueta"), finding("cpu", "AMD Ryzen 5 5600X", "AMD Ryzen 5 5600X", 1, "captura_web")]);
    expect(other?.cpu).toMatchObject({ family: "core-i7", slug: null });
  });

  it("con la integrada y la dedicada en la misma pantalla, la placa es la dedicada", () => {
    const specs = specsOf([finding("gpu", "GPU 0 Intel(R) UHD Graphics 630", "Intel UHD Graphics 630"), finding("gpu", "GPU 1 NVIDIA GeForce GTX 1650", "NVIDIA GeForce GTX 1650")], "notebook");
    expect(specs?.gpu).toMatchObject({ integrated: false, model: "GTX 1650" });
  });

  it("pulgadas, fuente y mother, con sus números en el renglón", () => {
    expect(specsOf([finding("screen", '21.5"LED Panel', "21.5 pulgadas", 0, "caja_o_ficha")], "all-in-one")?.screenInches).toBe(21.5);
    const desktop = specsOf([
      finding("psu", "Fuente Corsair RM850x 850W 80 Plus Gold", "Fuente 850 W", 0, "caja_o_ficha"),
      finding("motherboard", "Mother Gigabyte X870 Eagle WiFi7", "Gigabyte X870 Eagle WiFi7", 0, "caja_o_ficha"),
    ]);
    expect(desktop).toMatchObject({ psuWatts: 850, chipset: "x870" });
  });

  it("un dato atribuido a una foto que no está entre las mandadas no cuenta", () => {
    expect(photoSpecsOf({ findings: [finding("ram", "16 GB", "16 GB", 4)], sent: sent(2) }, "desktop")).toBeNull();
  });
});

describe("la foto completa lo que el texto no dice", () => {
  const photos = (findings: PhotoFinding[]) => (kind: ComputerKind) => photoSpecsOf({ findings, sent: sent(6) }, kind);
  const about = [
    finding("cpu", "Procesador Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", "Intel Core i5-10400", 2),
    finding("ram", "RAM instalada 16,0 GB (15,8 GB utilizable)", "16 GB", 2),
    finding("storage", "Kingston SA400S37480G 447 GB", "SSD 480 GB", 3),
    finding("gpu", "NVIDIA GeForce GTX 1650", "NVIDIA GeForce GTX 1650", 3),
  ];

  it("un aviso sin una sola pieza escrita pasa a tener índice de rendimiento", () => {
    const text = readComputerSpecs({ title: "PC GAMER", description: "Vendo por viaje, escucho ofertas" });
    expect(performanceOf(text)).toBeNull();
    const specs = readComputerSpecs({ title: "PC GAMER", description: "Vendo por viaje, escucho ofertas", photos: photos(about) });
    expect(specs).toMatchObject({ cpu: { slug: "cpu:i5-10400", basis: "photo" }, gpu: { model: "GTX 1650", basis: "photo" }, ramGb: 16, storage: [{ type: "ssd", gb: 480 }], basis: { ram: "photo", storage: "photo" } });
    expect(specs.photoRead).toEqual({ fields: ["cpu", "gpu", "ram", "storage"], photo: "fb/100/c.jpg" });
    expect(performanceOf(specs)?.score).toBeGreaterThan(20);
  });

  it("lo que el texto dice, queda: la foto sólo llena los huecos", () => {
    const specs = readComputerSpecs({ title: "PC Ryzen 5 5600 32gb ram", description: "ssd 1tb nvme", photos: photos(about) });
    expect(specs).toMatchObject({ cpu: { slug: "cpu:ryzen-5-5600", basis: "title" }, ramGb: 32, basis: { ram: "title", storage: "description" } });
    expect(specs.storage).toEqual([{ type: "nvme", gb: 1000 }]);
    // Lo único que el texto no decía era la placa.
    expect(specs.photoRead).toEqual({ fields: ["gpu"], photo: "fb/100/d.jpg" });
  });

  it("un «i5» del título se completa con el modelo de la foto, si es de la misma familia", () => {
    const same = readComputerSpecs({ title: "Notebook HP i5 8gb", photos: photos(about) });
    expect(same.cpu).toMatchObject({ slug: "cpu:i5-10400", basis: "photo" });
    const other = readComputerSpecs({ title: "Notebook HP i7 8gb", photos: photos(about) });
    expect(other.cpu).toMatchObject({ family: "core-i7", slug: null, basis: "title" });
  });

  it("una integrada leída en la foto no afirma que no haya dedicada", () => {
    const specs = readComputerSpecs({ title: "MacBook Air 2020", photos: photos([finding("gpu", "Gráficos Intel Iris Plus Graphics 1536 MB", "Intel Iris Plus Graphics", 1)]) });
    expect(specs.gpu).toMatchObject({ integrated: true, inferred: true, basis: "photo" });
  });

  it("una pieza suelta no toma nada de sus fotos, y sin fotos nada cambia", () => {
    const part = readComputerSpecs({ title: "Memoria ram ddr4", photos: photos(about) });
    expect(part.kind).toBe("ram");
    expect(part.cpu).toBeNull();
    expect(part.photoRead).toBeUndefined();
    expect(readComputerSpecs({ title: "PC GAMER", photos: () => null }).photoRead).toBeUndefined();
  });
});

describe("del aviso a la fila pública", () => {
  const raw = (id: string, title: string, price: number, over: Partial<RawComputerListing> = {}): RawComputerListing => ({
    slug: `fb-${id}`, source: "facebook", sourceId: id, url: `https://www.facebook.com/marketplace/item/${id}/`, title, price, currency: "UYU", image: null,
    location: "Montevideo, Uruguay", category: null, condition: null, officialStore: false, sellerId: null, firstSeen: "2026-12-17", lastSeen: "2026-12-18", ...over,
  });
  const detail = (id: string, description: string): FacebookComputerDetail => ({ id, readAt: "2026-12-18T00:00:00Z", found: true, description, attributes: {}, createdAt: null, gone: false });
  const findings = [
    finding("cpu", "Procesador Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", "Intel Core i5-10400", 1),
    finding("ram", "RAM instalada 16,0 GB", "16 GB", 1),
  ];
  const raws = [raw("700000001", "Computadora de escritorio", 12_000), raw("700000002", "Computadora de escritorio", 12_500)];
  const details = new Map(raws.map((entry) => [entry.sourceId, detail(entry.sourceId, "Funciona perfecto, se entrega con cables")]));
  const reads = new Map([["fb-700000001", { found: true, findings, sent: sent(2) }]]);

  it("la fila dice qué salió de una foto y de cuál; la que no tiene lectura queda como estaba", () => {
    const rows = buildComputerCatalog({ read: readListings(raws, details, reads), table: new Map(), notebookRefs: new Map(), usdUyu: 40, day: "2026-12-18" });
    const [withPhoto, without] = [rows.find((row) => row.slug === "fb-700000001")!, rows.find((row) => row.slug === "fb-700000002")!];
    expect(withPhoto).toMatchObject({ cpu: { slug: "cpu:i5-10400", basis: "photo" }, ramGb: 16, photoRead: { fields: ["cpu", "ram"], photo: "fb/100/b.jpg" } });
    expect(withPhoto.performance).not.toBeNull();
    expect(without).toMatchObject({ cpu: null, ramGb: null, photoRead: null, performance: null });
  });

  it("una lectura fallida (`found: false`) no aporta nada", () => {
    const failed = new Map([["fb-700000001", { found: false, findings, sent: sent(2) }]]);
    expect(readListings(raws, details, failed)[0]!.specs.photoRead).toBeUndefined();
  });

  it("una oportunidad que depende de una foto nunca es sólida", () => {
    const part = (label: string, usedUsd: number) => ({ role: "cpu", slug: label, label, newUsd: usedUsd * 2, newN: 5, usedUsd, usedN: 5, usedFromNew: false, usedSlug: label, estimated: false });
    const input: OpportunityInput = {
      kind: "desktop", source: "facebook", priceUsd: 300, currencyInferred: false, faults: [], detailRead: true, ageDays: 0, comparables: null,
      valuation: { parts: [part("cpu:i5-10400", 200), part("gpu:gtx-1650", 250)], usedTotalUsd: 450 } as unknown as Valuation,
    };
    expect(opportunityOf(input)?.tier).toBe("solida");
    expect(opportunityOf({ ...input, photoRead: true })?.tier).toBe("exploratoria");
  });
});

describe("la cola", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const listing = (id: string, title: string, firstSeen = "2026-12-17", over: Partial<RawComputerListing> = {}) => ({
    raw: { slug: `fb-${id}`, source: "facebook" as const, sourceId: id, firstSeen, lastSeen: "2026-12-18", ...over },
    specs: readComputerSpecs({ title }),
  });

  it("qué le falta a un aviso", () => {
    expect(photoNeed(readComputerSpecs({ title: "PC GAMER" }))).toBe(1);
    expect(photoNeed(readComputerSpecs({ title: "Notebook HP i5 8gb" }))).toBe(2);
    expect(photoNeed(readComputerSpecs({ title: "PC i5 10400 16gb ram" }))).toBe(2);
    expect(photoNeed(readComputerSpecs({ title: "PC i5 10400 16gb ram ssd 480gb" }))).toBe(0);
    // Una pieza suelta nunca: su foto es la pieza.
    expect(photoNeed(readComputerSpecs({ title: "Memoria ram ddr4" }))).toBe(0);
  });

  it("primero los que no tienen nada, los nunca mirados y los más nuevos", () => {
    const listings = [
      listing("1", "Notebook HP i5 8gb"),
      listing("2", "PC GAMER", "2026-12-15"),
      listing("3", "PC GAMER", "2026-12-18"),
      listing("4", "Laptop", "2026-12-18"),
      listing("5", "PC i5 10400 16gb ram ssd 480gb"),
      listing("6", "PC GAMER", "2026-12-18", { source: "mercadolibre" }),
      listing("7", "PC GAMER", "2026-12-18", { lastSeen: "2026-12-10" }),
      listing("8", "PC GAMER", "2026-12-18"),
    ];
    const galleries = new Map(["1", "2", "3", "4", "5", "6", "7"].map((id) => [id, [`fb/${id}/a.jpg`, `fb/${id}/b.jpg`]]));
    const reads = new Map([["fb-4", { version: 0, found: true, photoSig: photoSig(["fb/4/a.jpg", "fb/4/b.jpg"]), nextTryAt: null, failures: 0 }]]);
    const queue = buildPhotoQueue({ listings, galleries, reads, freshCut: "2026-12-14", now });
    // 5 lo dice todo, 6 es de Mercado Libre, 7 ya no se publica, 8 no tiene fotos copiadas.
    // 4 se leyó con una versión vieja de la pregunta: vuelve, detrás de los nunca mirados.
    expect(queue.map((subject) => subject.slug)).toEqual(["fb-3", "fb-2", "fb-4", "fb-1"]);
    expect(queue[0]).toMatchObject({ itemId: "3", kind: "desktop", need: 1, photos: ["fb/3/a.jpg", "fb/3/b.jpg"], failures: 0 });
  });

  it("lo ya leído no se vuelve a mirar, salvo que cambien las fotos; una falla espera su turno", () => {
    const listings = [listing("1", "PC GAMER"), listing("2", "PC GAMER"), listing("3", "PC GAMER"), listing("4", "PC GAMER")];
    const names = (id: string) => [`fb/${id}/a.jpg`];
    const galleries = new Map(["1", "2", "3", "4"].map((id) => [id, names(id)]));
    const reads = new Map([
      ["fb-1", { version: COMPUTER_PHOTOS_VERSION, found: true, photoSig: photoSig(names("1")), nextTryAt: null, failures: 0 }],
      ["fb-2", { version: COMPUTER_PHOTOS_VERSION, found: true, photoSig: photoSig(["fb/2/vieja.jpg"]), nextTryAt: null, failures: 0 }],
      ["fb-3", { version: COMPUTER_PHOTOS_VERSION, found: false, photoSig: photoSig(names("3")), nextTryAt: "2026-12-19T00:00:00.000Z", failures: 1 }],
      ["fb-4", { version: COMPUTER_PHOTOS_VERSION, found: false, photoSig: photoSig(names("4")), nextTryAt: "2026-12-18T00:00:00.000Z", failures: 2 }],
    ]);
    const queue = buildPhotoQueue({ listings, galleries, reads, freshCut: "2026-12-14", now });
    expect(queue.map((subject) => [subject.slug, subject.failures])).toEqual([["fb-2", 0], ["fb-4", 2]]);
  });

  it("la huella no depende del orden, y cada falla espera más", () => {
    expect(photoSig(["b", "a"])).toBe(photoSig(["a", "b"]));
    expect(photoSig(["a"])).not.toBe(photoSig(["a", "b"]));
    const days = (iso: string) => Math.round((Date.parse(iso) - now.getTime()) / 86_400_000);
    expect([1, 2, 3, 4, 9].map((failures) => days(nextPhotoTry("no_answer", failures, now)))).toEqual([1, 3, 7, 30, 30]);
    expect(days(nextPhotoTry("no_photos", 1, now))).toBe(30);
  });
});

// Lo que la sonda de Gemini (18/12/2026, las mismas 27 galerías) mostró que el filtro dejaba pasar.
describe("lo que el renglón no escribe no se acepta", () => {
  it("la familia del procesador tiene que estar escrita, o el renglón alcanzar solo", () => {
    // La etiqueta de una Lenovo C240: el modelo devolvió «Intel Celeron 847». Acertó de memoria.
    expect(specsOf([finding("cpu", "CPU: Intel ICP 847", "Intel Celeron 847", 0, "etiqueta")], "all-in-one")).toBeNull();
    expect(specsOf([finding("cpu", "Procesador Intel Celeron CPU 847 @ 1.10GHz", "Intel Celeron 847")], "all-in-one")?.cpu?.slug).toBe("cpu:celeron-847");
    expect(specsOf([finding("cpu", "Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", "Intel Core i5-10400")])?.cpu?.slug).toBe("cpu:i5-10400");
    expect(specsOf([finding("cpu", "10400 2.90GHz", "Intel Core i5-10400")])).toBeNull();
  });

  it("la serie de la placa también", () => {
    expect(specsOf([finding("gpu", "5070 12GB", "NVIDIA GeForce RTX 5070 12GB")])).toBeNull();
    expect(specsOf([finding("gpu", "GPU MSI GeForce RTX 5070 Shadow 3X OC 12GB", "MSI GeForce RTX 5070 12GB", 0, "caja_o_ficha")])?.gpu?.slug).toMatch(/^gpu:rtx-5070/);
  });

  it("el espacio libre no es la capacidad de un disco", () => {
    expect(driveCapacity(264, "264 GB disponibles")).toBeNull();
    expect(driveCapacity(120, "120 GB libres")).toBeNull();
    expect(driveCapacity(120, "Espacio libre: 120 GB")).toBeNull();
    expect(driveCapacity(1000, "875 GB disponibles de 930 GB")).toBe(1000);
    // Un número que no es un tamaño de disco pasa por la cuenta, no se publica tal cual.
    expect(driveCapacity(300, "297 GB")).toBe(320);
    expect(driveCapacity(264, "264 GB")).toBeNull();
  });

  it("el tipo de disco sólo si el renglón lo escribe", () => {
    expect(specsOf([finding("storage", "Disco local (C:) - 237 GB", "SSD 240 GB")], "notebook")?.storage).toEqual([{ type: "unknown", gb: 256 }]);
    expect(specsOf([finding("storage", "875 GB disponibles de 930 GB", "HDD 1 TB")], "notebook")?.storage).toEqual([{ type: "unknown", gb: 1000 }]);
    expect(specsOf([finding("storage", "SSD Kingston FURY Renegade PCIe 4.0 NVMe M.2 1Tb", "SSD NVMe 1 TB", 0, "caja_o_ficha")])?.storage).toEqual([{ type: "nvme", gb: 1000 }]);
    // El Administrador de dispositivos nombra el aparato: de qué tipo es ese modelo no es una suposición.
    expect(specsOf([finding("storage", "Kingston SA400S37480G 447 GB", "SSD 480 GB")])?.storage).toEqual([{ type: "ssd", gb: 480 }]);
    expect(specsOf([finding("storage", "Disco 1000GB 7200rpm", "HDD 1 TB")])?.storage).toEqual([{ type: "hdd", gb: 1000 }]);
    expect(specsOf([finding("storage", "Almacenamiento 1000GB", "SSD 1 TB")])?.storage).toEqual([{ type: "unknown", gb: 1000 }]);
  });
});

describe("quién lee las fotos", () => {
  const answer = (model: string) => ({ raw: {}, model, costUsd: 0, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } });
  const setup = (opts: { claude?: Array<"ok" | "null" | "out">; geminiMax?: number; geminiKey?: boolean } = {}) => {
    const script = [...(opts.claude ?? [])];
    let claudeUp = true;
    const calls = { claude: 0, gemini: 0, configured: 0 };
    const askClaude: PhotoAsk = async () => {
      calls.claude++;
      const next = script.shift() ?? "ok";
      if (next === "out") claudeUp = false;
      return next === "ok" ? answer("claude") : null;
    };
    const asker = createPhotoAsker({
      claudeAvailable: () => claudeUp,
      askClaude,
      geminiConfigured: () => (calls.configured++, opts.geminiKey ?? true),
      askGemini: async () => (calls.gemini++, answer("gemini")),
      geminiMax: opts.geminiMax ?? 2,
    });
    return { asker, calls, claudeDown: () => (claudeUp = false) };
  };

  it("mientras Claude contesta, Gemini no se toca", async () => {
    const { asker, calls } = setup();
    expect((await asker.ask([]))?.model).toBe("claude");
    expect(calls).toMatchObject({ claude: 1, gemini: 0 });
    expect(asker.geminiUsed()).toBe(0);
  });

  it("una respuesta mala de Claude que sigue en pie es una falla del aviso, no un pase a Gemini", async () => {
    const { asker, calls } = setup({ claude: ["null"] });
    expect(await asker.ask([])).toBeNull();
    expect(calls.gemini).toBe(0);
    expect(asker.available()).toBe(true);
  });

  it("si Claude se queda sin claves en esa llamada, el mismo aviso lo lee Gemini", async () => {
    // El 18/12/2026: dos claves en su tope mensual y la tercera sin crédito; 946 avisos en cola.
    const { asker, calls } = setup({ claude: ["out"] });
    expect((await asker.ask([]))?.model).toBe("gemini");
    expect((await asker.ask([]))?.model).toBe("gemini");
    expect(calls).toMatchObject({ claude: 1, gemini: 2 });
  });

  it("Gemini tiene tope por corrida: agotado, nadie contesta y la corrida corta sin culpar al aviso", async () => {
    const { asker, calls, claudeDown } = setup({ geminiMax: 1 });
    claudeDown();
    expect(asker.available()).toBe(true);
    expect((await asker.ask([]))?.model).toBe("gemini");
    expect(asker.available()).toBe(false);
    expect(await asker.ask([])).toBeNull();
    expect(calls.gemini).toBe(1);
    expect(asker.geminiUsed()).toBe(1);
  });

  it("con tope 0 o sin clave de Gemini no hay respaldo, y la clave se pregunta una sola vez", async () => {
    const off = setup({ geminiMax: 0 });
    off.claudeDown();
    expect(off.asker.available()).toBe(false);
    expect(await off.asker.ask([])).toBeNull();
    expect(off.calls).toMatchObject({ gemini: 0, configured: 0 });

    const noKey = setup({ geminiKey: false });
    noKey.claudeDown();
    expect(noKey.asker.available()).toBe(false);
    expect(await noKey.asker.ask([])).toBeNull();
    expect(noKey.asker.available()).toBe(false);
    expect(noKey.calls).toMatchObject({ gemini: 0, configured: 1 });
  });
});

describe("currency-computadoras-photos", () => {
  const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");

  it("corre cada hora al minuto 31, como un solo proceso, y arranca con el deploy", () => {
    const app = require(path.join(ROOT, "ecosystem.config.js")).apps.find((entry: { name: string }) => entry.name === "currency-computadoras-photos");
    expect(app).toMatchObject({ script: "dist/sync_computadoras_photos.js", cron_restart: "31 * * * *", autorestart: false, exec_mode: "fork" });
    expect(read("scripts/deploy-backend.sh")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-computadoras-photos\b[^)]*\)/);
  });

  it("lee con Claude y con Gemini sólo de respaldo acotado; no le pide nada a Facebook y no escribe el catálogo", () => {
    const job = read("sync_computadoras_photos.ts");
    // El enrutador común (classes/llm) cae a Gemini en CADA respuesta nula de Claude y sin tope.
    expect(job).not.toMatch(/from\s+["'][^"']*(classes\/llm|facebook\/(browser|instances|search))["']/i);
    expect(job).toMatch(/from\s+["']\.\/classes\/anthropic["']/);
    expect(job).toMatch(/createPhotoAsker\(/);
    expect(job).toMatch(/COMPUTADORAS_PHOTOS_GEMINI_MAX/);
    const sources = [job, read("classes/computadoras/photos/store.ts")].join("\n");
    expect(sources).not.toMatch(/ComputerCatalogModel|ComputerListingModel|\bpublish\(/);
  });

  it("lo que se transcribió de una foto no llega a la fila pública", () => {
    const row = fs.readFileSync(path.join(ROOT, "classes/computadoras/types.ts"), "utf8").split("export interface ComputerCatalogRow")[1]!.split("\n}")[0]!;
    expect(row).toMatch(/photoRead: PhotoRead \| null/);
    expect(row).not.toMatch(/findings|PhotoFinding|ComputerPhotoRead/);
  });
});
