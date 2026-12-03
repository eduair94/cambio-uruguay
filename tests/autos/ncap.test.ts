import { describe, expect, it } from "vitest";
import {
  attachSafety, decodeNcapPage, indexNcapTests, listingModelKey, ncapBrandSlug, ncapModelKeys, parseNcapList,
  ncapSinceYear, safetyFor, type NcapTest,
} from "../../classes/autos/ncap";
import type { CarListing } from "../../classes/autos/types";

// Tarjetas con la forma del listado público de Latin NCAP (leído el 3/12/2026).
// Los protocolos 2010 y 2016 califican adulto y niño por separado: `stars` es entonces [adulto, niño].
const card = (slug: string, title: string, stars: number | [number, number], year: number, protocol: number, brand: string, note = "") => `
  <a class="resultado-card${protocol < 2020 ? " resultado-card--historico" : ""} test--${protocol}" href="es/resultado/${slug}">
    <h3 class="resultado-titulo${title.length > 40 ? " resultado-titulo--largo" : ""}">${title}</h3>
    <div class="resultado-imagen"><img src="es/media/resultado/1/sano" alt="${title}" loading="lazy"></div>
    ${Array.isArray(stars)
      ? `<p class="resultado-test"> TEST <strong>${year}</strong> </p>
         <div class="resultado-calificaciones-anteriores">
           <div class="resultado-calificacion calificacion-adulto"><section><span class="resultado-calificacion-label">Ocupante Adulto</span>
             <img class="resultado-calificacion-estrellas" src="assets/img/ico-${stars[0]}-estrellas.svg" alt="${stars[0]} estrellas"></section></div>
           <div class="resultado-calificacion calificacion-nino"><section><span class="resultado-calificacion-label">Ocupante Infantil</span>
             <img class="resultado-calificacion-estrellas" src="assets/img/ico-${stars[1]}-estrellas.svg" alt="${stars[1]} estrellas"></section></div>
         </div>`
      : `<div class="resultado-estrellas"><img src="assets/img/ico-${stars}-estrellas.svg" alt="${stars} estrellas"></div>
         <p class="resultado-test">TEST <strong>${year}</strong></p>`}
    <footer class="resultado-footer"><img src="data/marcas/x.svg" class="resultado-marca-logo" alt="${brand}"></footer>
    ${note ? `<span class="resultado-nota">${note}</span>` : ""}
  </a>`;

const PAGE = [
  card("chevrolet-onix-2-airbags-1", "Chevrolet Onix + 2 Airbags (desde Agosto de 2014)", [3, 2], 2014, 2010, "Chevrolet"),
  card("chevrolet-onix-2-airbags", "Chevrolet Onix + 2 Airbags", [0, 3], 2017, 2016, "Chevrolet"),
  card("chevrolet-onix-prisma-2018", "Chevrolet Onix / Prisma + 2 Airbags (desde 15/01/2018) VIN 9BGKS48U0JG313644", [3, 3], 2018, 2016, "Chevrolet"),
  card("chevrolet-new-onix-plus-6-airbags", "Chevrolet New Onix Plus + 6 Airbags", [5, 5], 2019, 2016, "Chevrolet"),
  card("chevrolet-new-onix-hatchback-6-airbags", "Chevrolet New Onix Hatchback + 6 Airbags", [5, 5], 2019, 2016, "Chevrolet"),
  card("hyundai-hb20-2-airbags-1", "Hyundai HB20 + 2 Airbags (desde agosto de 2013)", [4, 3], 2013, 2010, "Hyundai"),
  card("hyundai-hb20-2-airbags", "Hyundai HB20 + 2 Airbags", [3, 3], 2013, 2010, "Hyundai"),
  card("hyundai-hb20-hatchback-2-airbags", "Hyundai HB20 Hatchback + 2 Airbags", [1, 3], 2019, 2016, "Hyundai"),
  card("hyundai-nuevo-hb20-6-airbags", "Hyundai Nuevo HB20 + 6 Airbags", 3, 2023, 2020, "Hyundai"),
  card("fiat-argo-cronos-2-airbags", "Fiat Argo / Cronos + 2 Airbags", 0, 2021, 2020, "Fiat"),
  card("toyota-yaris-sedan-hatchback-6-airbags", "Toyota Yaris Sedan / Hatchback + 6 Airbags", 2, 2025, 2020, "Toyota"),
  card("toyota-yaris-cross-6-airbags", "Toyota Yaris Cross + 6 Airbags", 2, 2025, 2020, "Toyota"),
  card("volkswagen-polo-2-airbags", "Volkswagen Polo + 2 Airbags", [4, 4], 2012, 2010, "Volkswagen"),
  card("volkswagen-polo-4-airbags", "Volkswagen Polo + 4 Airbags", [5, 5], 2017, 2016, "Volkswagen"),
  card("volkswagen-gol-trend-no", "Volkswagen Gol Trend 1.6 - NO Airbags", [1, 2], 2010, 2010, "Volkswagen"),
  card("volkswagen-golf-vii", "Volkswagen Golf VII + 7 Airbags", [5, 5], 2017, 2016, "Volkswagen", "Desde VIN 3VW&amp;123"),
  card("toyota-corolla-xei-2-airbags", "Toyota Corolla XEI + 2 Airbags", [4, 4], 2010, 2010, "Toyota"),
  card("hyundai-accent-no-airbags", "Hyundai Accent NO Airbags", [0, 2], 2015, 2010, "Hyundai"),
  card("chery-tiggo-3-2-airbags", "Chery Tiggo 3 + 2 Airbags", [1, 2], 2015, 2010, "Chery / Chirey"),
].join("\n");

const READ_AT = "2026-12-03T05:00:00.000Z";
const TESTS = parseNcapList(PAGE, new Date("2026-12-03T00:00:00Z"));
const INDEX = indexNcapTests(TESTS);
const car = (marketSlug: string, year: number) => {
  const brandSlug = marketSlug.split("-")[0]!;
  return { marketSlug, brandSlug, year } as Pick<CarListing, "marketSlug" | "brandSlug" | "year">;
};
const stars = (marketSlug: string, year: number) => {
  const safety = safetyFor(car(marketSlug, year), INDEX, READ_AT);
  const label = (test: { stars: number | null; adult: number | null; child: number | null; year: number }) =>
    `${test.stars ?? `${test.adult}/${test.child}`}@${test.year}`;
  return safety && { current: safety.current.map(label), older: safety.older.map(label) };
};

describe("parseNcapList", () => {
  it("reads every card with stars, test year, protocol and note", () => {
    expect(TESTS).toHaveLength(19);
    expect(TESTS[0]).toEqual({
      slug: "chevrolet-onix-2-airbags-1",
      title: "Chevrolet Onix + 2 Airbags (desde Agosto de 2014)",
      brand: "Chevrolet",
      stars: null,
      adult: 3,
      child: 2,
      year: 2014,
      protocol: 2010,
      note: null,
    } satisfies NcapTest);
    expect(TESTS.find(test => test.slug === "volkswagen-golf-vii")?.note).toBe("Desde VIN 3VW&123");
  });

  it("reads the single rating of the 2020+ protocols", () => {
    expect(TESTS.find(test => test.slug === "fiat-argo-cronos-2-airbags")).toMatchObject({ stars: 0, adult: null, child: null, protocol: 2020 });
  });

  it("drops a card without stars or with an impossible year", () => {
    const broken = card("x", "Fiat Uno", 3, 2031, 2020, "Fiat").replace("TEST", "TEST") + card("y", "Fiat Uno", 3, 2015, 2010, "Fiat").replace(/alt="3 estrellas"/, "");
    expect(parseNcapList(broken, new Date("2026-12-03T00:00:00Z"))).toEqual([]);
  });

  it("decodes the latin-1 the page actually serves under a utf-8 meta", () => {
    expect(decodeNcapPage(new Uint8Array([0x50, 0x72, 0x6f, 0x74, 0x65, 0x63, 0x63, 0x69, 0xf3, 0x6e]))).toBe("Protección");
    expect(decodeNcapPage(new TextEncoder().encode("Protección"))).toBe("Protección");
  });
});

describe("model keys", () => {
  it("reduces both sides to the same key", () => {
    expect(ncapModelKeys({ title: "Chevrolet New Onix Plus + 6 Airbags", brand: "Chevrolet" })).toEqual({ keys: ["onix-plus"], newGeneration: true });
    expect(ncapModelKeys({ title: "Fiat Argo / Cronos + 2 Airbags", brand: "Fiat" }).keys).toEqual(["argo", "cronos"]);
    expect(ncapModelKeys({ title: "Toyota Yaris Sedan / Hatchback + 6 Airbags", brand: "Toyota" }).keys).toEqual(["yaris"]);
    expect(ncapModelKeys({ title: "Volkswagen Gol Trend 1.6 - NO Airbags", brand: "Volkswagen" }).keys).toEqual(["gol"]);
    expect(ncapModelKeys({ title: "Chery Tiggo 3 + 2 Airbags", brand: "Chery / Chirey" }).keys).toEqual(["tiggo-3"]);
    expect(listingModelKey({ marketSlug: "toyota-yaris-hatch", brandSlug: "toyota" })).toBe("yaris");
    expect(listingModelKey({ marketSlug: "chevrolet-onix-plus", brandSlug: "chevrolet" })).toBe("onix-plus");
    expect(ncapBrandSlug("Chery / Chirey")).toBe("chery");
    expect(ncapModelKeys({ title: "Toyota Corolla XEI + 2 Airbags", brand: "Toyota" }).keys).toEqual(["corolla"]);
    expect(ncapModelKeys({ title: "Hyundai Accent NO Airbags", brand: "Hyundai" }).keys).toEqual(["accent"]);
    expect(ncapModelKeys({ title: "Kia EV4 + 6 Airbags", brand: "Kia" }).keys).toEqual(["ev4"]);
    expect(listingModelKey({ marketSlug: "mazda-mazda-2", brandSlug: "mazda" })).toBe("2");
  });

  it("never lets a Yaris Cross or a Corolla Cross pass for the plain model", () => {
    expect(stars("toyota-yaris-cross", 2025)).toEqual({ current: ["2@2025"], older: [] });
    expect(stars("toyota-yaris", 2025)).toEqual({ current: ["2@2025"], older: [] });
    expect(ncapModelKeys({ title: "Toyota Yaris Cross + 6 Airbags", brand: "Toyota" }).keys).toEqual(["yaris-cross"]);
  });
});

describe("safetyFor", () => {
  it("applies the one test of the generation (comp case 1)", () => {
    expect(stars("chevrolet-onix-plus", 2021)).toEqual({ current: ["5/5@2019"], older: [] });
  });

  it("shows the latest test first and the stricter re-test's predecessor below (comp case 2)", () => {
    expect(stars("chevrolet-onix", 2015)).toEqual({ current: ["0/3@2017"], older: ["3/2@2014"] });
    expect(stars("chevrolet-onix", 2021)).toEqual({ current: ["5/5@2019"], older: [] });
  });

  it("applies a test «desde» a date only to cars of that year onward", () => {
    // The 2018 Onix/Prisma test is the same generation, but it only covers units built from 2018.
    expect(stars("chevrolet-onix", 2018)).toEqual({ current: ["3/3@2018"], older: ["0/3@2017", "3/2@2014"] });
    expect(stars("chevrolet-onix", 2013)).toEqual({ current: ["0/3@2017"], older: [] });
    expect(ncapSinceYear({ title: "Kia Sportage + 6 Airbags", note: "Desde VIN KNAPU81DBT7419666 y fecha 17 de marzo de 2025" })).toBe(2025);
    expect(ncapSinceYear({ title: "Volkswagen Polo + 4 Airbags", note: "Desde VIN 3VWSP6BU8SM000591" })).toBeNull();
  });

  it("lists both versions when one year has two tests (comp case 3)", () => {
    expect(stars("hyundai-hb20", 2014)).toEqual({ current: ["4/3@2013", "3/3@2013"], older: [] });
  });

  it("abstains in the year a new generation was tested: both were on sale", () => {
    expect(stars("chevrolet-onix", 2019)).toBeNull();
    expect(stars("hyundai-hb20", 2023)).toBeNull();
    expect(stars("hyundai-hb20", 2024)).toEqual({ current: ["3@2023"], older: [] });
  });

  it("starts a generation after four years even when the title does not say «Nuevo»", () => {
    expect(stars("volkswagen-polo", 2014)).toEqual({ current: ["4/4@2012"], older: [] });
    expect(stars("volkswagen-polo", 2019)).toEqual({ current: ["5/5@2017"], older: [] });
  });

  it("says nothing before the first test or long after the last one (comp case 5)", () => {
    expect(stars("chevrolet-onix", 2012)).toBeNull();
    expect(stars("volkswagen-golf", 2023)).toBeNull();
    expect(stars("volkswagen-golf", 2022)).toEqual({ current: ["5/5@2017"], older: [] });
    expect(stars("renault-kwid", 2020)).toBeNull();
  });

  it("publishes only stars, year, protocol, title, link and note", () => {
    const safety = safetyFor(car("fiat-cronos", 2022), INDEX, READ_AT)!;
    expect(safety).toEqual({
      current: [{
        stars: 0,
        adult: null,
        child: null,
        year: 2021,
        protocol: 2020,
        title: "Fiat Argo / Cronos + 2 Airbags",
        url: "https://www.latinncap.com/es/resultado/fiat-argo-cronos-2-airbags",
        note: null,
      }],
      older: [],
      readAt: READ_AT,
    });
  });
});

describe("attachSafety", () => {
  it("leaves the listings untouched without a snapshot", () => {
    const listings = [car("chevrolet-onix", 2015)] as CarListing[];
    expect(attachSafety(listings, null)).toBe(listings);
  });
  it("sets null on a car with no test, so a stale value never survives", () => {
    const [row] = attachSafety([car("renault-kwid", 2020)] as CarListing[], { tests: TESTS, readAt: READ_AT });
    expect(row!.safety).toBeNull();
  });
});
