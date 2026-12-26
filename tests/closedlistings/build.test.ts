import { afterEach, describe, expect, it, vi } from "vitest";
import { CLOSED_ESTADO, CLOSED_RUBROS as APP_RUBROS, CLOSED_STATES as APP_STATES, CLOSED_WINDOW_DAYS as APP_DAYS } from "../../app/utils/closedListings";
import { CLOSED_WINDOW_DAYS, closedListing, countClosed, facebookClosed, rentalClosed, saleClosed, saleTwinKey, vehicleClosed, type ClosedInput, type ClosedItem } from "../../classes/closedlistings/build";
import { answeredAsUsual, askPortal, checkOf, checkQueue, takeTurns, type ClosedCheck } from "../../classes/closedlistings/confirm";
import { casaswebVerdict, checkId, CLOSED_PORTALS, gallitoVerdict, infocasasVerdict, portalAnswer } from "../../classes/closedlistings/portals";
import { closedChanges, looksThin } from "../../classes/closedlistings/store";
import { CLOSED_RUBROS, CLOSED_STATES, type ClosedListing } from "../../classes/closedlistings/types";

const input = (over: Partial<ClosedInput> = {}): ClosedInput => ({
  id: "fb:1", part: "facebook", rubro: "computadoras", state: "sold", since: "2026-12-24T10:00:00.000Z",
  title: "Pc gamer gama media", price: 55_000, currency: "UYU", image: "https://fotos.cambio-uruguay.com/fb/1/a.jpg",
  url: "https://www.facebook.com/marketplace/item/1/", place: ["Maldonado, Uruguay"], source: "facebook", ...over,
});
const item = (over: Partial<ClosedItem> = {}): ClosedItem => ({ id: "1", state: "sold", since: "2026-12-24T10:00:00.000Z", title: null, image: null, ...over });

describe("closedListing", () => {
  it("publishes what the advert asked, its place and that its portal says it sold", () => {
    expect(closedListing(input())).toMatchObject({ price: 55_000, currency: "UYU", place: "Maldonado", certain: 2, words: "pc gamer gama media maldonado" });
  });
  it("an advert Facebook took down keeps no photo and no link, and is not called sold", () => {
    expect(closedListing(input({ state: "removed" }))).toMatchObject({ image: null, url: null, certain: 0 });
  });
  it("drops a price nobody asks in that currency instead of publishing it wrong", () => {
    expect(closedListing(input({ price: 950 }))).toMatchObject({ price: null, currency: null });
    expect(closedListing(input({ price: 11_111 }))).toMatchObject({ price: null, currency: null });
    expect(closedListing(input({ price: 950, currency: "USD" }))).toMatchObject({ price: 950, currency: "USD" });
  });
  it("sold comes before reserved, and both before what just left", () => {
    expect((["sold", "reserved", "paused", "removed", "unlisted"] as const).map(state => closedListing(input({ state }))!.certain)).toEqual([2, 1, 1, 0, 0]);
  });
  it("never keeps a picture address that expires", () => {
    expect(closedListing(input({ image: "https://scontent.fbcdn.net/a.jpg" }))!.image).toBeNull();
  });
  it("needs a title and a date", () => {
    expect(closedListing(input({ title: " " }))).toBeNull();
    expect(closedListing(input({ since: undefined }))).toBeNull();
  });
});

describe("which adverts count", () => {
  it("an item two directories publish is told once, by the more specific one", () => {
    const row = { title: "Monopatín eléctrico", price: 12_000, currency: "UYU" };
    const listings = facebookClosed([item()], new Map([["equipar", new Map([["1", row]])], ["movilidad", new Map([["1", row]])]]));
    expect(listings.map(listing => [listing.id, listing.rubro])).toEqual([["fb:1", "movilidad"]]);
  });
  it("an item no directory ever published is not told", () => {
    expect(facebookClosed([item()], new Map())).toEqual([]);
  });
  it("a car its portal took down was last published the day we last saw it; it was not sold", () => {
    const row = { key: "MLU-1", retiredAt: "2026-12-21T08:00:00.000Z", firstSeen: "2026-11-01", lastSeen: "2026-12-19T08:00:00.000Z", listing: { source: "mercadolibre", title: "Gol 2015", price: 9_000, currency: "USD", year: 2015, km: null } };
    expect(vehicleClosed("autos", row)).toMatchObject({ state: "unlisted", certain: 0, since: row.lastSeen, facts: { year: 2015 } });
    expect(vehicleClosed("autos", { ...row, retiredAt: null })).toBeNull();
    // Facebook has its own half, and Fidocar keeps a sold car's page up.
    for (const source of ["facebook", "fidocar"]) expect(vehicleClosed("autos", { ...row, listing: { ...row.listing, source } })).toBeNull();
  });
  it("a rental is told by its own title, or when its portal says it is down; never on an assumption", () => {
    const row = { advertId: "infocasas:1", title: "Apartamento en Pocitos", price: 25_000, currency: "UYU", lastSeen: "2026-12-10", source: "infocasas", outcome: "assumed_rented" };
    expect(rentalClosed(row)).toBeNull();
    expect(rentalClosed(row, true)).toMatchObject({ state: "unlisted", certain: 0 });
    expect(rentalClosed({ ...row, title: "ALQUILADO Apartamento en Pocitos" })).toMatchObject({ state: "sold" });
    expect(rentalClosed({ ...row, title: "Reservado - Apartamento en Pocitos" })).toMatchObject({ state: "reserved" });
  });
  it("a home for sale goes through the sales directory's own vetoes", () => {
    const listing = {
      id: "sale:infocasas:194343582", listingId: "infocasas:194343582", source: "infocasas", operation: "sale", url: "https://www.infocasas.com.uy/casa-en-salinas/194343582",
      title: "Casa en Salinas", description: "Casa de tres dormitorios", price: { amount: 120_000, currency: "USD" }, propertyType: "casa", department: "Canelones", locality: "Salinas", neighborhood: "",
      bedrooms: 3, bathrooms: 1, area: null, areas: null, image: null, images: [], sellerName: "Inmobiliaria Uno", riskFlags: [], amenities: [], lastSeen: "2026-12-01T06:00:00.000Z",
    };
    const row = { id: listing.id, firstSeen: "2026-10-01T06:00:00.000Z", lastSeen: listing.lastSeen, listing };
    const closed = saleClosed(row);
    expect(closed).toMatchObject({ state: "unlisted", price: 120_000, currency: "USD", place: "Salinas, Canelones" });
    expect(JSON.stringify(closed)).not.toContain("Inmobiliaria Uno");
    expect(saleClosed({ ...row, listing: { ...listing, price: { amount: 195_000, currency: "UYU" } } })).toBeNull();
    expect(saleTwinKey(listing)).toBe(saleTwinKey({ ...listing, title: "CASA en  Salinas" }));
  });
});

describe("asking a portal whether an advert is down", () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status: number, location: string | null = null, body = "") => ({ status, location, body });
  it("InfoCasas: only its own answer about that number counts", () => {
    expect(infocasasVerdict("194189698", reply(301, "/alquiler/apartamentos?addeletedid=194189698"))).toBe("down");
    expect(infocasasVerdict("194343582", reply(301, "/casa-de-3-dormitorios/194343582"))).toBe("up");
    // Some deleted adverts redirect to a bare list; a 404 would be every advert's if the address went away.
    for (const [status, location] of [[404, null], [410, null], [200, null], [301, "/"], [301, "/venta/apartamentos/montevideo/la-blanqueada"], [301, "/alquiler/apartamentos?addeletedid=1"], [301, "https://www.fincaraiz.com.co/x/194343582"]] as const) {
      expect(infocasasVerdict("194343582", reply(status, location))).toBe("unclear");
    }
  });
  it("Casasweb: a deleted advert answers 404 or the listing of its zone, a live one its own page", () => {
    const page = (title: string) => reply(200, null, `<html><head><title>${title}</title></head></html>`);
    expect(casaswebVerdict("CW260295", reply(404))).toBe("down");
    expect(casaswebVerdict("CW258084", reply(301, "https://casasweb.com/alquiler/casas/montevideo/carrasco"))).toBe("down");
    expect(casaswebVerdict("CW257540", page("Solaris Parque - CW257540 | Casasweb"))).toBe("up");
    expect(casaswebVerdict("CW257540", reply(301, "/VENTA_X_CW257540"))).toBe("up");
    for (const other of [page("Casas en alquiler en Canelones | Casasweb"), page("Just a moment..."), reply(301, "/"), reply(302, "/login"), reply(301, "https://otro.com/alquiler/casas")]) {
      expect(casaswebVerdict("CW257540", other)).toBe("unclear");
    }
  });
  it("Gallito: it says the advert was taken down, and a live one redirects to its own address", () => {
    const id = "6ac77f61f125506fbb7b5169";
    const gone = '<h1 class="text-2xl">Este aviso ya no está disponible</h1><p class="mt-1">Lo dieron de baja. Mira estos avisos parecidos en Centro.</p>';
    expect(gallitoVerdict(id, reply(410))).toBe("down");
    expect(gallitoVerdict(id, reply(200, null, gone))).toBe("down");
    expect(gallitoVerdict(id, reply(301, "https://www.gallito.com.uy/alquiler-apartamento-centro-montevideo-2-dormitorios-inmuebles-30126755"))).toBe("up");
    // It answers 404 to an id that never existed.
    for (const other of [reply(404), reply(200, null, "<title>Gallito Luis IA</title>"), reply(301, "/"), reply(301, `https://www.gallito.com.uy/property/${id}`)]) expect(gallitoVerdict(id, other)).toBe("unclear");
  });
  it("a portal that says «gone» of adverts still published is not believed about any other", async () => {
    // Nothing reaches the database: the run stops before the first question that would be stored.
    const asked = vi.fn(async (_url: string) => new Response(null, { status: 410 }));
    vi.stubGlobal("fetch", asked);
    for (const portal of CLOSED_PORTALS.filter(({ key }) => key !== "infocasas")) {
      const ids = portal.key === "elpais" ? ["elpais:6ac77f61f125506fbb7b5169", "elpais:6b106969ad0e0f88cc34a3b5"] : ["casasweb:CW1", "casasweb:CW2"];
      const checks = new Map<string, ClosedCheck>();
      asked.mockClear();
      expect(await askPortal({ ...portal, gapMs: 0 }, ids.slice(1), checks, ids.slice(0, 1))).toMatchObject({ asked: 0, down: 0, stopped: true });
      expect(asked.mock.calls.map(([url]) => url)).toEqual([portal.url(portal.number(ids[0]!)!)]);
      expect(await askPortal({ ...portal, gapMs: 0 }, ids.slice(1), checks, [])).toMatchObject({ asked: 0, stopped: true });
      expect(checks.size).toBe(0);
    }
  });
  it("a portal that answers about no advert is not answering as usual; one with nothing due is", () => {
    const run = { asked: 50, down: 0, up: 0, unclear: 50, refused: 0, stopped: false };
    expect(answeredAsUsual(run)).toBe(false);
    expect(answeredAsUsual({ ...run, up: 1, unclear: 49 })).toBe(true);
    expect(answeredAsUsual({ ...run, down: 40, unclear: 5, refused: 5, stopped: true })).toBe(false);
    expect(answeredAsUsual({ ...run, asked: 0, unclear: 0 })).toBe(true);
  });
  it("a refusal is not an answer: nothing is stored about the advert", () => {
    for (const portal of CLOSED_PORTALS) for (const status of [401, 403, 429, 500, 503]) expect(portalAnswer(portal, "1", reply(status))).toBeNull();
  });
  it("an unclear answer waits its week, so it cannot hold the queue", () => {
    const now = new Date("2026-12-25T12:00:00.000Z");
    const seen = [{ id: "infocasas:1", lastSeen: "2026-12-01" }, { id: "infocasas:2", lastSeen: "2026-11-01" }];
    const unclear = (at: string) => new Map([["infocasas:1", { id: "infocasas:1", answer: "unclear" as const, at }]]);
    expect(checkQueue(seen, unclear("2026-12-25T11:00:00.000Z"), now)).toEqual(["infocasas:2"]);
    expect(checkQueue(seen, unclear("2026-12-17T11:00:00.000Z"), now)).toEqual(["infocasas:2", "infocasas:1"]);
  });
  it("asks the never asked first, and again only about the ones that were not down a week ago", () => {
    const now = new Date("2026-12-25T12:00:00.000Z");
    const at = (day: string) => `2026-12-${day}T12:00:00.000Z`;
    const checks = new Map<string, ClosedCheck>([
      ["infocasas:1", { id: "infocasas:1", answer: "down", at: at("10") }],
      ["infocasas:2", { id: "infocasas:2", answer: "up", at: at("10") }],
      ["infocasas:3", { id: "infocasas:3", answer: "up", at: at("24") }],
      ["infocasas:4", { id: "infocasas:4", answer: "down", at: at("02") }],
    ]);
    // 4 was down on the 2nd and published again until the 5th: that answer is no longer about it.
    const seen = ["1", "2", "3", "4", "5"].map(id => ({ id: `infocasas:${id}`, lastSeen: id === "5" ? "2026-11-20" : "2026-12-05" })).map(row => (row.id === "infocasas:1" ? { ...row, lastSeen: "2026-12-01" } : row));
    expect(checkQueue(seen, checks, now)).toEqual(["infocasas:4", "infocasas:5", "infocasas:2"]);
    expect(checkOf(checks, "infocasas:4", "2026-12-05")).toBeUndefined();
  });
  it("homes and rentals take turns, and the longer queue keeps its order", () => {
    expect(takeTurns(["a", "b", "c"], ["1"])).toEqual(["a", "1", "b", "c"]);
    expect(takeTurns([], ["1", "2"])).toEqual(["1", "2"]);
  });
  it("a rental and a sale of one portal share the number, and the other portals are never asked", () => {
    expect(["infocasas:194375371", "sale:infocasas:194343582", "sale:casasweb:257540", "casasweb:CW257540", "casasweb:TKA13164754", "elpais:6ac77f61f125506fbb7b5169"].map(checkId)).toEqual([
      "infocasas:194375371", "infocasas:194343582", "casasweb:CW257540", "casasweb:CW257540", "casasweb:TKA13164754", "elpais:6ac77f61f125506fbb7b5169",
    ]);
    expect(["mercadolibre:MLU700106741", "tiktok:7300000000000000000", "facebook:1", "elpais:x"].map(checkId)).toEqual([null, null, null, null]);
  });
});

describe("what gets written", () => {
  const rows = [closedListing(input())!, closedListing(input({ id: "fb:2" }))!];
  const stored = new Map(closedChanges(rows, new Map()).upserts.map(row => [row.id, row.hash]));
  it("the same rows twice write nothing", () => {
    expect(closedChanges(rows, stored)).toEqual({ upserts: [], deletes: [] });
  });
  it("a row that left is deleted, unless its source still vouches for it", () => {
    expect(closedChanges([rows[0]], stored).deletes).toEqual(["fb:2"]);
    expect(closedChanges([rows[0]], stored, new Set(["fb:2"])).deletes).toEqual([]);
  });
  it("half of what is published missing is a failed read, not a market back on sale", () => {
    expect(looksThin(99, 200)).toBe(true);
    expect(looksThin(100, 200)).toBe(false);
    expect(looksThin(0, 199)).toBe(false);
  });
  it("counts by directory and state", () => {
    expect(countClosed([...rows, { rubro: "autos", state: "unlisted" } as ClosedListing])).toMatchObject({ computadoras: { sold: 2 }, autos: { unlisted: 1 }, motos: {} });
  });
});

describe("the site reads the same lists", () => {
  it("directories, states and window match", () => {
    expect([...APP_RUBROS]).toEqual([...CLOSED_RUBROS]);
    expect([...APP_STATES]).toEqual([...CLOSED_STATES]);
    expect(APP_DAYS).toBe(CLOSED_WINDOW_DAYS);
  });
  it("every stored state can be chosen on the page, once", () => {
    expect(Object.values(CLOSED_ESTADO).flatMap(estado => estado.states).sort()).toEqual([...CLOSED_STATES].sort());
  });
});
