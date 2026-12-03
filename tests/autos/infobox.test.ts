import { describe, expect, it } from "vitest";
import { CAR_DIMENSION_REFERENCE } from "../../classes/autos/catalog/dimensionReference";
import { readGenerations, readInfoboxes, readMeasures, readYears, referenceFrom, STILL_MADE } from "../../classes/autos/catalog/infobox";
import { referenceDimensions } from "../../classes/autos/catalog/reference";

const HB20 = `
{{Infobox automobile
| name = Hyundai HB20
| production = 2012–present
| body_style = 5-door [[hatchback]]<br/>4-door [[sedan (automobile)|sedan]]
}}
Text {{Infobox automobile
| name = First generation
| production = 2012–2019<ref>{{cite web|title=x|length=1}}</ref>
| wheelbase = {{convert|2500|mm|in|1|abbr=on}}
| length = {{convert|3920|mm|in|1|abbr=on}} (hatchback)<br/>{{convert|4230|mm|in|1|abbr=on}} (sedan)
| width = {{convert|1680|-|1710|mm|in|1|abbr=on}}
| height = {{convert|1470|-|1550|mm|in|1|abbr=on}}
}}
{{Infobox automobile
| name = Second generation
| production = {{ubl|2019–present (Brazil)|2020–present (Uruguay)}}
| length = {{ubl|{{cvt|3940|mm|in}} (hatchback)|{{cvt|4260|mm|in}} (sedan)}}
| height = {{cvt|1470|mm|in}}
}}`;

describe("readInfoboxes", () => {
  it("reads every car infobox, with nested templates and without the notes", () => {
    const boxes = readInfoboxes(HB20);
    expect(boxes.map(box => box.name)).toEqual(["Hyundai HB20", "First generation", "Second generation"]);
    expect(boxes[1]!.production).toBe("2012–2019");
  });
});

describe("readYears", () => {
  it.each([
    ["2012–2019", [2012, 2019]],
    ["April 1999 – June 2004", [1999, 2004]],
    ["2012–present", [2012, STILL_MADE]],
    ["{{ubl|2005–2010 (Japan)|2007–2013 (India)}}", [2005, 2013]],
    ["1998–04", [1998, 2004]],
    ["1992-11-30 – 2002-08-27", [1992, 2002]],
  ])("%s", (text, years) => expect(readYears(text)).toEqual(years));
  it("has nothing to say without a year", () => expect(readYears("unknown")).toBeNull());
});

describe("readMeasures", () => {
  it("reads ranges, inches and plain millimetres", () => {
    expect(readMeasures("{{convert|3840-3855|mm|in}}", 2400, 6800)).toEqual([{ min: 3840, max: 3855, bodies: [] }]);
    expect(readMeasures("{{convert|180|in|mm}}", 2400, 6800)).toEqual([{ min: 4572, max: 4572, bodies: [] }]);
    expect(readMeasures("4,200 mm", 2400, 6800)).toEqual([{ min: 4200, max: 4200, bodies: [] }]);
  });
  it("leaves the sporty version out while there is another", () => {
    expect(readMeasures("{{cvt|3850|mm}}<br>{{cvt|3890|mm}} (Sport)", 2400, 6800)).toHaveLength(1);
  });
});

describe("referenceFrom", () => {
  const generations = readGenerations("Hyundai HB20", HB20);
  it("picks the generation by year and the length by body", () => {
    expect(referenceFrom(generations, 2016, "hatchback")).toMatchObject({ lengthMm: 3920, wheelbaseMm: 2500, article: "Hyundai HB20" });
    expect(referenceFrom(generations, 2016, "sedan")?.lengthMm).toBe(4230);
    expect(referenceFrom(generations, 2023, "sedan")?.lengthMm).toBe(4260);
  });
  it("abstains when the body is unknown and the bodies differ", () => {
    expect(referenceFrom(generations, 2016, null)).toBeNull();
  });
  it("abstains far from every generation", () => {
    expect(referenceFrom(generations, 2005, "hatchback")).toBeNull();
  });
});

describe("the published table", () => {
  it("only holds plausible cars, with years in order", () => {
    const rows = Object.values(CAR_DIMENSION_REFERENCE).flat();
    expect(rows.length).toBeGreaterThan(500);
    for (const [, from, to, length, width, height, wheelbase, article] of rows) {
      expect(from).toBeLessThanOrEqual(to);
      expect(length).toBeGreaterThan(2400);
      expect(length).toBeLessThan(6800);
      expect(height).toBeGreaterThan(1000);
      if (width !== null) expect(width).toBeLessThan(length);
      if (wheelbase !== null) expect(wheelbase).toBeLessThan(length);
      expect(article).not.toBe("");
    }
  });
  it("knows the cars whose Mercado Libre sheet is another car's", () => {
    expect(referenceDimensions("suzuki-celerio", 2016, "hatchback")?.lengthMm).toBe(3600);
    expect(referenceDimensions("chevrolet-onix-plus", 2022, "sedan")?.lengthMm).toBe(4474);
    expect(referenceDimensions("fiat-toro", 2020, "pickup")?.lengthMm).toBe(4915);
    expect(referenceDimensions("renault-oroch", 2018, "pickup")?.lengthMm).toBe(4700);
    // Las fichas de Mercado Libre dicen 4,76 m (es el XL-7), 4,04 (es el hatchback) y 4,94.
    expect(referenceDimensions("suzuki-grand-vitara", 2009, "suv")?.lengthMm).toBe(4500);
    expect(referenceDimensions("chevrolet-sonic", 2013, "sedan")?.lengthMm).toBe(4397);
    expect(referenceDimensions("chevrolet-sonic", 2013, "hatchback")?.lengthMm).toBe(4039);
    expect(referenceDimensions("chevrolet-sonic", 2026, "sedan")).toBeNull();
    expect(referenceDimensions("chevrolet-silverado", 2022, "pickup")?.lengthMm).toBe(5885);
    expect(referenceDimensions("suzuki-grand-vitara", 2009, "suv", 5)?.lengthMm).toBe(4500);
    expect(referenceDimensions("suzuki-grand-vitara", 2009, "suv", 3)?.lengthMm).toBe(3978);
    expect(referenceDimensions("chery-tiggo-2", 2020, "suv", 5)?.lengthMm).toBe(4200);
    // La S-10 del artículo es la de EE.UU.
    expect(referenceDimensions("chevrolet-s10", 2009, "pickup")).toBeNull();
    expect(referenceDimensions("no-existe", 2020, "suv")).toBeNull();
  });
});
