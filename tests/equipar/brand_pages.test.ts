import { describe, expect, it } from "vitest";
import { BRAND_PAGE_NOUNS, buildBrandPages, type BrandPageRow } from "../../classes/equipar/brandPages";
import { EQUIPAR_CATEGORIES } from "../../classes/equipar/registry";
import { EQUIPAR_CATEGORY_PAGES, equiparGrammarFor } from "../../app/utils/equiparCategoryPages";
import { jsonPageIssues, type JsonPage } from "../../app/utils/jsonPage";

let next = 0;
const advert = (over: Partial<BrandPageRow> = {}): BrandPageRow => {
  next += 1;
  return {
    listingId: `store:${next}`,
    category: "lavarropas",
    variant: "frontal",
    condition: "new",
    source: "store",
    sellerKey: `store:${next % 4}`,
    sellerName: `Tienda ${next % 4}`,
    brand: "James",
    brandKey: "james",
    title: `Lavarropas James ${next}`,
    url: `https://tienda${next % 4}.com.uy/lavarropas(${next})`,
    image: `https://tienda${next % 4}.com.uy/fotos/${next}.jpg`,
    priceUyu: 20_000 + next,
    ficha: null,
    ...over,
  };
};
const at = (seller: number, title: string, priceUyu: number, over: Partial<BrandPageRow> = {}) =>
  advert({ sellerKey: `s${seller}`, sellerName: `Local ${seller}`, title, priceUyu, ...over });
const many = (n: number, over: Partial<BrandPageRow> = {}) => Array.from({ length: n }, () => advert(over));
const section = (rows: BrandPageRow[], id: string) => buildBrandPages(rows)[0]!.page.sections.find((other) => other.id === id);
const issues = (rows: BrandPageRow[]) =>
  buildBrandPages(rows).flatMap(({ page }) => jsonPageIssues({ ...page, verifiedAt: "2026-12-27" } as JsonPage, "data"));

describe("buildBrandPages", () => {
  it("writes pages the site's own checker accepts", () => {
    const rows = [
      ...many(12),
      at(1, "Lavarropas James LR1006 G7", 14_000),
      at(2, "James LR-1006 Inv G7", 16_000),
      ...many(6, { condition: "used", source: "facebook", url: "https://www.facebook.com/x", priceUyu: 4_000 }),
    ];
    expect(issues(rows)).toEqual([]);
    const [page] = buildBrandPages(rows);
    expect(page).toMatchObject({
      path: "/equipar-casa-uruguay/productos/lavarropas/james",
      keys: { categoria: "lavarropas", marca: "james" },
      strength: "publish",
      weight: 20,
    });
    expect(page!.page.sources.some((source) => source.url.includes("facebook"))).toBe(false);
  });

  it("the longest names still fit in Google's title", () => {
    const pages = Object.keys(BRAND_PAGE_NOUNS).flatMap((category) =>
      many(12, { category, brand: "Black+Decker", brandKey: "black+decker" })
    );
    expect(issues(pages)).toEqual([]);
    expect(buildBrandPages(pages)).toHaveLength(Object.keys(BRAND_PAGE_NOUNS).length);
  });

  it("puts the same model side by side, one price per shop, and links each advert whole", () => {
    const table = section(
      [
        ...many(8),
        at(1, "Lavarropas James LR1006 G7", 14_000),
        at(1, "Lavarropas James LR1006 G7 blanco", 14_500),
        at(2, "James LR-1006 Inv G7", 16_000, { url: "https://b.uy/a(1)" }),
        at(3, "Lavarropas James LR1006 G6", 15_000),
      ],
      "comparar"
    )!.blocks[0]!;
    expect(table).toMatchObject({ type: "table" });
    const rows = (table as { rows: string[][] }).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]![0]).toBe("LR1006 G7");
    expect(rows[0]![1]).toMatch(/^\[\$ 14\.000 en Local 1\]/);
    expect(rows[0]![2]).toBe("[$ 16.000 en Local 2](https://b.uy/a%281%29)");
    expect(rows[0]![3]).toBe("2");
  });

  it("the same code at twice the price is not the same product", () => {
    expect(section([...many(8), at(1, "James LR1006", 10_000), at(2, "James LR1006", 21_000)], "comparar")).toBeUndefined();
  });

  it("a television's code needs its size to be compared", () => {
    const tv = (seller: number, inches: number | null, price: number) =>
      at(seller, "Samsung U8000H", price, {
        category: "tv",
        brand: "Samsung",
        brandKey: "samsung",
        ficha: inches ? ({ values: { pulgadas: inches }, from: {} } as unknown as BrandPageRow["ficha"]) : null,
      });
    const rows = [tv(1, 55, 25_000), tv(2, 55, 26_000), tv(3, 65, 33_000), tv(4, null, 30_000), tv(5, null, 31_000), tv(6, 43, 18_000)];
    const table = section([...rows, ...many(6, { category: "tv", brand: "Samsung", brandKey: "samsung" })], "comparar")!.blocks[0];
    expect((table as { rows: string[][] }).rows.map((row) => row[0])).toEqual(["U8000H 55″"]);
  });

  it("one code in two sizes is two models", () => {
    const air = (seller: number, btu: number, price: number) =>
      at(seller, "Aire Futura AAENXI222S Inverter", price, {
        category: "aire-acondicionado",
        brand: "Futura",
        brandKey: "futura",
        ficha: { values: { btu }, from: {} } as unknown as BrandPageRow["ficha"],
      });
    const rows = [
      ...many(8, { category: "aire-acondicionado", brand: "Futura", brandKey: "futura" }),
      air(1, 24_000, 40_990),
      air(2, 36_000, 57_400),
    ];
    const page = JSON.stringify(buildBrandPages(rows)[0]!.page);
    expect(page).toContain("24.000 BTU");
    expect(page).toContain("36.000 BTU");
    expect(page).not.toContain("16.410");
  });
  it("an on/off air conditioner is not the inverter of the same code", () => {
    const air = (seller: number, title: string, price: number) =>
      at(seller, title, price, {
        category: "aire-acondicionado",
        brand: "Futura",
        brandKey: "futura",
        ficha: { values: { btu: 9000 }, from: {} } as unknown as BrandPageRow["ficha"],
      });
    const rows = [
      air(1, "Aire Futura Fut-ac09st-on 9000 on/off", 11_871),
      air(2, "Aire Futura Fut-ac09st-inv 9000 Inverter", 16_169),
      air(3, "Aire Futura ac09st inverter", 15_900),
      air(4, "Aire Futura ac09st", 12_000),
    ];
    const extra = many(8, { category: "aire-acondicionado", brand: "Futura", brandKey: "futura" });
    const table = section([...rows, ...extra], "comparar")!.blocks[0] as { rows: string[][] };
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0]![0]).toMatch(/inverter$/);
    expect(table.rows[0]!.join()).not.toContain("11.871");
  });

  it("nothing on the page opens Facebook, and an advert without an address stops nothing", () => {
    const rows = [
      ...many(12),
      at(7, "Lavarropas James LR1006", 9_000, { source: "facebook", url: "https://www.facebook.com/marketplace/item/1", image: "https://scontent.fbcdn.net/1.jpg" }),
      at(8, "Lavarropas James LR1006", 9_000, { url: "" }),
    ];
    const [page] = buildBrandPages(rows);
    expect(JSON.stringify(page)).not.toMatch(/facebook|fbcdn|9\.000/);
  });

  it("new and used never share a figure", () => {
    const [page] = buildBrandPages([...many(10), ...many(5, { condition: "used", priceUyu: 1_000 })]);
    expect(page!.page.lead).toContain("10 avisos nuevos");
    expect(page!.page.lead).not.toContain("$ 1.000");
    expect(page!.page.sections.find((other) => other.id === "usados")).toBeDefined();
  });

  it("asks for enough adverts and shops: one shop's own brand is not a page", () => {
    expect(buildBrandPages(many(40, { sellerKey: "one" }))).toEqual([]);
    expect(buildBrandPages(many(7)).map((page) => page.strength)).toEqual(["keep"]);
    expect(buildBrandPages(many(5))).toEqual([]);
    expect(buildBrandPages(many(12, { brand: "Genérico", brandKey: "generico" }))).toEqual([]);
  });

  it("an accessory at a tenth of the price is not the «desde»", () => {
    expect(buildBrandPages([...many(10), at(1, "Base James", 900)])[0]!.page.lead).not.toContain("$ 900");
  });

  it("the names of the products are the site's", () => {
    const known = new Map(EQUIPAR_CATEGORY_PAGES.map((page) => [page.key, page]));
    for (const [key, noun] of Object.entries(BRAND_PAGE_NOUNS)) {
      expect(known.has(key), key).toBe(true);
      expect(EQUIPAR_CATEGORIES.some((category) => category.key === key), key).toBe(true);
      expect(equiparGrammarFor(key).gender, key).toBe(noun.f ? "f" : "m");
    }
  });
});
