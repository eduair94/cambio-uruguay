import { describe, expect, it } from "vitest";
import { buildCareRecords } from "../../classes/autos/care/build";
import {
  OFFICIAL_SOURCES, confirmsOfficialPrice, officialByModel, officialModels, officialResultUrl, parseOfficialVersions,
} from "../../classes/autos/care/official";

const model = (marketSlug: string, brand: string, name: string) => ({ marketSlug, brand, model: name });
const MODELS = [
  model("peugeot-208", "Peugeot", "208"), model("peugeot-2008", "Peugeot", "2008"), model("peugeot-3008", "Peugeot", "3008"),
  model("peugeot-partner", "Peugeot", "Partner"), model("peugeot-partner-k9", "Peugeot", "Partner K9"),
  model("peugeot-partner-patagonica", "Peugeot", "Partner Patagónica"), model("peugeot-expert", "Peugeot", "Expert"),
  model("opel-corsa", "Opel", "Corsa"), model("byd-yuan-pro", "BYD", "Yuan Pro"), model("byd-song-plus", "BYD", "Song Plus"),
  model("byd-auto-f3", "BYD auto", "F3"), model("citroen-c3", "Citroën", "C3"),
];
const PEUGEOT = OFFICIAL_SOURCES.find(source => source.brand === "Peugeot")!;
const BYD = OFFICIAL_SOURCES.find(source => source.brand === "BYD")!;

// Peugeot y Opel: el JSON con &quot; entre comillas dobles (copia del 2026-12-03, recortada).
const quoted = (value: string, steps: Array<[number | null, number | null]>, name: string): string =>
  `<option value="${value}" data-km="${JSON.stringify(steps.map(([km, precio]) => ({ km: km === null ? 0 : String(km), precio: precio === null ? null : String(precio), descripcion: { text_1: "text_1" } }))).replace(/"/g, "&quot;")}">${name}</option>`;
const PEUGEOT_HTML = `<select class="vehiculos"><option disabled selected>Seleccionar Modelo</option>
${quoted("130", [[10_000, 243], [20_000, 365], [30_000, 331]], "208 1.2 82 HP")}
${quoted("131", [[10_000, 257], [20_000, 413], [30_000, 326]], "208 GT MHEV 1.0 Turbo 120 HP")}
${quoted("140", [[20_000, 161], [40_000, 423], [60_000, 299]], "208 NEW Eléctrico 100KW (136 HP)")}
${quoted("150", [[10_000, 281], [20_000, 404], [30_000, 349]], "2008 1.6 120 HP")}
${quoted("151", [[10_000, 243], [20_000, 391]], "NEW 2008 GT HYBRID 1.2 Turbo 145 HP")}
${quoted("160", [[20_000, 189], [null, null], [40_000, 458]], "3008 SUV EV Eléctrico 240KW (325 HP)")}
${quoted("170", [[5_000, 447], [10_000, 447], [20_000, 644]], "Landtrek 4X2 1.9 Diesel 150 HP")}
${quoted("180", [[10_000, 323], [20_000, 458]], "Partner K9 1.6 HDI")}
${quoted("181", [[10_000, 246], [20_000, 359]], "Partner M69 1.6 VTI 115 HP")}
${quoted("190", [[10_000, 99_999], [20_000, 20]], "Expert 1.6 HDI")}
</select>`;
// BYD: comillas simples, nombre en otra línea y `data-hibrido`.
const BYD_HTML = `<option disabled selected>Seleccionar Modelo</option>
  <option
    style="display:none"
    value="102"
    data-km='[{"km":"20000","precio":"150"},{"km":"40000","precio":"220"},{"km":"60000","precio":"150"}]'
    data-hibrido="false"
  >
    BYD YUAN PRO
  </option>
  <option value="110" data-km='[{"km":"12000","precio":"325"},{"km":"24000","precio":"390"},{"km":"0","precio":null}]' data-hibrido="true">
    Song Plus
  </option>`;

describe("lista oficial de service", () => {
  it("lee cada versión, sus pasos y si es eléctrica", () => {
    const versions = parseOfficialVersions(PEUGEOT_HTML);
    expect(versions.map(version => version.name)).toEqual([
      "208 1.2 82 HP", "208 GT MHEV 1.0 Turbo 120 HP", "208 NEW Eléctrico 100KW (136 HP)", "2008 1.6 120 HP",
      "NEW 2008 GT HYBRID 1.2 Turbo 145 HP", "3008 SUV EV Eléctrico 240KW (325 HP)", "Landtrek 4X2 1.9 Diesel 150 HP",
      "Partner K9 1.6 HDI", "Partner M69 1.6 VTI 115 HP",
    ]);
    expect(versions[0]).toEqual({ id: "130", name: "208 1.2 82 HP", electric: false, steps: [{ km: 10_000, usd: 243 }, { km: 20_000, usd: 365 }, { km: 30_000, usd: 331 }] });
    expect(versions.filter(version => version.electric).map(version => version.id)).toEqual(["140", "160"]);
    // «0:null» y la primera revisión de 5.000 km no son pasos del ciclo; precios fuera de rango tiran la versión.
    expect(versions.find(version => version.id === "160")!.steps.map(step => step.km)).toEqual([20_000, 40_000]);
    expect(versions.find(version => version.id === "170")!.steps.map(step => step.km)).toEqual([10_000, 20_000]);
    const byd = parseOfficialVersions(BYD_HTML);
    expect(byd.map(version => [version.name, version.electric, version.steps.length])).toEqual([["BYD YUAN PRO", true, 3], ["Song Plus", false, 2]]);
    expect(parseOfficialVersions("<option value=\"1\" data-km=\"no es json\">X</option>")).toEqual([]);
  });

  it("el 208 nunca es el 2008, y la Partner K9 vale también para la Partner", () => {
    expect(officialModels("208 NEW 1.2 82 HP", "Peugeot", MODELS)).toEqual(["peugeot-208"]);
    expect(officialModels("2008 1.6 120 HP", "Peugeot", MODELS)).toEqual(["peugeot-2008"]);
    expect(officialModels("NEW 2008 GT HYBRID", "Peugeot", MODELS)).toEqual(["peugeot-2008"]);
    expect(officialModels("Peugeot 3008 SUV 1.6 Turbo", "Peugeot", MODELS)).toEqual(["peugeot-3008"]);
    expect(officialModels("Partner K9 1.6 HDI", "Peugeot", MODELS).sort()).toEqual(["peugeot-partner", "peugeot-partner-k9"]);
    expect(officialModels("Partner M69 1.6 HDI", "Peugeot", MODELS)).toEqual(["peugeot-partner"]);
    expect(officialModels("CORSA 1.2 turbo", "Opel", MODELS)).toEqual(["opel-corsa"]);
    expect(officialModels("BYD YUAN PRO", "BYD", MODELS)).toEqual(["byd-yuan-pro"]);
    // Otra marca, o un modelo que no está en el directorio: nada.
    expect(officialModels("F3 1.5", "BYD", MODELS)).toEqual([]);
    expect(officialModels("Landtrek 4X2 1.9", "Peugeot", MODELS)).toEqual([]);
  });

  it("junta las versiones de un modelo por kilometraje y deja las eléctricas aparte", () => {
    const result = officialByModel(PEUGEOT, parseOfficialVersions(PEUGEOT_HTML), MODELS, "2026-12-03T12:00:00Z");
    expect(result.get("peugeot-208")).toEqual({
      brand: "Peugeot", url: "https://mantenimientopeugeot.com.uy/", readAt: "2026-12-03T12:00:00Z", currency: "USD", ivaIncluded: true,
      steps: [
        { km: 10_000, minUsd: 243, maxUsd: 257, versions: 2 },
        { km: 20_000, minUsd: 365, maxUsd: 413, versions: 2 },
        { km: 30_000, minUsd: 326, maxUsd: 331, versions: 2 },
      ],
      electricSteps: [{ km: 20_000, minUsd: 161, maxUsd: 161, versions: 1 }, { km: 40_000, minUsd: 423, maxUsd: 423, versions: 1 }, { km: 60_000, minUsd: 299, maxUsd: 299, versions: 1 }],
      fromYear: null,
    });
    // Un modelo que sólo tiene la eléctrica en la lista no tiene pasos de combustión.
    expect(result.get("peugeot-3008")).toMatchObject({ steps: [], electricSteps: [{ km: 20_000 }, { km: 40_000 }] });
    expect(result.get("peugeot-2008")!.electricSteps).toBeNull();
    expect(result.get("peugeot-partner")!.steps[0]).toEqual({ km: 10_000, minUsd: 246, maxUsd: 323, versions: 2 });
    expect(result.has("peugeot-expert")).toBe(false);
    // La lista trae los SUV de 2017 en adelante, no los monovolúmenes de 2009 a 2016.
    expect(result.get("peugeot-3008")!.fromYear).toBe(2017);
    const byd = officialByModel(BYD, parseOfficialVersions(BYD_HTML), MODELS, "2026-12-03T12:00:00Z");
    expect(byd.get("byd-yuan-pro")).toMatchObject({ url: "http://mantenimiento.byd.com.uy/", steps: [], electricSteps: [{ km: 20_000, minUsd: 150 }, { km: 40_000 }, { km: 60_000 }] });
    expect(byd.get("byd-song-plus")).toMatchObject({ steps: [{ km: 12_000, minUsd: 325 }, { km: 24_000, minUsd: 390 }], electricSteps: null });
  });

  it("la generación vieja que la lista no tiene queda marcada", () => {
    const opel = OFFICIAL_SOURCES.find(source => source.brand === "Opel")!;
    const result = officialByModel(opel, parseOfficialVersions(quoted("1", [[10_000, 232], [20_000, 396]], "CORSA 1.2 turbo")), MODELS, "2026-12-03");
    expect(result.get("opel-corsa")!.fromYear).toBe(2019);
  });

  it("confirma moneda, IVA y precio en la página del resultado", () => {
    // La página real del 2026-12-03, recortada.
    const page = `<h1  style="margin-bottom: 0px;">COSTO MANTENIMIENTO USD
                                              354
          </h1><p>(Mano de obra, repuestos e IVA incluído)</p>
<p>Precios sugeridos por PEUGEOT Uruguay. Los precios son expresados en d&oacute;lares americanos e incluyen IVA, Mano de Obra y Repuestos.</p>`;
    expect(confirmsOfficialPrice(page, 354)).toBe(true);
    expect(confirmsOfficialPrice(page, 355)).toBe(false);
    expect(confirmsOfficialPrice(page.replace("dólares americanos", "pesos uruguayos").replace("d&oacute;lares americanos", "pesos uruguayos"), 354)).toBe(false);
    const [first] = parseOfficialVersions(PEUGEOT_HTML);
    expect(officialResultUrl(PEUGEOT, first!)).toBe("https://mantenimientopeugeot.com.uy/mantenimiento/1?vehiculo=130&kilometraje=10000");
  });

  it("la lista oficial sola alcanza para publicar el modelo", () => {
    const official = officialByModel(PEUGEOT, parseOfficialVersions(PEUGEOT_HTML), MODELS, "2026-12-03");
    const records = buildCareRecords(MODELS, [], { pack: new Map(), belt: new Map(), electric: new Map(), official }, "2026-12-03");
    expect(records.map(record => record.marketSlug).sort()).toEqual(["peugeot-2008", "peugeot-208", "peugeot-3008", "peugeot-partner", "peugeot-partner-k9"]);
    expect(records[0]!.official?.brand).toBe("Peugeot");
  });
});
