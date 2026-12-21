import { describe, expect, it } from "vitest";
import { partYearRange, rangeCovers } from "../../classes/autos/repuestosYears";

const MAX = 2027;

describe("partYearRange", () => {
  it.each([
    ["Paragolpe Del. Chevrolet Onix Prisma G1 Ltz 2013...2016", { from: 2013, to: 2016 }],
    ["Paragolpe Del Chevrolet Onix 17-17", { from: 2017, to: 2017 }],
    ["Paragolpe Delantero Chevrolet Onix/prisma 2017-2020", { from: 2017, to: 2020 }],
    ["Bomba De Agua Volkswagen Gol 1.6 G5 G6 G7 G8 2009/2023", { from: 2009, to: 2023 }],
    ["Bomba Agua + Cuerpo Volkswagen Gol 1.6 1.8 1.9d Hasta 2008", { from: null, to: 2008 }],
    ["Paragolpe Delantero Chevrolet Onix G3 2020...", { from: 2020, to: null }],
    ["Paragolpe Del Gm Chevrolet Onix 2022", { from: 2022, to: 2022 }],
    ["Paragolpe Delantero Chevrolet Onix Lt 2017 /...", { from: 2017, to: null }],
    ["Faro Renault Clio desde 2013 en adelante", { from: 2013, to: null }],
    ["Optica Fiat Palio 96/00", { from: 1996, to: 2000 }],
    ["Amortiguador Delantero Izq Peugeot 208 1.2 12-20 Cofap", { from: 2012, to: 2020 }],
    ["Paragolpe Delantero Chevrolet Prisma/onix/ Joy 2017 - 2019", { from: 2017, to: 2019 }],
    ["Paragolpe Del  (s/cam) (b) Chevrolet Onix 13-13", { from: 2013, to: 2013 }],
    ["Radiador Toyota Hilux 2016+", { from: 2016, to: null }],
    ["Correa Alternador Renault Clio/kangoo/express 1.6 8v 1997-99", { from: 1997, to: 1999 }],
    ["Guardabarro Delantero Derecho Volkswagen Gol 2009 -13 G5 Volkswagen Gol", { from: 2009, to: 2013 }],
    ["Paragolpe Trasero Volkswagen Gol G6 - G7 2013-18 C/agujero", { from: 2013, to: 2018 }],
    ["Paragolpe Trasero Volkswagen Gol G5 Hatch 2009/12 Negro Liso", { from: 2009, to: 2012 }],
    ["Guardabarro Delantero Izquierdo Volkswagen Gol 2019- G8", { from: 2019, to: null }],
    ["Capot Original Chevrolet Onix 13 16", { from: 2013, to: 2016 }],
    ["Guardabarro Delantero Volkswagen Gol G5   09 Al 13 Derecho", { from: 2009, to: 2013 }],
    ["Espejo Fiat Palio Siena Strada 96-00 2p Izq. S-control 1267.", { from: 1996, to: 2000 }],
  ])("%s", (title, expected) => {
    expect(partYearRange(title, MAX)).toEqual(expected);
  });

  it.each([
    "Kit Distribucion Volkswagen Gol G5 / G6 / G7 / Fox / Suran",
    "Amortiguador Peugeot 208 Delantero",
    "Bomba Agua Volkswagen Gol 1.6 1.8 1.9d",
    "Espejo Peugeot 3008 Derecho",
    "Paragolpe Trasero Fiat Uno",
  ])("sin años: %s", title => {
    expect(partYearRange(title, MAX)).toBeNull();
  });

  it("el número del modelo no es un año", () => {
    expect(partYearRange("Amortiguador Delantero Peugeot 2008 Original", MAX, ["2008"])).toBeNull();
    expect(partYearRange("Optica Peugeot 2008 2016-2019", MAX, ["2008"])).toEqual({ from: 2016, to: 2019 });
  });

  it.each([
    ["Optica Volkswagen Gol Trend 2009 2010 2011 2012", { from: 2009, to: 2012 }],
    ["Paragolpe Delantero Chevrolet Onix 2017/2018/2019", { from: 2017, to: 2019 }],
    ["Kit Embrague Volkswagen Gol G5 2009-2012 G6 2013-2016", { from: 2009, to: 2016 }],
    ["Faro Chevrolet Onix 2013-2016 2017-2019", { from: 2013, to: 2019 }],
  ])("una lista de años vale entera: %s", (title, expected) => {
    expect(partYearRange(title, MAX)).toEqual(expected);
  });

  it("el número de otro modelo de la marca no es un año, salvo unido a otro por un guion", () => {
    expect(partYearRange("Paragolpe Peugeot 208 2008 2013-2019", MAX, ["208"], ["2008", "3008"])).toEqual({ from: 2013, to: 2019 });
    expect(partYearRange("Optica Peugeot 208 2008", MAX, ["208"], ["2008"])).toBeNull();
    expect(partYearRange("Optica Peugeot 3008 2008-2016", MAX, ["3008"], ["2008"])).toEqual({ from: 2008, to: 2016 });
  });

  it("un año futuro no es un año", () => {
    expect(partYearRange("Filtro Aceite Mahle 3050", MAX)).toBeNull();
  });
});

describe("rangeCovers", () => {
  it("dice si un rango sirve para un año", () => {
    expect(rangeCovers({ from: 2013, to: 2016 }, 2018)).toBe(false);
    expect(rangeCovers({ from: 2013, to: 2016 }, 2015)).toBe(true);
    expect(rangeCovers({ from: null, to: 2008 }, 2005)).toBe(true);
    expect(rangeCovers({ from: 2020, to: null }, 2019)).toBe(false);
    expect(rangeCovers(null, 2018)).toBeNull();
  });
});
