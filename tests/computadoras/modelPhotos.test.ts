// Una foto de producto para la pieza que sólo se vende en Marketplace: cuál se acepta y cuál no.
import { describe, expect, it, vi } from "vitest";
import { isPhotoOf, photosWanted, refreshModelPhotos, rememberPhotos, type ModelPhotoBook } from "../../classes/computadoras/modelPhotos";

const DAY = "2026-12-29";
const IMG = "https://http2.mlstatic.com/D_1-F.jpg";
const offer = (slug: string, over: Record<string, unknown> = {}) => ({ slug, role: slug.split(":")[0], label: "Intel Core i5-4460", source: "facebook", condition: "used", image: "https://fbcdn.net/a.jpg", ...over }) as Parameters<typeof rememberPhotos>[1][number];
const empty = (): ModelPhotoBook => ({ photos: {}, tried: {} });
const answer = (...titles: string[]) => ({ results: titles.map((title) => ({ title, category_id: "MLA1693", image: IMG })) });
const run = (fetcher: (params: Record<string, string>) => Promise<ReturnType<typeof answer> | null>, offers = [offer("cpu:i5-4460")], book: ModelPhotoBook | null = null, check = async () => true as boolean | null) =>
  refreshModelPhotos(book, offers, DAY, { fetcher, check, gapMs: 0 });

describe("la foto es de esa pieza", () => {
  it("el título la nombra, y a ninguna otra", () => {
    expect(isPhotoOf("cpu:i5-4460", "Procesador Intel Core I5-4460 3.2ghz Socket Lga1150 (Reacondicionado)", "MLA1693")).toBe(true);
    expect(isPhotoOf("gpu:rx-5700-xt", "Placa De Video Amd Sapphire Pulse Radeon Rx 5700 Xt 8gb", "MLA1658")).toBe(true);
    expect(isPhotoOf("cpu:i5-4460", "Procesador Intel Core I5-4590 3.3ghz", "MLA1693")).toBe(false);
    expect(isPhotoOf("cpu:i5-4460", "Procesador Intel 3.4 Ghz Lga 1150", "MLA1693")).toBe(false);
    expect(isPhotoOf("gpu:rx-5700-xt", "Placa De Video Radeon Rx 5700 8gb", "MLA1658")).toBe(false);
    expect(isPhotoOf("cpu:i5-4460", "Pc Armada Intel Core i5-4460 8gb Ram Ssd 240gb", "MLA1649")).toBe(false);
  });
  // Los primeros resultados del 29/12/2026.
  it("de una búsqueda real queda la pieza, y no un bloque de agua ni una PC", () => {
    const kept = (slug: string, category: string, titles: string[]) => titles.filter((title) => isPhotoOf(slug, title, category));
    expect(
      kept("gpu:rx-5700-xt", "MLA1658", [
        "Alphacool Eisblock Aurora Gpx-a Para Amd Radeon Rx 5700 Xt",
        "Tarjeta Gráfica Ardiyes 8 Gb Gddr6 3 Displayport Hdmi",
        "Placa De Video Gigabyte Radeon Rx 9070 Xt Gaming Oc Ice 16g",
        "Tarjeta Gráfica Msi Radeon Rx 5700 Xt 8gb Gddr6 256-bit Dp/h",
      ])
    ).toEqual(["Tarjeta Gráfica Msi Radeon Rx 5700 Xt 8gb Gddr6 256-bit Dp/h"]);
    // La que nombra un procesador se descarta: puede venir con él.
    expect(
      kept("motherboard:a320", "MLA1692", [
        "Mother Amd Asus A320m-r Pro Wifi Bluetooth Am4 Ryzen",
        "Motherboard Asus Prime A320m-k Am4 Ddr4 Usb 3.0 Hdmi A320 Color Negro",
        "Mother Pc Compatible Con A520g562 Ryzen Am4 Ddr4",
        "Mother Am4 Msi A520m-a Pro",
      ])
    ).toEqual(["Motherboard Asus Prime A320m-k Am4 Ddr4 Usb 3.0 Hdmi A320 Color Negro"]);
    expect(kept("cpu:i7-13700kf", "MLM1693", ["Procesador Intel Core I7-13700kf 16 Núcleos (...", "Kit Intel Core I7-13700k Unlocked", "Pc Gamer Rtx 4060 Intel Core I7 13700kf Ram 32gb 1tb Ssd"])).toEqual(["Procesador Intel Core I7-13700kf 16 Núcleos (..."]);
  });
});

describe("de dónde sale", () => {
  it("se recuerda la de una tienda antes que la de Mercado Libre, y nunca la de Marketplace", () => {
    const book = rememberPhotos({ photos: {}, tried: { "gpu:a": DAY } }, [offer("gpu:a", { source: "mercadolibre", image: "https://m/1.jpg" }), offer("gpu:a", { source: "store", condition: "new", image: "https://s/1.jpg" }), offer("gpu:b"), offer("gpu:c", { source: "store", image: "http://s/1.jpg" })], DAY);
    expect(book).toEqual({ photos: { "gpu:a": { image: "https://s/1.jpg", day: DAY, searched: false } }, tried: {} });
  });
  it("se busca la que no tiene ninguna, la más publicada primero, y no antes de un mes si no apareció", () => {
    const offers = [offer("gpu:a"), offer("gpu:b"), offer("gpu:b"), offer("gpu:c"), offer("gpu:d"), offer("case:x")];
    const book = { photos: { "gpu:a": { image: IMG, day: "2026-01-01", searched: true } }, tried: { "gpu:c": "2026-12-20", "gpu:d": "2026-11-01" } };
    expect(photosWanted(book, offers, DAY).map((row) => row.slug)).toEqual(["gpu:b", "gpu:d"]);
  });
  it("la primera que coincide; si no está en un país, el otro", async () => {
    const fetcher = vi.fn(async (params: Record<string, string>) => (params.country === "AR" ? answer("Intel Core i5-4590") : answer("Procesador Intel Core i5-4590", "Procesador Intel Core i5-4460")));
    const { book, found } = await run(fetcher);
    expect(found).toBe(1);
    expect(book.photos["cpu:i5-4460"]).toEqual({ image: IMG, day: DAY, searched: true });
    expect(fetcher.mock.calls.map(([params]) => params.country)).toEqual(["AR", "MX"]);
  });
  it("sin coincidencia se anota; con el puente caído no, y no se insiste", async () => {
    expect((await run(async () => answer())).book.tried).toEqual({ "cpu:i5-4460": DAY });
    const dead = vi.fn(async () => null);
    const { book } = await run(dead, [offer("cpu:i5-4460"), offer("cpu:i5-4590"), offer("cpu:i3-2100")]);
    expect(book).toEqual(empty());
    expect(dead).toHaveBeenCalledTimes(2);
  });
  it("una buscada hace tiempo que ya no carga se vuelve a buscar; sin respuesta, se conserva", async () => {
    const book = (): ModelPhotoBook => ({ photos: { "cpu:i5-4460": { image: "https://x/old.jpg", day: "2026-12-01", searched: true } }, tried: {} });
    const search = async () => answer("Procesador Intel Core i5-4460");
    expect((await run(search, undefined, book(), async () => false)).book.photos["cpu:i5-4460"]!.image).toBe(IMG);
    expect((await run(search, undefined, book(), async () => null)).book.photos["cpu:i5-4460"]!.image).toBe("https://x/old.jpg");
  });
});
