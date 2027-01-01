import { describe, expect, it } from "vitest";
import { buildCareRecords, recallTitle } from "../../classes/autos/care/build";
import { electricByModel, parseElectricRows } from "../../classes/autos/care/electric";
import { isCarRecall, parseRecallList, parseRecallNotice, recallModels, recallYears } from "../../classes/autos/care/recalls";
import { productModel, productPrice, servicesByModel, type ShopProduct } from "../../classes/autos/care/services";

const NOW = new Date("2026-12-03T12:00:00Z");
const model = (marketSlug: string, brand: string, name: string) => ({ marketSlug, brand, model: name });
const MODELS = [
  model("nissan-versa", "Nissan", "Versa"), model("nissan-kicks", "Nissan", "Kicks"), model("nissan-sentra", "Nissan", "Sentra"),
  model("volkswagen-gol", "Volkswagen", "Gol"), model("volkswagen-golf", "Volkswagen", "Golf"), model("volkswagen-up", "Volkswagen", "Up!"),
  model("toyota-corolla", "Toyota", "Corolla"), model("toyota-corolla-cross", "Toyota", "Corolla Cross"),
  model("mercedes-benz-clase-gle", "Mercedes-Benz", "Clase GLE"), model("peugeot-2008", "Peugeot", "2008"),
  model("jeep-jeep", "Jeep", "Jeep"), model("jeep-compass", "Jeep", "Compass"),
];

// La nota real del 29/11/2022, recortada.
const KICKS = `<nav>x</nav><article><h1>Alerta/Recall Automóvil Nissan modelos Versa N18 y Kicks P15</h1><span>29/11/2022</span>
<p>Automóvil Nissan modelos Versa N18 y Kicks P15, fabricados en México.</p><p>Aviso de riesgo – Producto defectuoso</p>
<p>COMUNICADO A LOS CONSUMIDORES POR FALLA EN EL MECANISMO DE DIRECCIÓN.</p>
<p><strong>Producto:</strong> Automóvil Nissan modelo Versa N18 y Kicks P15, fabricados en México, siendo 270 unidades, afectadas desde el año 2021 al año 2022.</p>
<p>Números de chasis no consecutivos:</p><p>Para corroborar los números de chasis afectados, verifique el listado adjunto.</p>
<p>Defecto: El mecanismo de dirección puede trabarse.&nbsp;Puede exigir más esfuerzo.</p><p>Riesgo: Accidente.</p></article>`;

describe("campañas de retiro", () => {
  const link = { path: "/ministerio-economia-finanzas/comunicacion/noticias/kicks", title: "Alerta/Recall Automóvil Nissan modelos Versa N18 y Kicks P15" };
  it("lee la nota por sus rótulos", () => {
    expect(parseRecallNotice(KICKS, link, NOW)).toMatchObject({
      publishedAt: "2022-11-29", units: 270, yearFrom: 2021, yearTo: 2022,
      failure: "falla en el mecanismo de dirección",
      defect: "El mecanismo de dirección puede trabarse. Puede exigir más esfuerzo.",
    });
    expect(parseRecallNotice("<article><p>Otra cosa</p></article>", link, NOW)).toBeNull();
  });
  it("lee la lista sin repetir", () => {
    const anchor = `<a href="${link.path}" hreflang="es" rel="bookmark"> ${link.title} </a>`;
    expect(parseRecallList(`${anchor}<a href="/otra">x</a>${anchor}`)).toEqual([link]);
  });
  it("un año que es nombre de modelo no es un año", () => {
    expect(recallYears("Automóvil marca Peugeot modelo 2008, fabricados en Brasil, siendo 12 unidades afectadas del año 2021", 2026)).toEqual({ yearFrom: 2021, yearTo: 2021 });
    expect(recallYears("Automóvil marca Fiat modelo Strada, fabricados en Brasil, siendo 860 unidades", 2026)).toEqual({ yearFrom: null, yearTo: null });
    expect(recallYears("Sprinter CDI fabricado en Argentina, afectadas desde el 12/09/2019 al 27/02/2020", 2026)).toEqual({ yearFrom: 2019, yearTo: 2020 });
  });
  it.each([
    ["Alerta/Recall Automóvil Nissan modelos Versa N18 y Kicks P15", ["nissan-versa", "nissan-kicks"]],
    ["Alerta/Recall Automóvil Volkswagen modelo Up!", ["volkswagen-up"]],
    ["Campaña de Alerta vehículo Volkswagen Golf.", ["volkswagen-golf"]],
    ["Alerta/Recall Automóvil marca Toyota, modelo Corolla Cross", ["toyota-corolla-cross"]],
    ["Alerta/Recall Automóvil marca Mercedes Benz modelo GLE 450 4MATIC", ["mercedes-benz-clase-gle"]],
    // El «modelo» Jeep del catálogo es la marca repetida: no es un modelo.
    ["Alerta/Recall Automóvil, Marca: Jeep - Modelo: Compass Limited 4x2", ["jeep-compass"]],
    ["Alerta/Recall Automóvil marca Audi modelo Corolla", []],
  ])("cruza con los modelos de la marca: %s", (title, expected) => {
    expect(recallModels({ title, product: "Automóvil" }, MODELS).sort()).toEqual([...expected].sort());
  });
  it("las motos, los camiones y los demás productos no son autos", () => {
    const product = "x";
    expect(isCarRecall({ title: link.title, product })).toBe(true);
    for (const title of ["Alerta/Recall - Motocicleta marca Yamaha", "Alerta/Recall Camión marca Iveco", "Alerta/Recall Jarra Eléctrica", "Campaña de Alerta Autoelevador Toyota Serie 8"])
      expect(isCarRecall({ title, product })).toBe(false);
  });
  it("el título sale sin el rótulo de la lista", () => {
    expect(recallTitle("Alerta/Recall - Automóvil marca Volvo, modelo EX30")).toBe("Automóvil marca Volvo, modelo EX30");
    expect(recallTitle("Campaña de Alerta Automóvil BMW X1")).toBe("Automóvil BMW X1");
  });
});

const product = (name: string, price: number, currency = "UYU"): ShopProduct => ({
  name, permalink: "https://www.multicenter.uy/producto/x/", prices: { price: String(price), currency_code: currency, currency_minor_unit: 0 },
});

describe("service por modelo", () => {
  it("toma el nombre más largo pegado a la marca", () => {
    expect(productModel("Pack de mantenimiento estándar &#8211; Volkswagen Golf GTI", MODELS)).toBe("volkswagen-golf");
    expect(productModel("Cambio de correa de distribución para Volkswagen Gol G7", MODELS)).toBe("volkswagen-gol");
    expect(productModel("Pack de mantenimiento estándar &#8211; Nissan 720", MODELS)).toBeNull();
  });
  it("descarta otra moneda y montos que no son un service", () => {
    expect(productPrice(product("x", 13_205), "pack")).toBe(13_205);
    expect(productPrice(product("x", 205), "pack")).toBeNull();
    expect(productPrice(product("x", 13_205, "USD"), "pack")).toBeNull();
  });
  it("varias motorizaciones dan un rango", () => {
    const map = servicesByModel([product("Pack – Volkswagen Gol 1.6", 12_981), product("Pack – Volkswagen Gol 1.8L", 13_500)], "pack", MODELS, "2026-12-03");
    expect(map.get("volkswagen-gol")).toMatchObject({ minUyu: 12_981, maxUyu: 13_500, shop: "Multicenter" });
  });
});

describe("batería y autonomía de URSEA", () => {
  const row = (cells: string[]) => `<tr data-ri="0" role="row">${cells.map(cell => `<td role="gridcell">${cell}</td>`).join("")}</tr>`;
  const BYD = [model("byd-yuan", "BYD", "Yuan"), model("byd-yuan-plus", "BYD", "Yuan Plus")];
  it("lee las filas y descarta lo que no puede ser un auto", () => {
    expect(parseElectricRows(row(["BYD", "YUAN PLUS EV LUX", "150", "61", "7.0", "480", "M1"]) + row(["BYD", "YUAN", "150", "1", "7.0", "480", "M1"])))
      .toEqual([{ brand: "BYD", model: "YUAN PLUS EV LUX", batteryKwh: 61, rangeKm: 480 }]);
  });
  it("el nombre más largo gana y las versiones dan un rango", () => {
    const map = electricByModel([
      { brand: "BYD", model: "YUAN PLUS EV LUX", batteryKwh: 61, rangeKm: 480 }, { brand: "BYD", model: "YUAN PLUS EV GL", batteryKwh: 50, rangeKm: 410 },
    ], BYD, "2026-12-03");
    expect([...map]).toEqual([["byd-yuan-plus", {
      minKwh: 50, maxKwh: 61, minKm: 410, maxKm: 480, versions: 2, readAt: "2026-12-03",
      list: [{ name: "YUAN PLUS EV LUX", kwh: 61, km: 480 }, { name: "YUAN PLUS EV GL", kwh: 50, km: 410 }],
    }]]);
  });
  it("una batería que no cierra con la autonomía no se guarda, y la autonomía sí", () => {
    const map = electricByModel([{ brand: "BYD", model: "YUAN PLUS", batteryKwh: 15, rangeKm: 480 }], BYD, "2026-12-31");
    expect(map.get("byd-yuan-plus")).toMatchObject({ minKwh: null, maxKwh: null, minKm: 480, list: [{ kwh: null, km: 480 }] });
  });
  it("el nombre abreviado del registro encuentra su modelo", () => {
    const map = electricByModel([{ brand: "GEELY", model: "GEOME E", batteryKwh: 39, rangeKm: 395 }],
      [model("geely-geometry-e", "Geely", "Geometry E"), model("geely-ex5", "Geely", "EX5")], "2026-12-31");
    expect([...map.keys()]).toEqual(["geely-geometry-e"]);
  });
});

describe("buildCareRecords", () => {
  it("un eléctrico con pocos avisos entra sólo con su batería", () => {
    const electric = { minKwh: 39, maxKwh: 39, minKm: 395, maxKm: 395, versions: 1, readAt: "2026-12-31", list: [] };
    const services = { pack: new Map(), belt: new Map(), electric: new Map([["geely-geometry-e", electric]]), official: new Map() };
    const records = buildCareRecords([], [], services, "2026-12-31", [model("geely-geometry-e", "Geely", "Geometry E"), model("fiat-uno", "Fiat", "Uno")]);
    expect(records).toMatchObject([{ marketSlug: "geely-geometry-e", electric, recalls: [] }]);
  });
  it("un nombre que junta varios autos no publica autonomía", () => {
    const electric = { minKwh: 80, maxKwh: 106, minKm: 580, maxKm: 835, versions: 28, readAt: "2026-12-03" };
    const both = new Map([["audi-e-tron", electric], ["tesla-model-3", electric]]);
    const records = buildCareRecords([model("audi-e-tron", "Audi", "E-tron"), model("tesla-model-3", "Tesla", "Model 3")], [], { pack: new Map(), belt: new Map(), electric: both, official: new Map() }, "2026-12-03");
    expect(records.map(record => record.marketSlug)).toEqual(["tesla-model-3"]);
  });
  it("un documento por modelo que tenga algo que decir, con la campaña más nueva primero", () => {
    const notice = parseRecallNotice(KICKS, { path: "/a", title: "Alerta/Recall Automóvil Nissan modelo Kicks" }, NOW)!;
    const records = buildCareRecords(MODELS, [notice, { ...notice, path: "/b", publishedAt: "2024-01-01" }], { pack: new Map(), belt: new Map(), electric: new Map(), official: new Map() }, "2026-12-03");
    expect(records.map(record => record.marketSlug).sort()).toEqual(["nissan-kicks", "nissan-versa"]);
    expect(records.find(record => record.marketSlug === "nissan-kicks")!.recalls.map(recall => recall.url)).toEqual(["https://www.gub.uy/b", "https://www.gub.uy/a"]);
  });
});
