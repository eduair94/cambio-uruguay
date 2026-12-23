import fs from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";
import { buildEquiparCatalog } from "../../classes/equipar/catalog";
import { completeUsedMarket, loadStoredUsed, withStoredUsed, type StoredUsedRow } from "../../classes/equipar/usedMarket";
import type { RetailListing } from "../../classes/retail/types";

const NOW = Date.parse("2026-12-23T23:10:00.000Z");
const hoursAgo = (hours: number): string => new Date(NOW - hours * 3_600_000).toISOString();

const stored = (id: string, price: number, over: Partial<StoredUsedRow> = {}): StoredUsedRow => ({
  listingId: `fb:${id}`,
  category: "lavarropas",
  source: "facebook",
  sellerKey: "facebook",
  sellerName: "Facebook Marketplace",
  channel: "classifieds",
  title: "Lavarropas carga frontal",
  url: `https://www.facebook.com/marketplace/item/${id}/`,
  price,
  currency: "UYU",
  observedAt: hoursAgo(10),
  ...over,
});

const fresh = (id: string, price: number): RetailListing => ({
  ...stored(id, price, { observedAt: hoursAgo(0) }),
  channel: "classifieds",
  condition: "used",
  available: true,
  image: null,
  brand: "",
  model: "",
  catalogId: null,
  attributes: { CATEGORY_SPEC: "lavarropas" },
  rating: null,
  ratingCount: 0,
  location: null,
  freeShipping: null,
  officialStore: false,
});

const usedBand = (listings: readonly RetailListing[]) =>
  buildEquiparCatalog({ listings, usdUyu: 40 }).find((item) => item.key === "lavarropas:frontal")?.usedBand ?? null;

describe("el lado usado se completa con lo que leyeron las otras corridas", () => {
  const others = [3000, 3500, 4000, 4500, 5000].map((price, index) => stored(`g${index}`, price));

  it("una hora con dos avisos publica la mediana de todos, no «sin datos»", () => {
    const hour = [fresh("a", 4000), fresh("b", 4200)];
    expect(usedBand(hour)).toBeNull();
    expect(usedBand(completeUsedMarket(hour, hour, others, NOW))).toMatchObject({ n: 7, median: 4000 });
  });

  it("gana lo leído ahora: el mismo aviso no cuenta dos veces ni con el precio viejo", () => {
    const hour = [fresh("g0", 3300)];
    const market = completeUsedMarket(hour, hour, others, NOW);
    expect(market).toHaveLength(5);
    expect(market.filter((row) => row.listingId === "fb:g0").map((row) => row.price)).toEqual([3300]);
  });

  it("un aviso que la corrida leyó y descartó (vendido, moneda deducida) no vuelve por el directorio", () => {
    const market = completeUsedMarket([], [fresh("g1", 3500)], others, NOW);
    expect(market.map((row) => row.listingId)).not.toContain("fb:g1");
  });

  it("no usa avisos de más de 36 horas ni con una fecha que no se lee", () => {
    const rows = [
      stored("viejo", 1, { observedAt: hoursAgo(37) }),
      stored("roto", 1, { observedAt: "" }),
      stored("justo", 1, { observedAt: hoursAgo(35) }),
    ];
    expect(completeUsedMarket([], [], rows, NOW).map((row) => row.listingId)).toEqual(["fb:justo"]);
  });

  it("pide sólo usados publicados y con la moneda del aviso", async () => {
    const chain = { select: vi.fn(() => chain), lean: vi.fn(async () => []) };
    const find = vi.fn(() => chain);
    await loadStoredUsed({ find } as any, NOW);
    expect(find).toHaveBeenCalledWith({
      lastSeen: { $gte: "2026-12-22" },
      condition: "used",
      unavailable: null,
      currencyInferred: { $ne: true },
    });
  });

  it("si el directorio no se puede leer, la corrida sigue con lo suyo", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const hour = [fresh("a", 4000)];
    await expect(withStoredUsed("equipar", () => Promise.reject(new Error("mongo")), hour, hour)).resolves.toEqual(hour);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it("los dos jobs completan, y la guarda de corrida flaca mira sólo el lado nuevo", () => {
    for (const file of ["sync_equipar.ts", "sync_movilidad.ts"]) {
      const job = fs.readFileSync(path.join(__dirname, "..", "..", file), "utf8");
      expect(job, file).toContain("withStoredUsed(");
      expect(job, file).toContain("buildEquiparCatalog({ listings: market");
      expect(job, file).toContain("items.filter((item) => item.newBand)");
      // El directorio y pricewatch siguen con lo leído: lo guardado no se vuelve a fechar.
      expect(job, file).not.toMatch(/(buildEquiparListings|recordPricewatch|recordTitleContacts)\([^)]*market/);
    }
  });
});
