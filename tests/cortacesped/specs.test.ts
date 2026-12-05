import { describe, expect, it } from "vitest";
import { cortacespedBrand, motorOf, parseCortacespedFicha } from "../../classes/cortacesped/specs";
import { cortacespedBelowFloor, enrichCortacespedRow, summaryOf } from "../../classes/cortacesped/build";
import type { EquiparListingRow } from "../../classes/equipar/listings";
import type { CortacespedListingRow } from "../../classes/cortacesped/types";

describe("cortacésped ficha: what the advert says", () => {
  it.each([
    ["Cortadora de césped a nafta 46 cm 173cc Briggs", "nafta"],
    ["Cortadora a nafta con arranque eléctrico a batería", "nafta"],
    ["Cortadora de césped inalámbrica 40V 2Ah", "bateria"],
    ["Cortadora Pasto Eléctrica 1.600 W Bauker", "electrica"],
    ["Cortadora eléctrica con cable 32 cm", "electrica"],
    ["Cortadora Pasto Honda Hrn536vka Autopropulsada Tracción", "nafta"],
    ["Cortacésped manual helicoidal 30 cm", "manual"],
    ["Cortacesped Hlc140 Husqvarna", null],
  ])("%s → motor %s", (title, motor) => {
    expect(motorOf(title)).toBe(motor);
  });

  it("reads each number next to its own unit", () => {
    const ficha = parseCortacespedFicha("Tractor Cortacesped Equus Motor Loncin 12.5 Hp 38'' con recolector");
    expect(ficha.hp).toBe(12.5);
    expect(ficha.cutCm).toBe(97);
    expect(ficha.collector).toBe(true);
    expect(ficha.engineBrand).toBe("Loncin");
  });

  it("a thousands separator is not a decimal point", () => {
    expect(parseCortacespedFicha("Cortadora eléctrica 1.600 W 38 cm").watts).toBe(1600);
  });

  it("the title decides the motor; the description only fills a gap", () => {
    expect(parseCortacespedFicha("Cortadora de césped 46 cm", "Motor a nafta de 4 tiempos").motor).toBe("nafta");
    expect(parseCortacespedFicha("Cortadora eléctrica 1400 W", "Ideal para reemplazar tu vieja a nafta").motor).toBe("electrica");
  });

  it("a brand read from the title wins over the store's own label", () => {
    expect(cortacespedBrand("Sodimac", "Tractor 18 hp Forest & Garden T18/100")).toBe("Forest & Garden");
    expect(cortacespedBrand("Husqvarna", "Cortadora de césped 46 cm")).toBe("Husqvarna");
  });
});

const baseRow = (over: Partial<EquiparListingRow>): EquiparListingRow =>
  ({
    listingId: "mercadolibre:MLU1",
    category: "cortadora-cesped",
    categoryLabel: "Cortadora de césped",
    variant: "nafta",
    variantLabel: "A nafta",
    tier: "A",
    room: "jardin",
    rank: 3,
    variantRank: 3,
    regime: "commodity",
    condition: "new",
    source: "mercadolibre",
    sellerKey: "ml",
    sellerName: "Vendedor",
    channel: "marketplace",
    officialStore: false,
    brand: "",
    brandKey: "",
    title: "Cortadora de césped a nafta 46 cm",
    url: "https://example.invalid/a",
    image: null,
    price: 22_000,
    currency: "UYU",
    priceUyu: 22_000,
    listPrice: null,
    location: null,
    freeShipping: null,
    suspect: false,
    observedAt: "2026-12-04T00:00:00Z",
    lastSeen: "2026-12-04",
    ...over,
  }) as EquiparListingRow;

describe("cortacésped rows", () => {
  it("a part that slipped the vocabulary falls under the price floor and is dropped", () => {
    expect(enrichCortacespedRow(baseRow({ title: "Corta Cesped Briggs Stratton", priceUyu: 500, price: 500 }), 42)).toBeNull();
    expect(cortacespedBelowFloor({ kind: "tractor", motor: "nafta", priceUsd: 359 })).toBe(true);
    expect(cortacespedBelowFloor({ kind: "tractor", motor: "nafta", priceUsd: 1649 })).toBe(false);
  });

  it("a robot always runs on a battery and a tractor with no motor word on petrol", () => {
    const robot = enrichCortacespedRow(
      baseRow({ category: "robot-cortacesped", title: "Robot Cortacésped Freelexo 500 Einhell", priceUyu: 40_000 }),
      42
    )!;
    expect(robot.kind).toBe("robot");
    expect(robot.motor).toBe("bateria");
    expect(robot.brand).toBe("Einhell");
    const tractor = enrichCortacespedRow(
      baseRow({ category: "tractor-cortacesped", title: "Tractor Corta Césped Impecable", priceUyu: 90_000 }),
      42
    )!;
    expect(tractor.motor).toBe("nafta");
    expect(tractor.priceUsd).toBe(2143);
  });

  it("keeps a discount only between 3 % and 80 %", () => {
    const row = enrichCortacespedRow(baseRow({ price: 20_000, priceUyu: 20_000, listPrice: 25_000 }), 42)!;
    expect(row.discountPct).toBe(20);
    const fake = enrichCortacespedRow(baseRow({ price: 20_000, priceUyu: 20_000, listPrice: 200_000 }), 42)!;
    expect(fake.discountPct).toBeNull();
  });

  it("the summary never pools new and used, and needs its sample floor", () => {
    const rows = Array.from({ length: 9 }, (_, index) =>
      enrichCortacespedRow(baseRow({ listingId: `ml:${index}`, price: 20_000 + index * 1_000, priceUyu: 20_000 + index * 1_000 }), 42)
    ).filter((row): row is CortacespedListingRow => Boolean(row));
    const used = Array.from({ length: 3 }, (_, index) =>
      enrichCortacespedRow(baseRow({ listingId: `fb:${index}`, condition: "used", price: 9_000, priceUyu: 9_000 }), 42)
    ).filter((row): row is CortacespedListingRow => Boolean(row));
    const [nafta] = summaryOf([...rows, ...used]);
    expect(nafta!.newN).toBe(9);
    expect(nafta!.newMedianUyu).toBe(24_000);
    // Three used rows are below the used floor of five: no used band rather than an invented one.
    expect(nafta!.usedN).toBe(0);
    expect(nafta!.usedMedianUyu).toBeNull();
  });
});
