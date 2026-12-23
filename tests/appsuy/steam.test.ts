import { describe, expect, it } from "vitest";
import { parseSteamItem, STEAM_SCREENSHOTS_MAX, type SteamItem } from "../../classes/apps-uy/steam";

const NOW = "2026-12-23T12:00:00Z";
const item = (patch: Partial<SteamItem> = {}): SteamItem => ({
  appid: 246420,
  success: 1,
  visible: true,
  release: { steam_release_date: 1389031980 },
  best_purchase_option: { final_price_in_cents: "7100", original_price_in_cents: "14200" },
  assets: { asset_url_format: "steam/apps/246420/${FILENAME}?t=1", header: "abc/header.jpg" },
  reviews: { summary_filtered: { review_count: 17693, percent_positive: 97 } },
  screenshots: {
    all_ages_screenshots: [5, 2, 1, 4, 3].map(n => ({ filename: `steam/apps/246420/s${n}.jpg?t=1`, ordinal: n })),
  },
  ...patch,
});

describe("parseSteamItem", () => {
  it("un juego que salió: fecha, precio de lista (no la rebaja), portada y capturas en orden", () => {
    const info = parseSteamItem(item(), NOW)!;
    expect(info).toMatchObject({
      state: "disponible",
      releaseDate: "2014-01-06",
      releasePrecision: "dia",
      isFree: false,
      listPriceUyu: 142,
      reviews: { count: 17693, percentPositive: 97 },
      checkedAt: NOW,
    });
    expect(info.coverUrl).toBe("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/246420/abc/header.jpg?t=1");
    expect(info.screenshots).toHaveLength(STEAM_SCREENSHOTS_MAX);
    expect(info.screenshots[0]).toContain("/s1.600x338.jpg?t=1");
  });

  it("uno que no salió dice la fecha con la precisión que publicó el estudio, o ninguna", () => {
    const soon = (coming_soon_display: string) =>
      parseSteamItem(
        item({ release: { is_coming_soon: true, steam_release_date: 1804590000, coming_soon_display }, best_purchase_option: undefined }),
        NOW,
      )!;
    expect(soon("date_full")).toMatchObject({ state: "proximamente", releaseDate: "2027-03-09", releasePrecision: "dia", listPriceUyu: null });
    expect(soon("date_quarter").releasePrecision).toBe("trimestre");
    expect(soon("text_comingsoon")).toMatchObject({ releaseDate: null, releasePrecision: null });
  });

  it("acceso anticipado y gratis se distinguen", () => {
    expect(parseSteamItem(item({ release: { steam_release_date: 1, is_early_access: true } }), NOW)!.state).toBe("acceso-anticipado");
    expect(parseSteamItem(item({ is_free: true }), NOW)).toMatchObject({ isFree: true, listPriceUyu: null });
  });

  it("con pocas reseñas no hay porcentaje", () => {
    expect(parseSteamItem(item({ reviews: { summary_filtered: { review_count: 3, percent_positive: 100 } } }), NOW)!.reviews).toBeNull();
  });

  it("lo que Steam no devuelve no es un dato: queda lo anterior", () => {
    expect(parseSteamItem(undefined, NOW)).toBeNull();
    expect(parseSteamItem(item({ success: 8 }), NOW)).toBeNull();
    expect(parseSteamItem(item({ visible: false }), NOW)).toBeNull();
  });
});
