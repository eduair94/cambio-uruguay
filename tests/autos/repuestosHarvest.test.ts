import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { CAR_PARTS, type CarPartsRecord } from "../../classes/autos/repuestos";
import {
  activeHolds, bridgeWindowOpen, harvestParts, PARTS_FILTER_REV, PARTS_HOLD_DAYS, PARTS_MAX_AGE_DAYS, partsSearchUrl, planPartsTargets, shouldReplacePartsRecord, type MlPartsPage,
} from "../../classes/autos/repuestosHarvest";

const ROOT = path.join(__dirname, "..", "..");
const now = new Date("2026-09-24T02:11:00.000Z");
const model = (marketSlug: string, adverts: number) => ({ marketSlug, brand: "Chevrolet", model: "Onix", adverts });
const readAgo = (marketSlug: string, days: number): CarPartsRecord => ({
  marketSlug, brand: "Chevrolet", model: "Onix", readAt: new Date(now.getTime() - days * 86_400_000).toISOString(), parts: [],
});
const categoryOf = (url: string): string => new URL(url).searchParams.get("category") ?? "";

describe("partsSearchUrl", () => {
  it("busca la pieza con marca y modelo dentro de su categoría", () => {
    const url = partsSearchUrl(CAR_PARTS[0]!, "Volkswagen", "Up!", "http://bridge/mercadolibre");
    expect(url).toContain("http://bridge/mercadolibre/search?");
    expect(url).toContain("category=MLU62414");
    expect(decodeURIComponent(url)).toContain("q=pastillas+freno+Volkswagen+Up");
  });
});

describe("planPartsTargets", () => {
  it("primero lo nunca leído, después lo más viejo, y lo fresco no se relee", () => {
    // Registros de la versión 2: uno de la versión 1 se relee aunque sea fresco (abajo).
    const v2 = (slug: string, days: number): CarPartsRecord => ({ ...readAgo(slug, days), version: 2, reads: [], filterRev: PARTS_FILTER_REV });
    const previous = new Map([
      ["viejo", v2("viejo", 20)],
      ["menos-viejo", v2("menos-viejo", 16)],
      ["fresco", v2("fresco", 10)],
    ]);
    const plan = planPartsTargets([model("fresco", 900), model("menos-viejo", 800), model("viejo", 50), model("nuevo", 20)], previous, now);
    expect(plan.map(target => target.marketSlug)).toEqual(["nuevo", "viejo", "menos-viejo"]);
  });

  it("entre los que no tienen calificación va primero el que más avisos tiene, no el más viejo", () => {
    const previous = new Map([["honda-wr-v", readAgo("honda-wr-v", 86)], ["volkswagen-gol", readAgo("volkswagen-gol", 20)]]);
    const plan = planPartsTargets([model("honda-wr-v", 38), model("nunca-leido", 100), model("volkswagen-gol", 900)], previous, now);
    expect(plan.map(target => target.marketSlug)).toEqual(["volkswagen-gol", "nunca-leido", "honda-wr-v"]);
  });

  it("un modelo que no se pudo guardar espera y después vuelve a la cola", () => {
    const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
    const held = { retenido: daysAgo(PARTS_HOLD_DAYS - 1), vencido: daysAgo(PARTS_HOLD_DAYS + 1), roto: "sin fecha" };
    expect(Object.keys(activeHolds(held, now))).toEqual(["retenido"]);
    const plan = planPartsTargets([model("retenido", 900), model("vencido", 50), model("roto", 20)], new Map(), now, PARTS_MAX_AGE_DAYS, held);
    expect(plan.map(target => target.marketSlug)).toEqual(["vencido", "roto"]);
  });
});

type Row = [title: string, amount: number, currency: string, seller?: number | null];
const page = (category: string, results: Row[]): MlPartsPage => ({
  paging: { total: results.length },
  filters: [{ id: "category", values: [{ id: category }] }],
  results: results.map(([title, amount, currency, seller], index) => ({
    id: `MLU${category}${index}`, title, condition: "Nuevo", price: { amount, currency },
    ...(seller === null ? {} : { seller: { id: seller ?? index % 2 } }),
  })),
});

const PADS: Row[] = [
  ["Pastillas Freno Chevrolet Onix 1.0 Delantera", 800, "UYU"],
  ["Kit Pastillas Freno Delantero Chevrolet Onix / Prisma", 1000, "UYU"],
  ["Pastillas Freno Chevrolet Onix Del.", 30, "USD"],
  ["Pastillas Freno Chevrolet Onix Trasera", 5000, "UYU"],
  ["Pastillas Freno Chevrolet Prisma", 9000, "UYU"],
];
const onlyPads = async (url: string) => page(categoryOf(url), categoryOf(url) === "MLU62414" ? PADS : []);

describe("harvestParts", () => {
  it("guarda la mediana en pesos, convierte dólares y descarta lo que no es la pieza del modelo", async () => {
    const result = await harvestParts([model("chevrolet-onix", 600)], { usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: onlyPads });
    expect(result.requests).toBe(CAR_PARTS.length);
    expect(result.records).toHaveLength(1);
    expect(result.records[0]!.parts).toHaveLength(1);
    expect(result.records[0]!.parts[0]).toMatchObject({ key: "pastillas", median: 1000, offers: 3 });
  });

  it("tres pedidos sin respuesta cortan la corrida y no guardan un modelo a medias", async () => {
    let calls = 0;
    const result = await harvestParts([model("chevrolet-onix", 600), model("otro", 10)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now,
      fetchPage: async url => (++calls <= 2 ? onlyPads(url) : null),
    });
    expect(result.records).toEqual([]);
    expect(result.note).toBe("puente sin respuesta");
    expect(calls).toBe(5);
  });

  it("un modelo cuya pieza no contesta se deja tras un reintento, sin gastar las que faltan", async () => {
    const asked: string[] = [];
    const result = await harvestParts([model("roto", 600), model("sano", 10)].map((target, index) => ({ ...target, model: index ? "Onix" : "WR-V" })), {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now,
      fetchPage: async url => {
        const q = new URL(url).searchParams.get("q") ?? "";
        asked.push(q);
        return q.includes("WR V") ? null : onlyPads(url);
      },
    });
    expect(asked.filter(q => q.includes("WR V"))).toHaveLength(2);
    expect(result.records.map(record => record.marketSlug)).toEqual(["sano"]);
    expect(result.refused).toEqual(["roto"]);
    expect(result.note).toBeNull();
  });

  it("el último de la cola también espera si el puente había contestado en la corrida", async () => {
    let calls = 0;
    const result = await harvestParts([model("roto", 600)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: async url => (++calls > 3 ? null : onlyPads(url)),
    });
    expect(result.refused).toEqual(["roto"]);
    expect(result.note).toBeNull();
  });

  it("una falla suelta se reintenta y el modelo se guarda igual", async () => {
    let calls = 0;
    const result = await harvestParts([model("chevrolet-onix", 600)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now,
      fetchPage: async url => (++calls === 5 ? null : onlyPads(url)),
    });
    expect(result.records).toHaveLength(1);
    expect(result.requests).toBe(CAR_PARTS.length + 1);
    expect(result.refused).toEqual([]);
  });

  it("si lo que se cayó fue el puente, ningún modelo queda en espera", async () => {
    const result = await harvestParts([model("a", 10), model("b", 10), model("c", 10)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: async () => null,
    });
    expect(result.note).toBe("puente sin respuesta");
    expect(result.refused).toEqual([]);
  });

  it("una respuesta sin lista de resultados es una falla, no cero ofertas", async () => {
    const result = await harvestParts([model("chevrolet-onix", 600)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: async () => ({ error: "degraded" } as MlPartsPage),
    });
    expect(result.records).toEqual([]);
    expect(result.note).toBe("puente sin respuesta");
  });

  it("una página que no aplicó la categoría pedida no cuenta", async () => {
    const result = await harvestParts([model("chevrolet-onix", 600)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: async () => page("MLU1747", PADS),
    });
    expect(result.records).toEqual([]);
  });

  it("cuando la categoría fina está vacía, Mercado Libre amplía a una mayor: cuenta lo que nombra la pieza y el modelo", async () => {
    const kits: Row[] = [
      ["Kit Cadena Distribucion C/engranaje Honda Fit Wr-v 1.5 14-25", 9000, "UYU", 1],
      ["Kit Correa Distribucion 146x20 Continental Chevrolet", 1500, "UYU", 2],
    ];
    const target = { marketSlug: "honda-wr-v", brand: "Honda", model: "WR-V", adverts: 38 };
    const result = await harvestParts([target], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now,
      fetchPage: async url => (categoryOf(url) === "MLU164771" ? page("MLU5725", kits) : page(categoryOf(url), [])),
    });
    expect(result.refused).toEqual([]);
    expect(result.records[0]!.reads!.find(read => read.key === "distribucion")!.offers.map(offer => offer.uyu)).toEqual([9000]);
  });

  it("sin vendedor identificado, todas las ofertas cuentan como un solo vendedor", async () => {
    const anonymous = PADS.map(([title, amount, currency]): Row => [title, amount, currency, null]);
    const result = await harvestParts([model("chevrolet-onix", 600)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now,
      fetchPage: async url => page(categoryOf(url), categoryOf(url) === "MLU62414" ? anonymous : []),
    });
    expect(result.records[0]!.parts).toEqual([]);
  });

  it("sin presupuesto de tiempo no empieza el modelo siguiente", async () => {
    const result = await harvestParts([model("a", 10), model("b", 10)], { usdUyu: 40, gapMs: 0, maxDurationMs: 0, now, fetchPage: onlyPads });
    expect(result.records).toEqual([]);
    expect(result.note).toBe("presupuesto agotado");
  });

  it("el tope de reloj se mira en cada pedido, no sólo entre modelos", async () => {
    let calls = 0;
    const result = await harvestParts([model("a", 10)], {
      usdUyu: 40, gapMs: 0, maxDurationMs: 40, now,
      fetchPage: async url => {
        calls++;
        await new Promise(resolve => setTimeout(resolve, 25));
        return onlyPads(url);
      },
    });
    expect(calls).toBeLessThan(CAR_PARTS.length);
    expect(result.records).toEqual([]);
    expect(result.note).toBe("presupuesto agotado");
  });
});

describe("relevamiento v2: ofertas, años y total (2026-12-21)", () => {
  const BUMPERS: Row[] = [
    ["Paragolpe Del Chevrolet Onix 17-17", 4996, "UYU", 1],
    ["Paragolpe Delantero Chevrolet Onix/prisma 2017-2020", 6533, "UYU", 2],
    ["Paragolpe Delantero Original Chevrolet Onix Sin Camineros", 8223, "UYU", 2],
    ["Guia Derecha Paragolpe Delantero Chevrolet Onix", 115, "UYU", 3],
  ];
  const fetchV2 = async (url: string): Promise<MlPartsPage> => {
    const q = new URL(url).searchParams.get("q") ?? "";
    if (q.startsWith("paragolpe delantero")) return { ...page(categoryOf(url), BUMPERS), paging: { total: 120 } };
    return onlyPads(url);
  };

  it("guarda cada pieza leída con su total, lo leído y sus ofertas con los años del título", async () => {
    const result = await harvestParts([model("chevrolet-onix", 600)], { usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: fetchV2 });
    const record = result.records[0]!;
    expect(record.version).toBe(2);
    expect(record.reads).toHaveLength(CAR_PARTS.length);
    const bumper = record.reads!.find(read => read.key === "paragolpe_delantero")!;
    expect(bumper).toMatchObject({ total: 120, read: 4 });
    expect(bumper.offers).toEqual([
      { uyu: 4996, seller: "1", from: 2017, to: 2017, years: true },
      { uyu: 6533, seller: "2", from: 2017, to: 2020, years: true },
      { uyu: 8223, seller: "2", from: null, to: null, years: false },
    ]);
    const empty = record.reads!.find(read => read.key === "capot")!;
    expect(empty).toEqual({ key: "capot", total: 0, read: 0, offers: [] });
  });

  it("una página sin el total de Mercado Libre guarda el total como desconocido", async () => {
    const noTotal = async (url: string): Promise<MlPartsPage> => {
      const full = await fetchV2(url);
      return { ...full, paging: undefined };
    };
    const result = await harvestParts([model("chevrolet-onix", 600)], { usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: noTotal });
    const reads = result.records[0]!.reads!;
    expect(reads.find(read => read.key === "capot")!.total).toBeNull();
    expect(reads.find(read => read.key === "paragolpe_delantero")!.total).toBeNull();
  });

  it("los números de los otros modelos de la marca no se leen como años", async () => {
    const optics: Row[] = [["Optica Peugeot 208 2008", 9000, "UYU", 1], ["Optica Peugeot 208 2008 2013-2019", 9500, "UYU", 2]];
    const fetch208 = async (url: string): Promise<MlPartsPage> =>
      page(categoryOf(url), (new URL(url).searchParams.get("q") ?? "").startsWith("farol") ? optics : []);
    const target = { marketSlug: "peugeot-208", brand: "Peugeot", model: "208", adverts: 300, siblings: ["2008", "3008"] };
    const result = await harvestParts([target], { usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: fetch208 });
    expect(result.records[0]!.reads!.find(read => read.key === "optica")!.offers.map(offer => [offer.from, offer.to])).toEqual([
      [null, null], [2013, 2019],
    ]);
  });

  it("lo leído en la v1 se relee primero, aunque sea reciente", () => {
    const v2 = { ...readAgo("v2-viejo", 20), version: 2 as const, reads: [], filterRev: PARTS_FILTER_REV };
    const plan = planPartsTargets(
      [model("v2-viejo", 900), model("v1-fresco", 10), model("v1-viejo", 5)],
      new Map([["v2-viejo", v2], ["v1-fresco", readAgo("v1-fresco", 2)], ["v1-viejo", readAgo("v1-viejo", 20)]]),
      now,
    );
    expect(plan.map(target => target.marketSlug)).toEqual(["v1-fresco", "v1-viejo", "v2-viejo"]);
  });

  it("lo leído con filtros de títulos viejos se relee primero, como la v1", () => {
    const v2 = (slug: string, days: number, filterRev?: number): CarPartsRecord => ({ ...readAgo(slug, days), version: 2, reads: [], filterRev });
    const plan = planPartsTargets(
      [model("vigente-viejo", 900), model("sin-rev", 10), model("rev-vieja", 5), model("vigente-fresco", 800)],
      new Map([
        ["vigente-viejo", v2("vigente-viejo", 20, PARTS_FILTER_REV)],
        ["sin-rev", v2("sin-rev", 1)],
        ["rev-vieja", v2("rev-vieja", 2, PARTS_FILTER_REV - 1)],
        ["vigente-fresco", v2("vigente-fresco", 1, PARTS_FILTER_REV)],
      ]),
      now,
    );
    expect(plan.map(target => target.marketSlug)).toEqual(["sin-rev", "rev-vieja", "vigente-viejo"]);
  });

  it("cada registro nuevo guarda la revisión de filtros con que se leyó", async () => {
    const empty = async (): Promise<MlPartsPage> => ({ results: [], paging: { total: 0 } });
    const result = await harvestParts([model("gol", 100)], { usdUyu: 40, gapMs: 0, maxDurationMs: 60_000, now, fetchPage: empty });
    expect(result.records[0]!.filterRev).toBe(PARTS_FILTER_REV);
  });

  it("una lectura v2 con menos de la mitad de piezas con oferta no pisa la anterior", () => {
    const withOffers = (count: number): CarPartsRecord => ({
      ...readAgo("x", 20), version: 2,
      reads: CAR_PARTS.map((part, index) => ({
        key: part.key, total: 9, read: 9,
        offers: index < count ? [{ uyu: 1000, seller: "1", from: null, to: null, years: false }] : [],
      })),
    });
    expect(shouldReplacePartsRecord(withOffers(12), withOffers(5))).toBe(false);
    expect(shouldReplacePartsRecord(withOffers(12), withOffers(6))).toBe(true);
    expect(shouldReplacePartsRecord(readAgo("x", 20), withOffers(1))).toBe(true);
  });
});

describe("shouldReplacePartsRecord", () => {
  const priced = (count: number): CarPartsRecord => ({
    ...readAgo("x", 20),
    parts: CAR_PARTS.slice(0, count).map(part => ({ key: part.key, median: 1000, p25: 900, p75: 1100, offers: 5, sellers: 3 })),
  });
  it("el control de lectura flaca cuenta sólo las seis piezas del índice viejo", () => {
    const withKeys = (keys: string[]): CarPartsRecord => ({
      ...readAgo("x", 20), version: 2, reads: [],
      parts: keys.map(key => ({ key: key as CarPartsRecord["parts"][number]["key"], median: 1000, p25: 900, p75: 1100, offers: 5, sellers: 3 })),
    });
    const legacy = withKeys(["pastillas", "filtro_aceite", "amortiguador"]);
    expect(shouldReplacePartsRecord(legacy, withKeys(["capot", "espejo", "radiador"]))).toBe(false);
    expect(shouldReplacePartsRecord(legacy, withKeys(["pastillas", "embrague", "optica", "capot"]))).toBe(true);
  });

  it("una lectura flaca no pisa una buena", () => {
    expect(shouldReplacePartsRecord(priced(5), priced(1))).toBe(false);
    expect(shouldReplacePartsRecord(priced(5), priced(3))).toBe(true);
    expect(shouldReplacePartsRecord(priced(2), priced(0))).toBe(true);
    expect(shouldReplacePartsRecord(undefined, priced(0))).toBe(true);
  });
});

describe("bridgeWindowOpen", () => {
  it("sólo lee en el hueco del puente: un arranque por deploy a las :32 sale sin leer", () => {
    expect(bridgeWindowOpen(new Date("2026-09-24T02:11:00.000Z"))).toBe(true);
    expect(bridgeWindowOpen(new Date("2026-09-24T18:13:59.000Z"))).toBe(true);
    expect(bridgeWindowOpen(new Date("2026-09-24T22:32:00.000Z"))).toBe(false);
    expect(bridgeWindowOpen(new Date("2026-09-24T22:14:00.000Z"))).toBe(false);
  });
});

describe("currency-autos-parts wiring", () => {
  it("corre seis veces por día en los huecos del puente, sin pisar a los otros que arrancan a las :11 y :13", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const app = require(path.join(ROOT, "ecosystem.config.js")).apps.find((entry: { name: string }) => entry.name === "currency-autos-parts");
    expect(app).toMatchObject({ script: "dist/sync_autos_parts.js", autorestart: false, exec_mode: "fork", cron_restart: "11 1,2,12,18,21,22 * * *" });
    // Repuestos (06), productos-vida (00/04/16/20) y las barridas diarias largas: alquileres 04–06, autos 07–10,
    // sillas 11:41 y equipar 12:47 a ~15:10.
    const hours = app.cron_restart.split(" ")[1].split(",").map(Number);
    for (const busy of [0, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 16, 20]) expect(hours).not.toContain(busy);
    expect(fs.readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-autos-parts\b[^)]*\)/);
  });
});
