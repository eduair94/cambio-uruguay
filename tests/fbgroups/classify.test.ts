import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { extractGroupPosts } from "../../classes/facebook/groupPosts";
import { classifyPost } from "../../classes/fbgroups/classify";
import { FB_GROUP_REGISTRY, groupKind } from "../../classes/fbgroups/registry";
import type { FbGroupPostRaw } from "../../classes/fbgroups/types";

const fixture = (name: string) => (JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8")) as unknown[]).map(blob => JSON.stringify(blob));
const feed = fixture("feed.json");

const post = (text: string, attachmentTitle: string | null = null): FbGroupPostRaw => ({
  postId: "1", url: null, createdAt: null, authorId: null, groupId: null, text, attachmentTitle, sale: null, marketplaceItemId: null, marketplaceItemFrom: null, itemLinkInText: null, images: [],
});

describe("classifyPost", () => {
  it("sorts the measured kinds of a rentals group", () => {
    const kinds = Object.fromEntries(extractGroupPosts(feed).map(item => [item.postId, classifyPost(item, "alquiler").kind]));
    expect(kinds).toEqual({
      "1000000000000001": "alquiler",
      "1000000000000002": "alquiler",
      "1000000000000003": "alquiler",
      "1000000000000004": "busco",
      "1000000000000005": "otro",
    });
  });

  it("a shared advert in a buy/sell group is a product", () => {
    const [shared] = extractGroupPosts(fixture("shared.json"));
    expect(classifyPost(shared, "compraventa").kind).toBe("producto");
  });

  it("a request is a request even with a price and a place in it", () => {
    expect(classifyPost(post("Busco apto 2 dormitorios en Pocitos hasta $ 20.000"), "alquiler").kind).toBe("busco");
    expect(classifyPost(post("Necesito casa para alquilar en Canelones"), "alquiler").kind).toBe("busco");
  });

  it("a request after a greeting is still a request", () => {
    expect(classifyPost(post("Hola buenas, busco apartamento 2 dormitorios hasta $ 20.000 en Pocitos"), "alquiler").kind).toBe("busco");
    expect(classifyPost(post("Buenas tardes! necesito casa para alquilar en Canelones"), "alquiler").kind).toBe("busco");
    expect(classifyPost(post("Buen día gente, estoy buscando monoambiente"), "alquiler").kind).toBe("busco");
  });

  it("tells a sale from a rental", () => {
    expect(classifyPost(post("Vendo apartamento 2 dormitorios en Montevideo US$ 95.000"), "mixto").kind).toBe("vivienda-venta");
  });

  it("recognises cars and motorbikes by what the advert says", () => {
    expect(classifyPost(post("Vendo Gol 2012 120.000 km, papeles al día, US$ 7.500"), "autos").kind).toBe("auto");
    expect(classifyPost(post("Moto 110cc impecable, 2019, $ 35.000"), "autos").kind).toBe("moto");
    // An engine size alone is not a motorbike: garden tools carry one too.
    expect(classifyPost(post("Cortadora de césped 140cc nafta, anda perfecta"), "compraventa").kind).not.toBe("moto");
  });

  it("a motorbike of a motorbike-only brand is never a car, even without the word «moto»", () => {
    expect(classifyPost(post("Yamaha YBR 125 2019 15.000 km impecable, $ 60.000"), "autos").kind).toBe("moto");
    expect(classifyPost(post("Vendo Yumbo Max 2021, 8.000 km, papeles al día"), "compraventa").kind).toBe("moto");
    // A brand that makes both stays with the car rule.
    expect(classifyPost(post("Vendo Suzuki Swift 2015 90.000 km"), "autos").kind).toBe("auto");
  });

  it("recognises a product of the retail directories", () => {
    const result = classifyPost(post("Heladera no frost funcionando, $ 9.000"), "compraventa");
    expect(result.kind).toBe("producto");
    expect(result.category).toBeTruthy();
  });

  it("anything offered for a price in a selling post is a product, with no category", () => {
    // Measured posts of 2026-12-12 that the first rules left as `otro`.
    expect(classifyPost(post("mesa rectangular de vidrio con estructura de aluminio medida ; 1.25 x 68 $1300"), "compraventa")).toMatchObject({ kind: "producto", reason: "precio en un aviso de venta" });
    expect(classifyPost(post("farol $500 extensible $500 lampara de techo colgante $500 jabonera $250"), "compraventa").kind).toBe("producto");
    expect(classifyPost(post("Pack de limpieza económico!!! $990 realizamos envíos"), "mixto").kind).toBe("producto");
    expect(classifyPost(post("Vendo bicicleta rodado 26, 1500 pesos"), "mixto").kind).toBe("producto");
    expect(classifyPost(post("Campera de cuero"), "mixto").kind).toBe("otro");
  });

  it("a shared Marketplace item with a price is a product", () => {
    expect(classifyPost({ ...post("", "Sillón 3 cuerpos"), sale: { priceText: "$5.000", location: "Montevideo" } }, "mixto").kind).toBe("producto");
  });

  it("a price alone, outside a buy-and-sell group and without a selling word, is not an advert", () => {
    expect(classifyPost(post("La entrada al recital está $1200, ¿alguien va?"), "mixto").kind).toBe("otro");
    expect(classifyPost(post("Busco heladera usada hasta $5000"), "compraventa").kind).toBe("busco");
  });

  it("never turns an unrecognised post into an advert because of its group", () => {
    expect(classifyPost(post("Buen día a todos, ¿alguien sabe de una mudadora?"), "alquiler").kind).toBe("otro");
    expect(classifyPost(post("Buen día a todos"), "compraventa").kind).toBe("otro");
  });

  it("says why", () => {
    expect(classifyPost(post("Busco casa"), "alquiler").reason).toBeTruthy();
  });
});

describe("groupKind", () => {
  it("knows the registered groups", () => {
    const [id, kind] = Object.entries(FB_GROUP_REGISTRY)[0]!;
    expect(groupKind(id, "")).toBe(kind);
    expect(Object.keys(FB_GROUP_REGISTRY).length).toBeGreaterThanOrEqual(85);
  });

  it("reads a group's name by whole words", () => {
    expect(groupKind("1", "Ventanas y aberturas Montevideo")).toBe("mixto");
    expect(groupKind("2", "Aventura en moto")).toBe("autos");
    expect(groupKind("3", "Compra y venta Pando")).toBe("compraventa");
  });

  it("reads a new group's kind from its name, or calls it mixed", () => {
    expect(groupKind("999", "Compra venta Canelones")).toBe("compraventa");
    expect(groupKind("999", "Alquileres zona este")).toBe("alquiler");
    expect(groupKind("999", "Autos usados Uruguay")).toBe("autos");
    expect(groupKind("999", "Vecinos del barrio")).toBe("mixto");
    // Measured on 2026-12-12: the busiest selling group was read as mixed.
    expect(groupKind("999", "Vende Manga Piedras Blancas y Curva de Maroñas")).toBe("compraventa");
    expect(groupKind("999", "Punta de rieles ventas y tranzas")).toBe("compraventa");
  });
});
