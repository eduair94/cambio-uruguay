import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { casaswebDetailQueue, casaswebSurface, keepCasaswebDetail, readCasaswebLandDetail, readCasaswebLandPage, readCasaswebLands } from "../../classes/terrenos/sources/casasweb";
import { INFOCASAS_LAND_STREAMS, infoCasasLandUrl, readInfoCasasLand, readInfoCasasLands, type InfoCasasLandRow } from "../../classes/terrenos/sources/infocasas";
import { readCategory, readFlood } from "../../classes/terrenos/soil";
import type { LandPart, LandReading } from "../../classes/terrenos/types";
import { NOW, reading } from "./factory";

const all = async (parts: AsyncGenerator<LandPart>): Promise<LandPart[]> => {
  const list: LandPart[] = [];
  for await (const part of parts) list.push(part);
  return list;
};
/** A clock that moves on only when a page is asked. */
const clock = (secondsPerPage: number) => {
  let at = Date.parse(NOW);
  return { now: () => new Date(at), tick: () => { at += secondsPerPage * 1_000; } };
};

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const raw = (over: Record<string, unknown> = {}) => ({
  id: 194763501, operation_type_id: 1, property_type: { id: 3, name: "Terreno" }, title: "Terreno en Ocean Park", description: "Llamar al 099 123 456", link: "/terreno/194763501",
  price: { amount: 50_000, currency: { name: "U$S" } }, m2Terrain: 720, m2: 720, showAddress: true, address: "Calle 1", latitude: -34.88, longitude: -55.05,
  locations: { country: [{ name: "Uruguay" }], state: [{ name: "Maldonado" }], neighbourhood: [{ name: "Ocean Park" }, { name: "Punta Ballena" }] },
  owner: { id: 7, name: "Inmobiliaria Ejemplo", type: "inmobiliaria" }, created_at: "2026-12-20", images: [], ...over,
}) as unknown as InfoCasasLandRow;

describe("InfoCasas", () => {
  it("reads one advert field by field and keeps no phone", () => {
    const land = readInfoCasasLand(raw(), "terrenos", NOW);
    expect(land).toMatchObject({ id: "infocasas:194763501", declared: 720, place: "Ocean Park", area: "Punta Ballena", geo: { lat: -34.88, lng: -55.05 }, publishedAt: "2026-12-20", rural: false });
    expect(JSON.stringify(land)).not.toContain("123 456");
  });
  it("a hidden address keeps the zone the portal draws and never the street", () => {
    const hidden = readInfoCasasLand(raw({ showAddress: false, pointType: true, address: "Bariloche entre Sarmiento y Coconut Grove" }), "terrenos", NOW);
    expect(hidden).toMatchObject({ geo: { lat: -34.88, lng: -55.05, around: true }, address: "" });
    expect(JSON.stringify(hidden)).not.toContain("Bariloche");
    // Without its street the point is never sold as the exact one, whatever the portal calls it.
    expect(readInfoCasasLand(raw({ showAddress: false, pointType: false }), "terrenos", NOW)).toMatchObject({ geo: { around: true } });
  });
  it("tells a zone from a point, and drops a point outside the country", () => {
    const geo = (over: Record<string, unknown>) => (readInfoCasasLand(raw(over), "terrenos", NOW) as LandReading).geo;
    expect(geo({ pointType: false })).toEqual({ lat: -34.88, lng: -55.05 });
    expect(geo({ pointType: true })).toEqual({ lat: -34.88, lng: -55.05, around: true });
    expect(geo({ showAddress: false, latitude: 0, longitude: 0 })).toBeNull();
    expect(geo({ latitude: null })).toBeNull();
  });
  it("keeps the video of the advert, and only one of YouTube", () => {
    const video = (youtube: unknown) => (readInfoCasasLand(raw({ youtube }), "terrenos", NOW) as LandReading).videoId;
    expect(video("https://www.youtube.com/embed/ldS4kkHqvjA")).toBe("ldS4kkHqvjA");
    expect(video("https://www.youtube.com/watch?si=x&v=ldS4kkHqvjA&t=3")).toBe("ldS4kkHqvjA");
    expect(video("https://youtu.be/ldS4kkHqvjA?si=1")).toBe("ldS4kkHqvjA");
    expect(video("https://otro.com/embed/ldS4kkHqvjA")).toBeUndefined();
    expect(video(null)).toBeUndefined();
  });
  it("sold, paused and priceless adverts are withdrawn; other operations are not land for sale", () => {
    expect(readInfoCasasLand(raw({ sold: true }), "terrenos", NOW)).toBe("withdrawn");
    expect(readInfoCasasLand(raw({ operation_type_id: 2 }), "terrenos", NOW)).toBeNull();
    expect(readInfoCasasLand(raw({ link: "https://otro.com/194763501" }), "terrenos", NOW)).toBeNull();
  });
  it("asks only for addresses its robots.txt allows", () => {
    expect(infoCasasLandUrl("terrenos", "Treinta y Tres", 1)).toBe("https://www.infocasas.com.uy/venta/terrenos/treinta-y-tres?order=3");
    expect(infoCasasLandUrl("chacras-o-campos", "Cerro Largo", 3)).toBe("https://www.infocasas.com.uy/venta/chacras-o-campos/cerro-largo/pagina3?order=3");
    expect(() => infoCasasLandUrl("terrenos", "Springfield", 1)).toThrow();
  });
  const list = (department: string, page: number, total: number) => {
    const rows = Array.from({ length: Math.max(0, Math.min(21, total - (page - 1) * 21)) }, (_, index) => {
      const id = Number(`${department.length}${page}${String(index).padStart(2, "0")}`);
      return raw({ id, link: `/terreno/${id}`, locations: { country: [{ name: "Uruguay" }], state: [{ name: department }], neighbourhood: [] } });
    });
    const searchFast = { data: rows, paginatorInfo: { currentPage: page, lastPage: Math.max(1, Math.ceil(total / 21)), total, hasMorePages: page < Math.ceil(total / 21) } };
    return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { fetchResult: { searchFast } } } })}</script>`;
  };
  const answer = (total: number) => async (url: string) => {
    const [, department, page] = /\/(maldonado|rocha|salto)(?:\/pagina(\d+))?\?/.exec(url)!;
    return list(department![0]!.toUpperCase() + department!.slice(1), Number(page ?? 1), total);
  };
  it("a portal that stops answering cuts the run short and no list looks whole", async () => {
    let asked = 0;
    const parts = await all(readInfoCasasLands({ whole: INFOCASAS_LAND_STREAMS, newest: true, fetchPage: async () => { asked++; return null; } }));
    expect(parts.length).toBeGreaterThan(0);
    for (const part of parts) expect(part).toMatchObject({ whole: false, listings: [] });
    expect(asked).toBeLessThan(20);
  });
  it("gives each list as it ends, and what does not fit in the time stays for the next run", async () => {
    const { now, tick } = clock(8), pages = answer(63);
    const parts = await all(readInfoCasasLands({
      whole: ["terrenos/maldonado", "terrenos/rocha", "terrenos/salto"], newest: false, maxDurationMs: 33_000, now, fetchPage: async url => { tick(); return pages(url); },
    }));
    expect(parts.map(({ stream, whole, seen, note }) => ({ stream, whole, seen, note }))).toEqual([
      { stream: "terrenos/maldonado", whole: true, seen: 63, note: "" }, { stream: "terrenos/rocha", whole: false, seen: 42, note: "sin tiempo" },
    ]);
  });
  it("one page that fails leaves only its own list unfinished", async () => {
    const pages = answer(63);
    const parts = await all(readInfoCasasLands({
      whole: ["terrenos/maldonado", "terrenos/rocha"], newest: false, fetchPage: async url => (url.includes("maldonado/pagina2") ? null : pages(url)),
    }));
    expect(parts.map(({ whole, failed }) => ({ whole, failed }))).toEqual([{ whole: false, failed: 1 }, { whole: true, failed: 0 }]);
  });
  it("reads the newest adverts of the lists that are not read whole", async () => {
    const parts = await all(readInfoCasasLands({ whole: ["terrenos/maldonado"], newest: true, fetchPage: async () => null }));
    expect(parts[0]!.stream).not.toBe("terrenos/maldonado");
  });
});

describe("Casasweb", () => {
  it("reads the cards of the list", () => {
    const page = readCasaswebLandPage(fixture("casasweb_terrenos.html"), NOW, "terrenos");
    expect(page?.total).toBe(585);
    expect(page!.listings.length).toBeGreaterThanOrEqual(3);
    for (const land of page!.listings) expect(land).toMatchObject({ source: "casasweb", rural: false, department: expect.any(String), description: "" });
  });
  it("another page is a failed page, not an empty list", () => {
    expect(readCasaswebLandPage("<html><body>Mantenimiento</body></html>", NOW, "terrenos")).toBeNull();
  });
  it("the advert's own page brings surface with its unit, point and text", () => {
    const card = reading({ id: "casasweb:CW258856", source: "casasweb", url: "https://casasweb.com/VENTA_Terreno_CW258856", amount: 64_000 });
    expect(readCasaswebLandDetail(fixture("casasweb_ficha.html"), card, NOW)).toMatchObject({ declared: 720, amount: 64_000, currency: "USD", detailReadAt: NOW, geo: { lat: expect.any(Number) } });
    expect(readCasaswebLandDetail(fixture("casasweb_ficha.html"), { ...card, id: "casasweb:CW999999" }, NOW)).toBeNull();
  });
  it("keeps what the page said until it is read again, with the card's own price", () => {
    const card = reading({ id: "casasweb:CW1", source: "casasweb", lastSeen: NOW }), read = { ...card, description: "propia", detailReadAt: "2026-12-20T00:00:00.000Z" };
    expect(keepCasaswebDetail(read, card)).toMatchObject({ description: "propia", detailReadAt: read.detailReadAt });
    expect(keepCasaswebDetail(read, { ...card, amount: 1 })).toMatchObject({ description: "propia", amount: 1, detailReadAt: "1970-01-01T00:00:00.000Z" });
    expect(keepCasaswebDetail({ ...read, detailReadAt: "2026-11-01T00:00:00.000Z" }, card).description).toBe("propia");
  });
  it("asks first for the pages nobody read, then for the oldest, and lets one that said nothing rest", () => {
    const at = (id: string, over: object) => reading({ id: `casasweb:${id}`, source: "casasweb", ...over });
    const queue = casaswebDetailQueue([
      at("FRESH", { detailReadAt: "2026-12-20T00:00:00.000Z" }), at("OLD", { detailReadAt: "2026-11-20T00:00:00.000Z" }), at("OLDEST", { detailReadAt: "2026-10-20T00:00:00.000Z" }),
      at("NEW", {}), at("TRIED", { detailTriedAt: "2026-12-25T00:00:00.000Z" }), at("RETRY", { detailTriedAt: "2026-12-20T00:00:00.000Z" }),
    ], Date.parse(NOW), 1);
    expect(queue.first.map(row => row.id)).toEqual(["casasweb:NEW", "casasweb:RETRY"]);
    expect(queue.again.map(row => row.id)).toEqual(["casasweb:OLDEST"]);
  });
  it("dead pages at the head of the queue rest too, so the next run goes past them", async () => {
    // The fixture has four cards: with four others in a second list, five silent pages stop the run.
    const lists: Record<string, string> = { terrenos: fixture("casasweb_terrenos.html"), chacras: fixture("casasweb_terrenos.html").replace(/CW2(\d{5})/g, "CW8$1") };
    const known = new Map<string, LandReading>(), asked: string[][] = [];
    for (let run = 0; run < 2; run++) {
      const pages: string[] = [];
      const parts = await all(readCasaswebLands({
        whole: ["terrenos", "chacras"], newest: false, known: id => known.get(id), now: () => new Date(NOW),
        fetchPage: async url => { const list = lists[url.split("/venta/")[1] ?? ""]; if (url.includes("VENTA_")) pages.push(url); return list ?? null; },
      }));
      parts.forEach(part => part.listings.forEach(row => known.set(row.id, row)));
      asked.push(pages);
    }
    expect(asked[0]).toHaveLength(5);
    expect(asked[1]).toHaveLength(3);
    expect(asked[1]!.some(url => asked[0]!.includes(url))).toBe(false);
  });
  it("a pager that does not say which page it is cannot end a list", async () => {
    const html = fixture("casasweb_terrenos.html"), options = { whole: ["terrenos"], newest: false, known: () => undefined };
    const read = async (page: string) => (await all(readCasaswebLands({ ...options, fetchPage: async url => (url.endsWith("/venta/terrenos") ? page : null) })))[0]!;
    expect(await read(html.replace(/aria-current="?page"?/g, ""))).toMatchObject({ whole: false, failed: 1 });
    // The fixture has a few cards of 585: reaching the last page with them is not the whole list either.
    expect((await read(html)).whole).toBe(false);
  });
  it("reads the unit next to the figure", () => {
    expect([casaswebSurface("720 m²"), casaswebSurface("100 ha"), casaswebSurface("consultar")]).toEqual([720, 1_000_000, null]);
  });
});

describe("official maps", () => {
  const plan = (NOMBRE: string) => ({ attributes: { NOMBRE, NOMBRE_INSTRUM: "DIRECTRICES DEPARTAMENTALES DE MALDONADO" } });
  it("names the category only when every plan agrees", () => {
    expect(readCategory({ features: [plan("Categoría Urbano no Consolidado")] })?.category).toBe("urbano");
    expect(readCategory({ features: [plan("Suburbana")] })?.category).toBe("suburbano");
    expect(readCategory({ features: [plan("Rural Productivo"), plan("Suburbana")] })?.category).toBeNull();
    expect(readCategory({ features: [] })).toEqual({ category: null, instrument: "" });
    expect(readCategory({ error: { code: 500 } })).toBeNull();
  });
  it("takes the most severe flood area, and an error is not a dry point", () => {
    expect(readFlood({ results: [{ layerId: 5 }, { layerId: 2 }] })).toBe("alta");
    expect(readFlood({ results: [] })).toBeNull();
    expect(readFlood({ error: {} })).toBeUndefined();
  });
});
