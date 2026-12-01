import { describe, expect, it } from "vitest";
import { amountsIn, candidateQuery, listingDepartment, normalizeListings, placeWords, rankCandidates, type CandidateRow, type VideoListing } from "../../classes/rentalreactions/match";
import { DEFAULT_LAYOUT, cellSecond } from "../../classes/rentalreactions/video";

const listing = (over: Partial<VideoListing> = {}): VideoListing => ({
  startSec: 46,
  endSec: 132,
  overlayText: "CENTRO / 1 DORM · $21.000 + $3.500 GC · $24.500",
  neighborhood: "Centro",
  bedrooms: 1,
  price: 21000,
  commonExpenses: 3500,
  currency: "UYU",
  listingText: "Alquiler 1 dormitorio Uruguay y Ejido $21.000 Gc $3500 Aseguradora o ANDA",
  propertySeconds: [50, 60],
  ...over,
});

const row = (key: string, over: Partial<CandidateRow> = {}): CandidateRow => ({
  key,
  neighborhood: "Centro",
  title: "Alquiler apartamento",
  offers: [{ listingId: `mercadolibre:${key}`, commonExpenses: 3500, image: `https://img.test/${key}.jpg` }],
  ...over,
});

describe("cellSecond", () => {
  it("counts cells in reading order across sheets", () => {
    expect(cellSecond(DEFAULT_LAYOUT, 0, 0)).toBe(0);
    expect(cellSecond(DEFAULT_LAYOUT, 0, 5)).toBe(10);
    expect(cellSecond(DEFAULT_LAYOUT, 2, 1)).toBe(26);
  });
});

describe("normalizeListings", () => {
  const raw = {
    listings: [
      {
        firstSheet: 7, firstCell: 3, lastSheet: 11, lastCell: 2, overlayText: "CENTRO / 1 DORM", neighborhood: "Centro",
        bedrooms: 1, price: 21000, commonExpenses: 3500, currency: "UYU",
        listingText: "Uruguay y Ejido, llamá al 098 898 341", propertyCells: [{ sheet: 8, cell: 1 }, { sheet: 99, cell: 0 }],
      },
      { firstSheet: 0, firstCell: 0, lastSheet: 6, lastCell: 2, overlayText: "", neighborhood: "", bedrooms: -1, price: 0, commonExpenses: null, currency: "EUR", listingText: "", propertyCells: [] },
      { firstSheet: 50, firstCell: 0, lastSheet: 51, lastCell: 0, overlayText: "", neighborhood: null, bedrooms: 1, price: 1, commonExpenses: null, currency: null, listingText: "", propertyCells: [] },
    ],
  };

  it("turns cells into seconds, sorts by start and drops what points outside the video", () => {
    const out = normalizeListings(raw, DEFAULT_LAYOUT, 13, 150);
    expect(out).toHaveLength(2);
    expect(out[0]!.startSec).toBe(0);
    expect(out[1]).toMatchObject({ startSec: 90, endSec: 136, price: 21000, commonExpenses: 3500, propertySeconds: [98] });
  });

  it("never keeps a phone number the model copied, nor values with no shape", () => {
    const [first, second] = normalizeListings(raw, DEFAULT_LAYOUT, 13, 150);
    expect(second!.listingText).not.toMatch(/\d{3}/);
    expect(first).toMatchObject({ neighborhood: null, bedrooms: null, price: null, currency: null });
    // Sin cuadros del inmueble, se compara contra el arranque del tramo.
    expect(first!.propertySeconds).toEqual([2]);
  });
});

describe("normalizeListings currency", () => {
  const one = (price: number, currency: string) =>
    normalizeListings(
      { listings: [{ firstSheet: 0, firstCell: 0, lastSheet: 0, lastCell: 1, overlayText: "", neighborhood: null, bedrooms: 0, price, commonExpenses: null, currency, listingText: "", propertyCells: [] }] },
      DEFAULT_LAYOUT,
      1,
      30,
    )[0]!.currency;
  it("reads a dollar rent above any real one as pesos with the wrong sign", () => {
    expect(one(12900, "USD")).toBe("UYU");
    expect(one(900, "USD")).toBe("USD");
  });
});

describe("placeWords", () => {
  it("keeps the words that say where, not the ones every listing says", () => {
    expect(placeWords("Alquiler 1 dormitorio Uruguay y Ejido $21.000 Gc $3500 Aseguradora o ANDA")).toEqual(["ejido"]);
  });
});

describe("candidateQuery", () => {
  const date = new Date("2026-11-30T12:00:00Z");
  it("filters on indexed fields with the exact price, bedrooms and a window around the video", () => {
    expect(candidateQuery(listing(), "Montevideo", date)).toEqual({
      department: "Montevideo",
      propertyType: { $in: ["apartamento", "casa"] },
      bedrooms: 1,
      priceUyu: 21000,
      lastSeen: { $gte: "2026-10-01" },
      firstSeen: { $lte: "2026-12-07" },
    });
  });
  it("does not search without price or in dollars", () => {
    expect(candidateQuery(listing({ price: null }), "Montevideo", date)).toBeNull();
    expect(candidateQuery(listing({ currency: "USD" }), "Montevideo", date)).toBeNull();
  });
  it("searches without the bedrooms filter when the video does not say them", () => {
    expect(candidateQuery(listing({ bedrooms: null }), "Montevideo", date)).not.toHaveProperty("bedrooms");
  });
  it("also tries the rent without common expenses when the label wrote the total", () => {
    const total = listing({ overlayText: "CENTRO MONOAMBIENTE $30.500 + $5.500 GC $36.000", price: 36000, commonExpenses: 5500 });
    expect(candidateQuery(total, "Montevideo", date)!.priceUyu).toEqual({ $in: [36000, 30500] });
    // $21.000 + $3.500 no escribe $17.500: no se inventa ese precio.
    expect(candidateQuery(listing(), "Montevideo", date)!.priceUyu).toBe(21000);
  });
});

describe("listingDepartment", () => {
  it("moves the search to the department of the place the video writes (@nickhunds, 2026-12-01)", () => {
    expect(listingDepartment(listing({ neighborhood: "Pando", overlayText: "", listingText: "Oportunidad en alquiler en Pando. Miguel Carrión 972." }), "Montevideo")).toBe("Canelones");
    expect(listingDepartment(listing({ neighborhood: "Parque Del Plata", overlayText: "", listingText: "Casa En Alquiler En Parque Del Plata. 1 dormitorio" }), "Montevideo")).toBe("Canelones");
    expect(listingDepartment(listing({ neighborhood: "Nuevo París", overlayText: "", listingText: "ALQUILER NUEVO PARÍS $U11 000/mes" }), "Montevideo")).toBe("Montevideo");
  });
  it("keeps the channel's department when the video names nothing or only a generic place", () => {
    expect(listingDepartment(listing(), "Montevideo")).toBe("Montevideo");
    expect(listingDepartment(listing({ neighborhood: null, overlayText: "$ 14.000", listingText: "" }), "Montevideo")).toBe("Montevideo");
  });
});

describe("amountsIn", () => {
  it("reads amounts with dots, commas or none", () => {
    expect(amountsIn("$30.500 + $5.500 GC $36.000 · 21,000 · 18000 · 1 dorm")).toEqual([30500, 5500, 36000, 21000, 18000]);
  });
});

describe("rankCandidates", () => {
  it("puts the listing that names the corner first", () => {
    const out = rankCandidates(listing(), [
      row("a", { title: "Apartamento 1 dormitorio Cordón" }),
      row("b", { title: "Alquiler Apartamento 1 Dormitorio Centro, Uruguay Y Ejido." }),
    ]);
    expect(out.map(item => item.key)).toEqual(["b", "a"]);
    expect(out[0]!.signals).toEqual(["gastos comunes", "barrio", "texto: ejido"]);
  });

  it("drops a listing whose own common expenses say it is another unit", () => {
    expect(rankCandidates(listing(), [row("a", { offers: [{ commonExpenses: 1800, image: "https://img.test/a.jpg" }] })])).toEqual([]);
  });

  it("needs a signal of its own: same price and bedrooms alone are hundreds of listings", () => {
    const bare = row("a", { neighborhood: "Cordón", offers: [{ commonExpenses: null, image: "https://img.test/a.jpg" }] });
    expect(rankCandidates(listing({ listingText: "" }), [bare])).toEqual([]);
  });

  it("skips listings with no photo to compare and caps how many get compared", () => {
    expect(rankCandidates(listing(), [row("a", { offers: [{ commonExpenses: 3500, image: null }] })])).toEqual([]);
    const many = Array.from({ length: 20 }, (_, i) => row(`k${String(i).padStart(2, "0")}`));
    expect(rankCandidates(listing(), many)).toHaveLength(6);
  });
});
