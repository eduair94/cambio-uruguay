import { describe, expect, it } from "vitest";
import * as app from "../../app/utils/carSize";
import { attachSize, CAR_SIZE_BOUNDS, CAR_SIZES, carSizeOf } from "../../classes/autos/size";

describe("carSizeOf", () => {
  it.each([
    ["hatchback", 3430, "mini"], // Alto 800
    ["hatchback", 3680, "mini"], // Kwid
    ["hatchback", 3695, "chico"], // Swift
    ["hatchback", 3940, "chico"], // HB20
    ["hatchback", 4255, "mediano"], // Golf
    ["sedan", 4230, "chico"], // HB20S
    ["sedan", 4620, "mediano"], // Corolla
    ["sedan", 4869, "grande"], // Fusion
    ["suv", 4295, "chico"], // Kicks
    ["suv", 4404, "mediano"], // Compass
    ["suv", 4701, "grande"], // Tiguan Allspace
    ["pickup", 4480, "chico"], // Strada
    ["pickup", 4915, "mediano"], // Toro
    ["pickup", 5260, "grande"], // Hilux
    ["pickup", 5908, "muy_grande"], // F-150
    ["furgon", 4184, "chico"], // Fiorino
  ] as const)("%s de %i mm es %s", (body, length, size) => {
    expect(carSizeOf(length, body)).toBe(size);
  });

  it("without a body it only answers when every kind of car would agree", () => {
    expect(carSizeOf(3900, null)).toBe("chico");
    // 4,25 m: mediano como hatchback, chico como SUV.
    expect(carSizeOf(4250, null)).toBeNull();
  });
});

type Sized = Parameters<typeof attachSize>[0][number];
describe("attachSize", () => {
  const row = (dimensions: object | null, body: object | null) => attachSize([{ dimensions, body } as unknown as Sized])[0]!.size;
  it("has no size without measures", () => {
    expect(row(null, { type: "suv", basis: "advert" })).toBeNull();
  });
  it("is the advert's only when both the measures and the body are", () => {
    expect(row({ lengthMm: 4295, basis: "advert" }, { type: "suv", basis: "advert" })).toEqual({ type: "chico", basis: "advert" });
    expect(row({ lengthMm: 4295, basis: "reference" }, { type: "suv", basis: "advert" })?.basis).toBe("model");
    expect(row({ lengthMm: 4295, basis: "advert" }, { type: "suv", basis: "model" })?.basis).toBe("model");
  });
});

describe("the app mirror", () => {
  it("names the same sizes with the same bounds", () => {
    expect(app.CAR_SIZES).toEqual(CAR_SIZES);
    expect(app.CAR_SIZE_BOUNDS).toEqual(CAR_SIZE_BOUNDS);
  });
});
