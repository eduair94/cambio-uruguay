import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ABROAD_KEEP_DAYS, abroadAlive, abroadDue, abroadQuery, abroadSearches, abroadTargets, credibleAbroad, mergeAbroad, readAbroadResults } from "../../classes/computadoras/abroad";
import type { AbroadPrice, BuildGrid, PartOffer } from "../../classes/computadoras/types";

const ROOT = path.join(__dirname, "..", "..");
const NOW = new Date("2026-12-23T12:00:00Z");
const DAY = "2026-12-23";
const labels = new Map([
  ["cpu:i5-12400f", "Intel Core i5-12400F"],
  ["cpu:ryzen-5-5600x", "AMD Ryzen 5 5600X"],
  ["storage:nvme:1000", "SSD NVMe 1 TB"],
  ["ram:ddr4:16", "16 GB DDR4"],
  ["gpu:rtx-3060", "NVIDIA RTX 3060"],
]);
let serial = 0;
const amazon = (title: string, price_from: number | null) => ({ title, price_from, currency: "USD", data_asin: `B0${serial++}`, image_url: null });
const ebay = (title: string, price: number, seller = "eBay - tienda") => ({ title, price, currency: "USD", seller });

// Los títulos son de respuestas reales de DataForSEO del 23/12/2026.
describe("lo que se lee de Amazon y de eBay", () => {
  it("«Desktop Processor» es un procesador, y una computadora entera no", () => {
    const rows = readAbroadResults(
      [
        amazon("Core i5-12400F Desktop Processor 18M Cache, up to 4.40 GHz", 150),
        amazon("Core i5 [12th Gen] i5-12400F Hexa-core [6 Core] 2.50 GHz Processor - OEM Pack", 144),
        amazon("Desktop Computer with Intel Core i5-12400F, for Home Use, Remote Work", 799),
        amazon("CPU/Core i5-12400F 4.40GHZ LGA1700 Tray", null),
      ],
      "amazon", DAY, labels
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ slug: "cpu:i5-12400f", store: "amazon", condition: "new", usd: 144, n: 2, day: DAY });
    expect(rows[0]!.url).toMatch(/^https:\/\/www\.amazon\.com\/dp\/B0\d+$/);
  });

  it("lo de eBay nunca cuenta como nuevo, y un solo aviso en otra tienda no es un precio", () => {
    const rows = readAbroadResults(
      [
        ebay("Used Amd Ryzen 5 5600x R5 5600x 6-core 12-thread 3.7-4.6ghz Am4 Cpu", 139.99, "eBay"),
        ebay("Amd Ryzen 5 5600x Processor", 142),
        ebay("AMD Ryzen 5 5600x AM4 R5 Six-core 100-00000065 Desktop Processor", 150),
        ebay("AMD Ryzen 5 5600X Socket AM4 3.7GHz", 90, "Mercari"),
        ebay("Ice Rider Calyrex VMAX", 40),
      ],
      "google", DAY, labels
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ slug: "cpu:ryzen-5-5600x", store: "ebay", condition: "used", n: 3 });
    // La fuente no da la dirección del aviso: lleva a la búsqueda.
    expect(rows[0]!.url).toContain("ebay.com/sch/i.html?_nkw=AMD%20Ryzen%205%205600X");
  });

  it("de otra tienda vale lo usado y lo reacondicionado; lo nuevo y las subastas no", () => {
    const rows = readAbroadResults(
      [
        ebay("Buy Refurbished NVIDIA GeForce RTX 3060 12GB RAM Excellent", 419.09, "ItsWorthMore"),
        ebay("Buy Refurbished NVIDIA GeForce RTX 3060 12GB RAM Very Good", 339.99, "ItsWorthMore"),
        ebay("Recertified - MSI GeForce RTX 3060 Graphics Card", 380, "Newegg.com - soft_9"),
        ebay("Gigabyte GeForce RTX 3060 WINDFORCE OC Graphics Card", 399.99, "Newegg.com"),
        ebay("Used GeForce RTX 3060 Graphics Card", 50, "Whatnot"),
        ebay("Recertified - Custom - Ryzen 5 9000 Series - RTX 3060 Ti - 1TB SSD - 16GB DDR5 Memory", 1299.99, "Newegg.com - Computer Headquarters"),
      ],
      "google", DAY, labels
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ slug: "gpu:rtx-3060", store: "other", seller: "ItsWorthMore", condition: "used", usd: 340, n: 2 });
    expect(rows[0]!.url).toBe("https://www.google.com/search?q=ItsWorthMore%20NVIDIA%20RTX%203060");
  });

  it("un aviso suelto en cada tienda no es un precio, tampoco en eBay", () => {
    const one = (seller: string, price: number) => ebay("Refurbished MSI GeForce RTX 3060 Graphics Card", price, seller);
    expect(readAbroadResults([one("eBay - a", 400), one("ItsWorthMore", 390), one("Newegg.com", 380), one("", 385)], "google", DAY, labels)).toEqual([]);
  });

  it("un lote, uno para repuestos y una memoria de notebook no son la pieza", () => {
    expect(readAbroadResults([ebay("Lot 2 Mix Intel Core I5-12400f 2.50ghz Srl4w Cpu Processor", 90), ebay("Intel Core i5-12400f for parts not working", 20), ebay("Lots of Intel i5-12400f", 30)], "google", DAY, labels)).toEqual([]);
    expect(readAbroadResults([amazon("A-Tech DDR4 RAM 16GB 3200MHz PC4-25600 SODIMM Laptop Memory", 114), amazon("Crucial 16GB DDR4 Laptop Memory", 90)], "amazon", DAY, labels)).toEqual([]);
  });

  it("el repuesto que se titula «With… RTX 3060» no es la placa", () => {
    const fan = "With Gigabyte Geforce Rtx 3060/3050 Oc Low Profile 8g Graphics Card,";
    expect(readAbroadResults([ebay(fan, 41), ebay(fan, 46), ebay(fan, 48)], "google", DAY, labels)).toEqual([]);
  });

  it("los ventiladores que trae una placa no la descartan, y lo reacondicionado es usado", () => {
    const rows = readAbroadResults(
      [
        amazon("PNY GeForce RTX 3060 XLR8 Gaming Dual Fan Graphics Card (Renewed)", 410),
        amazon("ZOTAC Gaming GeForce RTX 3060 Twin Edge OC Graphics Card (Renewed Premium)", 420),
        amazon("MSI GeForce RTX 3060 VENTUS 2X Graphics Card, 2X Fans", 430),
        amazon("Gigabyte GeForce RTX 3060 WINDFORCE OC Graphics Card", 400),
      ],
      "amazon", DAY, labels
    );
    expect(rows.map((row) => [row.condition, row.usd]).sort()).toEqual([["new", 400], ["used", 410]]);
  });

  it("uno muy por debajo del resto no encabeza, y con un solo aviso no hay precio", () => {
    const rows = readAbroadResults([amazon("Fanxiang 1TB NVMe SSD M.2 2280", 19), amazon("Patriot P300 1TB NVMe SSD M.2", 136), amazon("ADATA Legend 710 1TB NVMe SSD M.2", 148)], "amazon", DAY, labels);
    expect(rows[0]).toMatchObject({ slug: "storage:nvme:1000", usd: 136, n: 2 });
    expect(readAbroadResults([amazon("Patriot P300 1TB NVMe SSD M.2", 136)], "amazon", DAY, labels)).toEqual([]);
  });
});

describe("a qué modelo le toca", () => {
  const offer = (id: string, slug: string, facts = {}): PartOffer => ({ id, slug, role: slug.split(":")[0], label: slug, facts }) as unknown as PartOffer;
  const offers = [offer("a", "cpu:i5-12400f"), offer("b", "gpu:rtx-3060"), offer("c", "gpu:rtx-3060"), offer("d", "psu:650"), offer("e", "ram:ddr4-sodimm:16", { sodimm: true }), offer("f", "storage:hdd:1000", { driveType: "hdd" })];
  const grid = { builds: [{ parts: [{ offer: "a" }, { offer: "d" }] }] } as unknown as BuildGrid;

  it("primero lo que arma la grilla; fuentes, memorias de notebook y discos rígidos, nunca", () => {
    expect(abroadTargets(offers, grid).map((target) => [target.slug, target.inGrid])).toEqual([["cpu:i5-12400f", true], ["gpu:rtx-3060", false]]);
  });

  it("no repite lo que está en vuelo ni lo que se leyó hace poco", () => {
    const targets = abroadTargets(offers, grid);
    const due = (asked: Record<string, string>, pending: string[] = []) => abroadDue(targets, { asked, pending: pending.map((slug) => ({ id: "x", source: "google", slug, at: NOW.toISOString() })) }, NOW).map((target) => target.slug);
    expect(due({})).toEqual(["cpu:i5-12400f", "gpu:rtx-3060"]);
    expect(due({}, ["cpu:i5-12400f"])).toEqual(["gpu:rtx-3060"]);
    // Cinco días: la grilla ya venció (4) y el resto no (8).
    expect(due({ "cpu:i5-12400f": "2026-12-18T12:00:00Z", "gpu:rtx-3060": "2026-12-18T12:00:00Z" })).toEqual(["cpu:i5-12400f"]);
  });

  it("un pedido que nunca contestó se suelta", () => {
    const task = (at: string) => ({ id: at, source: "amazon" as const, slug: "cpu:x", at });
    expect(abroadAlive([task("2026-12-23T01:00:00Z"), task("2026-12-20T01:00:00Z")], NOW)).toHaveLength(1);
  });

  it("la pregunta va en inglés y nombra a eBay sólo para Google", () => {
    expect(abroadQuery("ram:ddr4:16", "16 GB DDR4", "amazon")).toBe("DDR4 16GB desktop memory UDIMM");
    expect(abroadQuery("storage:nvme:1000", "SSD", "google")).toBe("ebay 1TB NVMe M.2 SSD");
    expect(abroadQuery("cpu:i5-12400f", "Intel Core i5-12400F", "google")).toBe("ebay Intel Core i5-12400F processor");
  });

  it("las otras tiendas de usados se preguntan sólo por los procesadores y placas de la grilla", () => {
    const target = (slug: string, inGrid: boolean) => ({ slug, label: slug, inGrid });
    const searches = abroadSearches([target("gpu:a", true), target("gpu:b", false), target("storage:nvme:1000", true)]);
    expect(searches.map(({ search, targets }) => [search, targets.length])).toEqual([["amazon", 3], ["google", 3], ["refurbished", 1]]);
    expect(abroadQuery("gpu:a", "NVIDIA RTX 3060", "refurbished")).toBe("refurbished NVIDIA RTX 3060 graphics card");
  });
});

describe("lo guardado", () => {
  const row = (over: Partial<AbroadPrice>): AbroadPrice => ({ slug: "cpu:i5-12400f", role: "cpu", label: "A", store: "amazon", condition: "new", usd: 100, medianUsd: 110, n: 5, title: "Intel Core i5-12400F", url: "https://x", image: null, day: DAY, ...over });

  it("lo del día pisa, una muestra más chica del mismo día no, y lo vencido sale", () => {
    expect(mergeAbroad([row({ day: "2026-12-20", usd: 90 })], [row({ n: 2 })], NOW)[0]!.usd).toBe(100);
    expect(mergeAbroad([row({ usd: 90 })], [row({ n: 2 })], NOW)[0]!.usd).toBe(90);
    const old = new Date(NOW.getTime() - (ABROAD_KEEP_DAYS + 1) * 86_400_000).toISOString().slice(0, 10);
    expect(mergeAbroad([row({ day: old })], [], NOW)).toEqual([]);
  });

  it("lo guardado que hoy se lee como otra pieza sale sin esperar la relectura", () => {
    const sata = row({ slug: "storage:nvme:1000", role: "storage", title: "Megapc 1TB M.2 SATA III 2280 SSD, NOT for NVMe Slots" });
    const nvme = row({ slug: "storage:nvme:1000", role: "storage", store: "other", title: "Patriot P300 1TB NVMe SSD M.2" });
    expect(mergeAbroad([sata, nvme], [], NOW)).toEqual([nvme]);
  });

  it("lo que se leyó bien sigue estando en la corrida siguiente, aunque el título original dijera «Desktop Processor»", () => {
    const read = readAbroadResults(
      [
        amazon("Core i5-12400F Desktop Processor 18M Cache, up to 4.40 GHz", 150),
        amazon("Core i5 [12th Gen] i5-12400F Hexa-core [6 Core] 2.50 GHz Processor - OEM Pack", 144),
        amazon("Patriot P300 1TB NVMe SSD M.2", 136),
        amazon("ADATA Legend 710 1TB NVMe SSD M.2", 148),
        amazon("ZOTAC Gaming GeForce RTX 3060 Twin Edge OC Graphics Card", 420),
        amazon("Gigabyte GeForce RTX 3060 WINDFORCE OC Graphics Card", 400),
      ],
      "amazon", DAY, labels
    );
    expect(read.map((price) => price.slug).sort()).toEqual(["cpu:i5-12400f", "gpu:rtx-3060", "storage:nvme:1000"]);
    const bySlug = (rows: AbroadPrice[]) => [...rows].sort((a, b) => a.slug.localeCompare(b.slug));
    expect(bySlug(mergeAbroad(read, [], NOW))).toEqual(bySlug(read));
  });
});

describe("contra lo que cuesta acá", () => {
  const price = (slug: string, usd: number): AbroadPrice => ({ slug, usd }) as AbroadPrice;
  const local = (slug: string, priceUsd: number, extra = {}) => ({ slugs: [slug], priceUsd, credible: true, currencyInferred: false, ...extra });

  it("una fracción de lo más barato de acá no es la pieza; lo barato de verdad y lo que acá no hay, quedan", () => {
    const offers = [local("gpu:rtx-5060", 650), local("gpu:rtx-5060", 494), local("gpu:rtx-5060", 60, { credible: false }), local("cpu:i7-12700", 445)];
    const prices = [price("gpu:rtx-5060", 41), price("gpu:rtx-5060", 540), price("cpu:i7-12700", 165), price("cpu:ryzen-5-1600", 94)];
    expect(credibleAbroad(prices, offers).map((row) => row.usd)).toEqual([540, 165, 94]);
  });
});

describe("currency-computadoras-eeuu", () => {
  it("está en pm2 y en el deploy", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require(path.join(ROOT, "ecosystem.config.js")).apps.find((entry: { name: string }) => entry.name === "currency-computadoras-eeuu");
    expect(app).toMatchObject({ autorestart: false, script: "dist/sync_computadoras_eeuu.js" });
    expect(fs.readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-computadoras-eeuu\b[^)]*\)/);
  });
});
