import { describe, expect, it } from "vitest";
import { COMPANY_PAGES, harvestCompanies, multicontainerOffers, pageText, stillPublished } from "../../classes/contenedores/companies";
import { harvestContainersFromMl } from "../../classes/contenedores/mercadolibre";
import { buildContenedores } from "../../classes/contenedores/build";
import { isContainerAdvert } from "../../classes/contenedores/specs";

const product = (over: object) => ({
  id: 1, name: "Sauce &#8211; 44.5m2", permalink: "https://multicontainer.com/producto/sauce/",
  short_description: "<p>USD (dólares americanos) + IVA</p>",
  description: "Vivienda de 44.5m<sup>2</sup> construida en 1 contenedor de 40 pies HC (12.18m) + 1 contenedor de 20 pies HC",
  prices: { price: "2930000", currency_code: "USD", currency_minor_unit: 2 }, images: [{ src: "https://multicontainer.com/a.jpg" }], ...over,
});

describe("listas de precios de empresas", () => {
  it("todo modelo escrito a mano es un contenedor y tiene un id propio", () => {
    const models = COMPANY_PAGES.flatMap((page) => page.models.map((model) => ({ ...model, id: `${page.key}:${model.id}` })));
    expect(new Set(models.map((model) => model.id)).size).toBe(models.length);
    for (const model of models) expect(isContainerAdvert(model.title), model.title).toBe(true);
  });

  it("un modelo se publica sólo si la página sigue diciendo ese precio al lado", () => {
    const text = pageText("<h3>Casa 40 pies 1 dormitorio</h3><p>30 m² aprox.</p><b>Desde</b> <span>USD&nbsp;15.300</span>");
    expect(stillPublished(text, { name: "Casa 40 pies 1 dormitorio", price: "USD 15.300" })).toBe(true);
    expect(stillPublished(text, { name: "Casa 40 pies 1 dormitorio", price: "USD 15.900" })).toBe(false);
    expect(stillPublished(`${text} ${"x".repeat(400)} USD 9.800`, { name: "Casa 40 pies 1 dormitorio", price: "USD 9.800" })).toBe(false);
  });

  it("Multicontainer: precio en unidades menores, más IVA, y sin el stock de Perú ni los precios en cero", () => {
    const offers = multicontainerOffers(JSON.stringify([
      product({}),
      product({ id: 2, name: "PAITA: 20 pies de ocasión", description: "UBICADO EN NUESTRO DEPÓSITO EN PAITA, PERÚ" }),
      product({ id: 3, prices: { price: "0", currency_code: "USD", currency_minor_unit: 2 } }),
      product({ id: 4, name: "SUPER PRECIO: 40 pies HC NUEVO", short_description: "", description: "CONTENEDOR 40 PIES HC", prices: { price: "300000", currency_code: "USD", currency_minor_unit: 2 } }),
    ]));
    expect(offers).toHaveLength(2);
    expect(offers[0]).toMatchObject({ title: "Casa contenedor Sauce, 44,5 m² (1 de 40 pies y 1 de 20 pies)", priceUsd: 29_300, plusVat: true, m2: 45 });
    expect(offers[1]).toMatchObject({ title: "Contenedor marítimo de 40 pies High Cube nuevo", priceUsd: 3_000, plusVat: false });
  });

  it("una página que cambió pierde sus modelos y la corrida lo dice", async () => {
    const page = COMPANY_PAGES[2]!;
    const run = await harvestCompanies(async (url) =>
      url === page.url ? "<p>Casa monoambiente 20 pies 15 m² Desde USD 9.800</p><p>Casa 40 pies 1 dormitorio Desde USD 16.000</p>" : null
    );
    expect(run.ok).toBe(true);
    expect(run.listings.map((listing) => listing.listingId)).toEqual(["store:cacontainers:mono-20"]);
    expect(run.note).toContain("revisar 1d-40");
    const { rows } = buildContenedores(run.listings, 40);
    expect(rows[0]).toMatchObject({ kind: "casa", op: "venta", feet: 20, m2: 15, bedrooms: 0, fromPrice: true, source: "store" });
  });
});

describe("Mercado Libre", () => {
  const text = { id: "MLU1", title: "Casa Contenedor 40 Pies", permalink: "https://casa.mercadolibre.com.uy/MLU-1", category_id: "MLU1468", price: { amount: 16_000, currency: "USD" }, seller: { name: "Constructora" } };
  const card = (id: string, title: string, category: string) => ({
    polycard: {
      metadata: { id, category_id: category, url_params: `?permalink=https://x.test/${id}` },
      components: [
        { type: "title", title: { text: title } },
        { type: "price", price: { current_price: { value: 250, currency: "USD" } } },
        { type: "attributes_list", attributes_list: { texts: ["1 dormitorio", "1 baño", "30 m² cubiertos"] } },
        { type: "location", location: { text: "Atlántida, Canelones" } },
      ],
    },
  });
  const answer = (category: string, cards: object[]) => ({
    paging: { total: cards.length, offset: 0 }, filters: [{ id: "category", values: [{ id: category }] }], components: cards,
  });

  it("suma a la búsqueda lo que sólo dice la tarjeta de inmuebles, y no toma otro rubro", async () => {
    const run = await harvestContainersFromMl({
      deadlineAt: Date.now() + 60_000,
      fetchPage: async <T,>(url: string) => {
        const params = new URL(url).searchParams;
        if (!params.get("raw")) return { results: params.get("q") === "casa contenedor" ? [text, { ...text, id: "MLU9", title: "Contenedor de basura" }] : [] } as T;
        const category = params.get("category")!;
        if (category === "MLU1468") return answer(category, [card("MLU1", "Casa Contenedor 40 Pies", category), card("MLU5", "Contenedor 20 pies", "MLU1467")]) as T;
        if (category === "MLU6395") return answer(category, [card("MLU2", "Oficinas En Contendores 20 Y 40 Pies", category)]) as T;
        return answer("OTRO", [card("MLU7", "Contenedor 20 pies", category)]) as T;
      },
    });
    expect(run.listings.map((listing) => listing.listingId).sort()).toEqual(["ml:MLU1", "ml:MLU2"]);
    const { rows } = buildContenedores(run.listings, 40);
    expect(rows.find((row) => row.listingId === "ml:MLU1")).toMatchObject({ sellerName: "Mercado Libre", price: 16_000, m2: 30, bedrooms: 1, department: "Canelones", neighborhood: "Atlántida", op: "venta" });
    expect(rows.find((row) => row.listingId === "ml:MLU2")).toMatchObject({ op: "alquiler", kind: "modulo", priceUsd: 250 });
    expect(run.note).toContain("rubros ignorados");
  });
});
