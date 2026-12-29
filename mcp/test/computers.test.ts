import { describe, expect, it } from "vitest";
import { compactComputer, computerLine, type RawComputer } from "../src/computers/compact";
import { canComputerRunGame } from "../src/computers/games";
import { computerPartPrices } from "../src/computers/parts";
import { cautionsOf, cpuIndex, implausiblePrice, PROFILES, rankComputers, recommendUsedComputer } from "../src/computers/recommend";
import { computerKey, computerSearchParams, findComputerOpportunities, getUsedComputer, pieceSlug, searchUsedComputers } from "../src/computers/search";
import { fakeSite } from "./fakeSite";

const NOW = Date.parse("2026-12-03T12:00:00Z");

/** The shape /api/computadoras serves; a healthy US$ 166 desktop unless a field says otherwise. */
function computer(over: Partial<RawComputer> = {}): RawComputer {
  return {
    slug: "fb-1001",
    source: "facebook",
    url: "https://www.facebook.com/marketplace/item/1001/",
    title: "PC Lenovo",
    image: "https://scontent.xx.fbcdn.net/a.jpg",
    kind: "desktop",
    price: 7000,
    currency: "UYU",
    priceUsd: 166,
    currencyInferred: false,
    department: "Montevideo",
    city: "Montevideo",
    condition: "good",
    cpu: { brand: "intel", family: "core-i7", model: "8700", label: "Intel Core i7-8700", year: 2017, mobile: false },
    gpu: null,
    gpuDedicated: false,
    ramGb: 16,
    ramType: "ddr4",
    storage: [{ type: "ssd", gb: 256 }],
    hasSsd: true,
    faults: [],
    detailRead: true,
    valuation: { ratio: 0.87, verdict: "por-debajo", parts: [] },
    comparables: { label: "PCs con Intel Core i7-8700", medianUsd: 190, n: 9 },
    opportunity: null,
    publishedAt: "2026-11-30T00:00:00.000Z",
    lastSeen: "2026-12-03",
    ...over,
  };
}

const ryzen = { brand: "amd", family: "ryzen-5", model: "5600G", label: "AMD Ryzen 5 5600G", year: 2020, mobile: false };
const list = (items: RawComputer[], extra: object = {}) => ({ status: "ok", generatedAt: "2026-12-03T16:00:00Z", total: items.length, page: 1, perPage: 30, items, coverage: { usdUyu: 42 }, ...extra });

describe("compactComputer", () => {
  it("prints what the advert declares, with the photo only in the structured payload", () => {
    const c = compactComputer(computer());
    const line = computerLine(c);
    expect(line).toContain("US$ 166 ($ 7.000)");
    expect(line).toContain("Intel Core i7-8700 (serie 2017) · 16 GB DDR4 · SSD 256 GB");
    expect(line).toContain("ficha: https://cambio-uruguay.com/computadoras-usadas-uruguay/aviso/fb-1001");
    expect(c.image).toBeTruthy();
    expect(line).not.toContain("fbcdn");
    expect(line).not.toContain("Montevideo, Montevideo");
  });

  it("does not read a notebook's disk as its memory", () => {
    expect(compactComputer(computer({ kind: "notebook", title: "MacBook Air 128GB", ramGb: 128 })).ramGb).toBeUndefined();
    expect(compactComputer(computer({ ramGb: 128 })).ramGb).toBe(128);
  });

  it("flags declared faults and an inferred currency", () => {
    const line = computerLine(compactComputer(computer({ faults: ["no-enciende"], currencyInferred: true })));
    expect(line).toContain("⚠ declara: no enciende");
    expect(line).toContain("(moneda deducida)");
  });
});

describe("search_used_computers", () => {
  it("turns spoken names into the site's identities", () => {
    expect(pieceSlug("gpu", "NVIDIA GeForce RTX 3060 Ti")).toBe("gpu:rtx-3060-ti");
    expect(pieceSlug("cpu", "Intel Core i7-8700")).toBe("cpu:i7-8700");
    expect(pieceSlug("cpu", "AMD Ryzen 5 5600G")).toBe("cpu:ryzen-5-5600g");
    expect(pieceSlug("cpu", "cpu:i5-12400f")).toBe("cpu:i5-12400f");
    expect(pieceSlug("gpu", "nvidia")).toBeUndefined();
  });

  it("sends whole dollars (the site reads 380.5 as 3805) and only steps the site accepts", () => {
    const params = computerSearchParams({ priceMaxUsd: 380.5, ramMinGb: 20, sinceDays: 5, cpuYearMin: 2019, sort: "best_value" });
    expect(computerSearchParams({}).orden).toBe("recientes");
    expect(computerSearchParams({ sort: "opportunity" }).orden).toBe("oportunidad");
    expect(params).toMatchObject({ precioMaxUsd: 381, ramMin: 16, dias: 7, cpuAnio: 2018, orden: "relacion" });
  });

  it("says when it widened a filter", async () => {
    const { site } = fakeSite({ "/api/computadoras": list([computer()]) });
    const out = await searchUsedComputers(site, { ramMinGb: 20 });
    expect(out.text).toContain("RAM mínima (GB): 20 → 16");
    expect((await searchUsedComputers(site, { ramMinGb: 16 })).text).not.toContain("Ajustado");
  });

  it("a site that is down is an error, never 'there are none'", async () => {
    const { site } = fakeSite({ "/api/computadoras": list([], { status: "unavailable" }) });
    await expect(searchUsedComputers(site, {})).rejects.toThrow(/no está disponible/);
  });
});

describe("games", () => {
  const need = { cpuText: "Ryzen 5 3600", gpuText: "GeForce GTX 1070", ramGb: 16, vramGb: 8 };
  const game = (over: object = {}) => ({ slug: "resident-evil-4", name: "Resident Evil 4", url: "https://store.steampowered.com/app/2050650/", year: 2023, min: need, rec: need, ...over });
  const ok = (items: object[]) => ({ status: "ok", items });

  it("filters by the site's own slug of each game", async () => {
    const { site, calls } = fakeSite({ "/api/computadoras": list([computer()]), "/api/computadoras/juegos": ok([game()]) });
    const out = await searchUsedComputers(site, { games: ["re4"], gamesRecommended: true });
    expect(calls.find((call) => call.path === "/api/computadoras")?.query).toMatchObject({ juego: "resident-evil-4", juegoNivel: "rec" });
    expect(out.text).toContain("Resident Evil 4 (mínimo: Ryzen 5 3600");
  });

  it("a game without requirements is an error, not a dropped filter", async () => {
    const { site } = fakeSite({ "/api/computadoras": list([computer()]), "/api/computadoras/juegos": ok([]) });
    await expect(searchUsedComputers(site, { games: ["Half-Life 9"] })).rejects.toThrow(/No tenemos los requisitos/);
  });

  it("answers for every game of a series, with the part that falls short", async () => {
    const { site, calls } = fakeSite({
      "/api/computadoras/juegos": ok([
        game({ verdict: { state: "rec", parts: [], short: [] } }),
        game({ name: "Resident Evil Requiem", verdict: { state: "min", parts: [], short: ["gpu", "vram"] } }),
        game({ name: "Otro", verdict: { state: "unknown", parts: ["ram"], short: [] } }),
      ]),
    });
    const { text } = await canComputerRunGame(site, { key: "https://cambio-uruguay.com/computadoras-usadas-uruguay/aviso/fb-1001", game: "resident evil" });
    expect(calls[0]?.query).toMatchObject({ aviso: "fb-1001", q: "resident evil" });
    expect(text).toContain("Resident Evil 4 (2023): cumple lo recomendado");
    expect(text).toContain("no llega a lo recomendado por la placa de video, la memoria de la placa");
    expect(text).toContain("el aviso no aclara la RAM");
  });
});

describe("cpuIndex", () => {
  it("orders processors of different brands and years", () => {
    const index = (family: string, year: number, mobile = false) => cpuIndex({ family, year, mobile, brand: "intel" })!;
    expect(index("core-i5", 2018)).toBeCloseTo(10);
    expect(index("core-i7", 2017)).toBeGreaterThan(index("core-i5", 2017));
    expect(index("core-i5", 2020)).toBeGreaterThan(index("core-i7", 2013));
    expect(index("core-i5", 2020, true)).toBeLessThan(index("core-i5", 2020));
  });

  it("refuses to guess an 'i7' without a year", () => {
    expect(cpuIndex({ family: "core-i7", year: null })).toBeNull();
    expect(cpuIndex(null)).toBeNull();
  });
});

describe("recommend_used_computer", () => {
  const server = PROFILES.servidor;

  it("every profile's weights add up to 1", () => {
    for (const p of Object.values(PROFILES)) expect(p.weights.cpu + p.weights.ram + p.weights.disk + p.weights.gpu).toBeCloseTo(1);
  });

  it("for a server, more RAM at the top of the budget beats the cheap 16 GB one; with less budget it is out", () => {
    const cheap = computer();
    const roomy = computer({ slug: "fb-1002", title: "VENDO PC", priceUsd: 380, cpu: ryzen, ramGb: 32 });
    expect(rankComputers([cheap, roomy], server, 16, 400).ranked.map((r) => r.raw.slug)).toEqual(["fb-1002", "fb-1001"]);
    expect(rankComputers([cheap, roomy], server, 16, 200).ranked.map((r) => r.raw.slug)).toEqual(["fb-1001"]);
  });

  it("leaves out decoy prices, unknown machines, faults, loose parts and reposts", () => {
    const pool = [
      computer(),
      computer({ slug: "fb-2", price: 7000 }), // the same machine, reposted
      computer({ slug: "fb-3", title: "PC GAMER i7 13700k RTX 4070ti", priceUsd: 62, cpu: { family: "core-i7", year: 2022 } }),
      computer({ slug: "fb-4", title: "PC en dólares", currencyInferred: true }),
      computer({ slug: "fb-5", title: "PC i7", cpu: { family: "core-i7", year: null } }),
      computer({ slug: "fb-6", title: "PC rota", faults: ["no-da-video"] }),
      computer({ slug: "fb-7", title: "Hyperx fury DDR4 16gb", priceUsd: 143 }),
    ];
    const { ranked, skipped } = rankComputers(pool, server, 16, 400);
    expect(ranked.map((r) => r.raw.slug)).toEqual(["fb-1001"]);
    expect(skipped).toEqual({ price: 2, unknown: 2 });
  });

  it("knows a decoy price from an old cheap PC", () => {
    expect(implausiblePrice(computer({ priceUsd: 66, cpu: { family: "core-i7", year: 2012 } }))).toBe(false);
    expect(implausiblePrice(computer({ priceUsd: 95, cpu: { family: "core-i5", year: 2021 } }))).toBe(true);
    expect(implausiblePrice(computer({ valuation: { ratio: 0.3 } }))).toBe(true);
  });

  it("gaming needs a dedicated card", () => {
    const office = computer({ ramGb: 16 });
    const gamer = computer({ slug: "fb-9", title: "PC Gamer", priceUsd: 500, gpuDedicated: true, gpu: { label: "NVIDIA RTX 3060 12 GB", year: 2021, vramGb: 12 } });
    expect(rankComputers([office, gamer], PROFILES.gaming, 16, 800).ranked.map((r) => r.raw.slug)).toEqual(["fb-9"]);
  });

  it("warns about what the advert leaves open", () => {
    const c = computer({
      title: "Kit i5 9400f + mother + ram",
      cpu: { family: "core-i5", model: "9400F", year: 2018 },
      storage: [],
      detailRead: false,
      publishedAt: "2026-06-11T00:00:00.000Z",
    });
    const text = cautionsOf(c, NOW).join(" | ");
    for (const part of ["kit o combo", "no declara disco", "no tiene video integrado", "sólo se leyó el título", "publicado hace 175 días"]) expect(text).toContain(part);
    expect(cautionsOf(computer(), NOW)).toEqual([]);
  });

  it("reads every page of a small result and takes the budget in pesos", async () => {
    const { site, calls } = fakeSite({
      "/api/computadoras": ({ query }: { query?: Record<string, unknown> }) =>
        query?.tipo === "desktop"
          ? list([computer({ slug: `fb-${query.pagina ?? 1}`, title: `PC ${query.pagina ?? 1}` })], { total: 61 })
          : list([]),
    });
    const out = await recommendUsedComputer(site, { purpose: "servidor", budgetUyu: 16800 }, NOW);
    expect(out.data.budgetUsd).toBe(400);
    expect((out.data.items as Array<{ key: string }>).map((i) => i.key).sort()).toEqual(["fb-1", "fb-2", "fb-3"]);
    expect(calls.filter((c) => c.query?.tipo === "desktop").map((c) => c.query?.pagina)).toEqual([undefined, 2, 3]);
    expect(out.text).toContain("comparé 3 de 61 avisos");
    expect(out.text).toContain("no una prueba de rendimiento");
  });

  it("asks for the budget instead of assuming one", async () => {
    const { site } = fakeSite({});
    await expect(recommendUsedComputer(site, { purpose: "oficina" })).rejects.toThrow(/presupuesto/);
  });
});

describe("get_used_computer", () => {
  it("accepts a key or the page URL, and nothing that could leave the route", () => {
    expect(computerKey("https://cambio-uruguay.com/computadoras-usadas-uruguay/aviso/ml-MLU123456?x=1")).toBe("ml-MLU123456");
    for (const bad of ["../../admin", "fb-../x", "hola", ""]) expect(() => computerKey(bad)).toThrow(/key/);
  });

  it("prices part by part and says which ones are assumed", async () => {
    const raw = computer({
      valuation: {
        parts: [
          { label: "32 GB DDR4", estimated: false, newUsd: 487, usedUsd: 238 },
          { label: "Mother H310", estimated: true, newUsd: 80, usedUsd: null },
          { label: "Gabinete (supuesto: el más barato del cuartil)", estimated: true, newUsd: 82, usedUsd: 82 },
        ],
        missingNew: ["Intel Core i7-8700"],
      },
    });
    const { site } = fakeSite({ "/api/computadoras/aviso/fb-1001": { computer: raw, similar: [computer({ slug: "fb-7" })], generatedAt: "2026-12-03T00:00:00Z" } });
    const out = await getUsedComputer(site, { key: "fb-1001" });
    expect(out.text).toContain("• 32 GB DDR4: US$ 487 / US$ 238");
    expect(out.text).toContain("• Mother H310 (supuesta, el aviso no la dice): US$ 80 / s/d");
    expect(out.text.match(/supuest/g)).toHaveLength(2);
    expect(out.text).toContain("falta el precio de Intel Core i7-8700");
    expect(out.data.similar).toHaveLength(1);
    expect(out.data.closed).toBeNull();
  });

  it("de una que ya no se ofrece no manda a abrir el aviso ni a pedir fotos", async () => {
    const raw = computer({ detailRead: false, closed: { state: "paused", since: "2026-12-20", days: null } });
    const { site } = fakeSite({ "/api/computadoras/aviso/fb-1001": { computer: raw, similar: [] } });
    const out = await getUsedComputer(site, { key: "fb-1001" });
    expect(out.text).toMatch(/^YA NO SE OFRECE: el vendedor lo pausó \(2026-12-20\)\. Lo que sigue/);
    expect(out.text).not.toMatch(/abrilo|pedí una foto/);
  });
});

describe("find_computer_opportunities", () => {
  it("keeps the evidence of each one", async () => {
    const { site, calls } = fakeSite({
      "/api/computadoras/oportunidades": list([
        computer({ opportunity: { tier: "solida", referenceUsd: 297, referenceLabel: "PCs con Intel Core i5-10400", savingsPct: 0.401 } }),
      ]),
    });
    const out = await findComputerOpportunities(site, { kind: "computadoras", priceMaxUsd: 300 });
    expect(calls[0]!.query).toMatchObject({ tipo: "computadoras", precioMaxUsd: 300, orden: undefined });
    expect(out.text).toContain("40 % menos que su referencia (PCs con Intel Core i5-10400: US$ 297)");
  });
});

describe("computer_part_prices", () => {
  const response = {
    status: "ok",
    generatedAt: "2026-12-03T00:00:00Z",
    roles: [
      {
        role: "ram",
        parts: [
          { slug: "ram:ddr4:16", label: "16 GB DDR4", new: { medianUsd: 220, n: 47 }, used: null },
          { slug: "ram:ddr4-sodimm:16", label: "16 GB DDR4 SO-DIMM (notebook)", new: { medianUsd: 197, n: 16, cheapest: { priceUsd: 89, title: "Memoria", url: "https://x.uy/1" } }, used: null },
        ],
      },
      { role: "gpu", parts: [{ slug: "gpu:rtx-3060", label: "NVIDIA RTX 3060", new: null, used: { medianUsd: 250, minUsd: 200, n: 12 } }] },
    ],
    presets: [{ label: "PC de oficina", parts: [{ label: "i3-12100", newUsd: 220 }], totalUsd: 805 }],
  };

  it("finds a capacity however it is written", async () => {
    const { site } = fakeSite({ "/api/computadoras/componentes": response });
    for (const text of ["16gb ddr4 so-dimm", "16 GB DDR4 SO-DIMM", "sodimm 16gb"]) {
      const out = await computerPartPrices(site, { text });
      expect((out.data.parts as Array<{ part: string }>).map((p) => p.part), text).toEqual(["16 GB DDR4 SO-DIMM (notebook)"]);
    }
  });

  it("without a part, the price of assembling a PC", async () => {
    const { site } = fakeSite({ "/api/computadoras/componentes": response });
    expect((await computerPartPrices(site, {})).text).toContain("PC de oficina: US$ 805");
    expect((await computerPartPrices(site, { role: "gpu" })).text).toContain("usada US$ 250 (mediana de 12 avisos, desde US$ 200)");
    expect((await computerPartPrices(site, { text: "rtx 9999" })).text).toContain("no tiene precio medido");
  });
});
