import { describe, expect, it } from "vitest";
import { withNewCarModels } from "../../classes/autos/modelTargets";

const model = (slug: string, listings: number, name = slug) => ({ slug, brand: "BYD", model: name, listings });

describe("withNewCarModels", () => {
  it("suma los avisos de los dos catálogos y conserva el nombre del usado", () => {
    expect(withNewCarModels([model("byd-yuan", 8, "Yuan")], [model("byd-yuan", 5, "Yuan Pro")]))
      .toEqual([{ slug: "byd-yuan", brand: "BYD", model: "Yuan", listings: 13, newListings: 5 }]);
  });
  it("agrega el modelo que sólo se vende 0 km y descarta el que no tiene nombre", () => {
    expect(withNewCarModels([model("byd-yuan", 8)], [model("byd-shark", 6), model("byd-x", 3, "")]).map(target => [target.slug, target.newListings]))
      .toEqual([["byd-yuan", 0], ["byd-shark", 6]]);
  });
});
