import { describe, expect, it } from "vitest";
import { mlDetailStalled } from "../../classes/rentals/mlDetail";
import { mlCardStore, toRawRental } from "../../classes/rentals/sources/mercadolibre";

// The search card names the official store that publishes: read live on 2026-12-30, when 2.596 of the
// 14.623 apartments for rent were of one, and every one of our rows still said "Mercado Libre".
const cockade = [{ key: "icon_cockade", type: "icon", icon: { key: "icon_cockade", alt_text: "Tienda oficial", icon_id: "icon_cockade" } }];
const attention = [{ key: "seller_featured_icon", type: "icon", icon: { key: "seller_experience_featured" } }];
const seller = (text: string, values: unknown[] = []) => ({ type: "seller", id: "seller", seller: { text, values } });
const card = (sellers: unknown[], title = "Alquiler Apartamento En Pocitos", signal: Record<string, unknown> = {}) => ({
  metadata: {
    id: "MLU701446219", category_id: "MLU1473", domain_id: "MLU-APARTMENTS_FOR_RENT", signal,
    url_params: new URLSearchParams({ permalink: "https://apartamento.mercadolibre.com.uy/MLU-701446219-apartamento", title }).toString(),
  },
  components: [{ type: "price", price: { current_price: { value: 30_000, currency: "UYU" } } }, ...sellers],
}) as never;

describe("who publishes a Mercado Libre card", () => {
  it("names the official store, written as ML's own page writes it", () => {
    expect(mlCardStore(card([seller("REMAX FOCUS {icon_cockade}", cockade)]))).toBe("Remax Focus");
    expect(mlCardStore(card([seller("CasaGrande {icon_cockade}", cockade)]))).toBe("Casagrande");
    expect(mlCardStore(card([seller("Engel & Völkers Montevideo {icon_cockade}", cockade)]))).toBe("Engel & Völkers Montevideo");
    expect(mlCardStore(card([seller("REMAX ÚNICO {icon_cockade}", cockade)]))).toBe("Remax Único");
  });

  it("never takes ML's praise, nor a name without the store badge", () => {
    expect(mlCardStore(card([seller("{seller_featured_icon} Excelente atención", attention)]))).toBeNull();
    expect(mlCardStore(card([seller("Por JUANPEREZ1987")]))).toBeNull();
    expect(mlCardStore(card([]))).toBeNull();
    // Praise and store on the same card: the store is the one with the badge.
    expect(mlCardStore(card([seller("{seller_featured_icon} Excelente atención", attention), seller("ACSA {icon_cockade}", cockade)]))).toBe("Acsa");
  });

  it("drops a name that is only a phone, and abstains between two stores", () => {
    expect(mlCardStore(card([seller("099 123 456 {icon_cockade}", cockade)]))).toBeNull();
    expect(mlCardStore(card([seller("ACSA {icon_cockade}", cockade), seller("Housi {icon_cockade}", cockade)]))).toBeNull();
  });

  it("puts the store on the advert, and the badge cancels a «dueño directo» of the title", () => {
    expect(toRawRental(card([seller("REMAX FOCUS {icon_cockade}", cockade)]))).toMatchObject({ sellerName: "Remax Focus", sellerType: "desconocido", ownerDirect: null });
    expect(toRawRental(card([seller("REMAX FOCUS {icon_cockade}", cockade)], "Dueño Directo Alquilo Apartamento En Pocitos")))
      .toMatchObject({ sellerName: "Remax Focus", sellerType: "desconocido", ownerDirect: null });
  });

  it("keeps the placeholder when the card names nobody", () => {
    const row = toRawRental(card([seller("{seller_featured_icon} Excelente atención", attention)]));
    expect(row?.sellerName).toBe("Mercado Libre");
    expect(row?.ownerDirect).toBeUndefined();
  });
});

describe("the item-page reader tells when Mercado Libre stops serving it", () => {
  it("counts as blocked with work waiting and almost nothing read in days", () => {
    expect(mlDetailStalled(240, 4)).toBe(true);
    expect(mlDetailStalled(240, 50)).toBe(false);
    // An empty queue reads nothing because there is nothing to read.
    expect(mlDetailStalled(12, 0)).toBe(false);
  });
});
