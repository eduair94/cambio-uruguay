import { describe, expect, it } from "vitest";
import {
  buildPatenteIndex, costClaimOf, INSURANCE_READER_VERSION, insuranceBands, insuranceZoneOf, newCarPatente, PATENTE_DEFAULT_FACTOR, patenteFormulaUyu, readDeclaredInsurance, readDeclaredPatente,
  type CarCostClaim,
} from "../../classes/autos/declaredCosts";

// Textos reales de avisos publicados, leídos el 2026-12-02.
describe("readDeclaredPatente", () => {
  it.each([
    ["El costo estimado de la Patente Anual Contado es de $ 22.430 o 6 Cuotas de $ 4.200. FINANCIACIÓN BANCARIA", 28_038],
    ["PRECIO: USD 17.900 PATENTE ANUAL: $27.400 CUOTA: $5.100 EQUIPAMIENTO", 34_250],
    ["económico!! Patente anual $ 15.660 o en cuotas $ 2936 Para las Permutas", 19_575],
    ["la Patente Anual Contado es de $ 111.659 o 6 Cuotas de $ 20.936.", 139_574],
  ])("lee la patente cuando el contado y la cuota cierran: %s", (text, expected) => {
    expect(readDeclaredPatente(text)).toBe(expected);
  });

  it.each([
    // Una cifra sola no dice si ya trae el 20 % de descuento.
    "PATENTE ANUAL: $ 25.974 POSIBLE FINANCIACIÓN HASTA UN 60% A SOLA FIRMA",
    // No cierran: 14.000 al contado serían cuotas de 2.625, no de 4.500.
    "la Patente Anual Contado es de $ 14.000 o 6 Cuotas de $ 4.500. VENDO",
    // La cuota es de la financiación, y hay otro monto en el medio.
    "Patente al día. Precio $ 480.000. Entrega $ 100.000 y 48 cuotas de $ 12.000",
    "PATENTE 2026 todo pago DOCUMENTACION PRONTA PARA TRANSFERIR",
    "Excelente estado, único dueño",
  ])("se abstiene: %s", text => {
    expect(readDeclaredPatente(text)).toBeNull();
  });
});

describe("readDeclaredInsurance", () => {
  it("lee terceros y todo riesgo cuando el aviso da los dos", () => {
    expect(readDeclaredInsurance("Seguro contra terceros $ 16.000 / Todo riesgo $ 34.000 (Depende")).toEqual({ terceros: 16_000, total: 34_000 });
  });
  it("una cifra sola queda como la única que hay", () => {
    expect(readDeclaredInsurance("•Seguro: 42.000 (aprox)")).toEqual({ terceros: null, total: 42_000 });
    expect(readDeclaredInsurance("*Seguro aprox: $40.000.-")).toEqual({ terceros: null, total: 40_000 });
    expect(readDeclaredInsurance("Seguro total: $ 42.500")).toEqual({ terceros: null, total: 42_500 });
  });
  // Formas reales leídas el 2026-12-03.
  it.each([
    ["Patente anual $ 46.900 Seguro total SURA $ 53.000", 53_000],
    ["Pago de patente contado anual: $94.861 Pago de seguro contado anual: $44.926", 44_926],
    ["Seguro total en SURA (a modo indicativo, debe consultar con su asegurador) $ 53,000", 53_000],
    ["• Seguro contra todo riesgo (Porto Seguro): $ 63.000 Ideal", 63_000],
    ["Patente: $ 37.493 (bonificada) Seguro: desde $39.800", 39_800],
    ["Seguro 60.000 (aprox) •Financiación", 60_000],
    // El BSE cobra dos años y cubre tres.
    ["Seguro contra todo riesgo: 3x2 BSE $94.520 Ideal", 31_507],
    ["Valor del seguro: todo riesgro plus 3x2 $ 105.000 ( se puede", null],
    ["Seguro: todo riesgo plus 3x2 $ 105.000 ( se puede", 35_000],
    ["Seguro: Referencia anual BSE Total 3x2: $43.050", 43_050],
  ])("lee el todo riesgo: %s", (text, total) => {
    expect(readDeclaredInsurance(text)?.total ?? null).toBe(total);
  });
  it("el triple (terceros, hurto e incendio) va con terceros", () => {
    expect(readDeclaredInsurance("Seguro triple (terceros,hurto,incendio) $17000")).toEqual({ terceros: 17_000, total: null });
    expect(readDeclaredInsurance("Seguro contra terceros $ 15.000. Seguro todo riesgo $ 30.000 aproximadamente."))
      .toEqual({ terceros: 15_000, total: 30_000 });
  });
  // Revisión del 2026-12-03: los textos de avisos reales que el lector anterior tomaba mal, y sus contraejemplos.
  it.each([
    ["Seguro contra terceros Porto Seguro $ 17.000", 17_000, null],
    ["Seguro triple en Porto Seguro: 17.000", 17_000, null],
    ["Seguro terceros Porto Seguro $ 17.000. Seguro total Porto Seguro $ 45.000", 17_000, 45_000],
    ["Porto Seguro anual $ 40.000", null, 40_000],
    ["Seguro: aproximadamente 16.000 pesos, cobertura básica de terceros con incendio, robo y granizo", 16_000, null],
    ["Costo patente 26000, seguro básico aproximadamente 14000", 14_000, null],
    ["Seguro todo riesgo (hurto, incendio, responsabilidad civil) $ 48.000", null, 48_000],
    ["Seguro total con responsabilidad civil $ 48.000 anual", null, 48_000],
    ["Seguro triple (terceros, hurto total e incendio total) $17000", 17_000, null],
    ["Seguro hurto total e incendio $ 14.000", 14_000, null],
    ["Seguro anual $ 42.000. Seguro terceros $ 16.000", 16_000, 42_000],
    ["Seguro: $ 40.000 (terceros $ 16.000)", null, 40_000],
    ["Seguro todo riesgo $ 30.000, terceros $ 15.000", null, 30_000],
    ["Seguro $31558 + IVA", null, 38_501],
    ["Patente y Seguro $ 40.000 c/u. Todos los servicios", null, 40_000],
    ["Seguro total $ 53.000 Patente $ 22.000", null, 53_000],
    ["Seguro total Porto $ 35.000 Patente $ 21.000 anual", null, 35_000],
    ["Seguro $ 42.000 patente al día", null, 42_000],
    ["Seguro todo riesgo BSE. $ 45.000", null, 45_000],
  ] as Array<[string, number | null, number | null]>)("cobertura y monto: %s", (text, terceros, total) => {
    expect(readDeclaredInsurance(text)).toEqual({ terceros, total });
  });
  it.each([
    "Asesoramiento en seguro y empadronamiento. Entrega $ 100.000 y saldo",
    "Seguro total. 120.000 km reales",
    "Seguro total en BSE U$S 1.200.000",
    "Seguro total $ 12.500 mensuales, por mes",
    "Seguro mensual Porto Seguro $ 9.000",
    "Paga $28000 seguro anual todo riesgo. $50000 patente anual",
    "Seguro total BSE. $ 190.000 de entrega",
    "Auto seguro y completo $ 180.000 + cuotas",
    "el costo de patente y seguro contra todo riesgo es $ 20000",
    // Una plantilla que escribe la patente × 1,2.
    "Patente $: 16.617 Seguro $: 19.940 PRECIO CONTADO",
  ])("no toma un monto que es de otra cosa: %s", text => {
    expect(readDeclaredInsurance(text)).toBeNull();
  });
  it("no confunde un año, una cuota mensual ni un texto sin monto", () => {
    expect(readDeclaredInsurance("Seguro total 2026 al día")).toBeNull();
    expect(readDeclaredInsurance("Seguro total $3.473")).toBeNull();
    expect(readDeclaredInsurance("Se entrega con seguro")).toBeNull();
  });
});

const claim = (over: Partial<CarCostClaim>): CarCostClaim => ({
  key: "ml-1", marketSlug: "nissan-kicks", year: 2022, electric: false, seller: "a", priceUsd: 18_000,
  readAt: "2026-12-01T00:00:00.000Z", patenteUyu: 43_290, insurance: null, fuel: "nafta", reader: INSURANCE_READER_VERSION, ...over,
});

describe("buildPatenteIndex", () => {
  const claims = [
    claim({ key: "ml-1", seller: "a", patenteUyu: 43_290 }),
    claim({ key: "ml-2", seller: "b", patenteUyu: 45_549 }),
    // La misma automotora con la misma plantilla no es otro dato.
    claim({ key: "ml-3", seller: "b", patenteUyu: 45_549 }),
    claim({ key: "ml-4", seller: "c", year: 2024, priceUsd: 21_000, patenteUyu: 48_000 }),
  ];
  const index = buildPatenteIndex(claims);

  it("el propio aviso manda sobre los demás", () => {
    expect(index.lookup({ key: "ml-2", marketSlug: "nissan-kicks", year: 2022, electric: false, priceUsd: 18_000 }))
      .toEqual({ annualUyu: 45_549, basis: "advert", adverts: null, sellers: null });
  });
  it("modelo y año: la mediana de los demás, sin contar dos veces a un vendedor", () => {
    expect(index.lookup({ marketSlug: "nissan-kicks", year: 2022, electric: false, priceUsd: 99_999 }))
      .toEqual({ annualUyu: 44_420, basis: "model_year", adverts: 2, sellers: 2 });
  });
  it("modelo a tres años: corrige la fórmula con lo que declaran sus avisos", () => {
    const result = index.lookup({ marketSlug: "nissan-kicks", year: 2023, electric: false, priceUsd: 20_000 });
    expect(result).toMatchObject({ basis: "model", adverts: 3 });
    expect(result.annualUyu).toBeGreaterThan(patenteFormulaUyu(20_000, false, 2023));
  });
  it("sin avisos del modelo, la corrección general; y un eléctrico nunca usa los de nafta", () => {
    expect(index.factor).toBe(PATENTE_DEFAULT_FACTOR);
    expect(index.lookup({ marketSlug: "otro-modelo", year: 2020, electric: false, priceUsd: 10_000 }))
      .toEqual({ annualUyu: Math.round(10_000 * 41.826 * 0.045 * 1.14), basis: "price", adverts: null, sellers: null });
    expect(index.lookup({ marketSlug: "nissan-kicks", year: 2022, electric: true, priceUsd: 18_000 }).basis).toBe("price");
  });
  it("los modelos viejos pagan su monto fijo y la corrección no toca el piso", () => {
    expect(index.lookup({ marketSlug: "fiat-uno", year: 1988, electric: false, priceUsd: 3_000 })).toMatchObject({ annualUyu: 8_770, basis: "band" });
    expect(patenteFormulaUyu(1_000, false, 2000, 1.14)).toBe(8_770.1);
  });
  it("un precio que es una entrega no arrastra al grupo", () => {
    const wrong = buildPatenteIndex([...claims, claim({ key: "ml-9", seller: "z", priceUsd: 3_000, patenteUyu: 46_000 })]);
    expect(wrong.adverts).toBe(index.adverts);
  });
  it("publica sólo los años con dos avisos o más", () => {
    expect(index.yearsOf("nissan-kicks")).toEqual([
      { year: 2022, electric: false, medianUyu: 44_420, minUyu: 43_290, maxUyu: 45_549, adverts: 2, sellers: 2 },
    ]);
    expect(index.yearsOf("otro-modelo")).toEqual([]);
  });
});

describe("insuranceBands", () => {
  const many = (count: number, priceUsd: number, total: number, terceros: number | null = null) =>
    Array.from({ length: count }, (_, index) => claim({
      key: `ml-${priceUsd}-${index}`, seller: `s${index}`, priceUsd, patenteUyu: null, insurance: { terceros, total: total + index * 100 },
    }));
  it("una franja sin muestra se une a la siguiente y la última no deja hueco", () => {
    const result = insuranceBands([...many(3, 8_000, 28_000), ...many(20, 11_000, 34_000, 16_000), ...many(2, 50_000, 60_000)]);
    expect(result.insuranceTotal).toHaveLength(1);
    expect(result.insuranceTotal[0]).toMatchObject({ maxUsd: null, adverts: 25 });
    expect(result.insuranceTerceros).toMatchObject({ median: 16_000, adverts: 20 });
  });
  it("sin avisos no inventa un rango", () => {
    expect(insuranceBands([])).toEqual({
      insuranceTotal: [], insuranceTerceros: null, insuranceFuel: {}, insuranceZone: {}, insuranceFrom: null, insuranceAdverts: 0,
    });
  });
  const group = (fuel: "hibrido" | "electrico", totals: number[], sellers = totals.length) => totals.map((total, index) => claim({
    key: `ml-${fuel}-${index}`, seller: `${fuel}-${index % sellers}`, year: 2010 + index, priceUsd: 11_000, fuel, patenteUyu: null, insurance: { terceros: null, total },
  }));
  const spread = (from: number, to: number, count = 16) => Array.from({ length: count }, (_, index) => Math.round(from + ((to - from) * index) / (count - 1)));
  it("compara cada combustible con la nafta del mismo precio y sólo ajusta una diferencia clara", () => {
    const base = many(20, 11_000, 39_000);
    const result = insuranceBands([...base, ...group("electrico", spread(28_000, 36_000)), ...group("hibrido", spread(30_000, 50_000))]);
    expect(result.insuranceTotal[0]).toMatchObject({ adverts: 20, sellers: 20, median: 39_950 });
    expect(result.insuranceFuel?.electrico).toEqual({ factor: 0.8, adverts: 16, sellers: 16 });
    expect(result.insuranceFuel?.hibrido).toEqual({ factor: 1, adverts: 16, sellers: 16 });
  });
  it("una automotora con muchos avisos no fija ni la franja ni el factor", () => {
    const base = many(20, 11_000, 39_000);
    const template = Array.from({ length: 30 }, (_, index) => claim({
      key: `ml-t-${index}`, seller: "plantilla", year: 1990 + index, priceUsd: 11_000, patenteUyu: null, insurance: { terceros: null, total: 60_000 },
    }));
    const [band] = insuranceBands([...base, ...template]).insuranceTotal;
    expect(band).toMatchObject({ adverts: 50, sellers: 21, topSeller: 30 });
    expect(band!.median).toBeLessThan(41_500);
    const electric = [...group("electrico", Array.from({ length: 12 }, () => 33_000), 1), ...spread(36_000, 44_000, 9).map((total, index) => claim({
      key: `ml-e-${index}`, seller: `e${index}`, year: 2000 + index, priceUsd: 11_000, fuel: "electrico", patenteUyu: null, insurance: { terceros: null, total },
    }))];
    expect(insuranceBands([...base, ...electric]).insuranceFuel?.electrico).toEqual({ factor: 1, adverts: 21, sellers: 10 });
  });
  it("un auto más caro nunca muestra un seguro más barato: las franjas que bajan se unen", () => {
    const bands = insuranceBands([...many(20, 8_000, 28_000), ...many(20, 11_000, 36_000), ...many(20, 15_000, 32_000), ...many(20, 20_000, 40_000)]).insuranceTotal;
    expect(bands.map(band => band.maxUsd)).toEqual([9_000, 18_000, null]);
    for (const [index, band] of bands.entries()) if (index) expect(band.median).toBeGreaterThanOrEqual(bands[index - 1]!.median);
  });
  it("la copia de Facebook no es otro aviso ni otro vendedor; dos de Mercado Libre, sí", () => {
    const car = { marketSlug: "byd-yuan-pro", year: 2025, priceUsd: 23_500, insurance: { terceros: null, total: 40_000 } };
    expect(insuranceBands([claim({ ...car, key: "ml-1", seller: "a" }), claim({ ...car, key: "fb-9", seller: "b" })]).insuranceAdverts).toBe(1);
    expect(insuranceBands([claim({ ...car, key: "ml-1", seller: "a" }), claim({ ...car, key: "ml-2", seller: "b" })]).insuranceAdverts).toBe(2);
  });
  it("dice desde qué año y precio hay avisos que lo declaran", () => {
    const old = many(20, 11_000, 39_000).map((item, index) => ({ ...item, year: 1996 + index, priceUsd: 2_000 + index * 100 }));
    expect(insuranceBands(old).insuranceFrom).toEqual({ year: 1998, priceUsd: 2_200 });
  });
  it("con pocos avisos o pocos vendedores no hay ajuste", () => {
    const base = many(20, 11_000, 39_000);
    expect(insuranceBands([...base, ...group("hibrido", spread(28_000, 36_000, 14))]).insuranceFuel).toEqual({});
    expect(insuranceBands([...base, ...group("hibrido", spread(28_000, 36_000), 4)]).insuranceFuel).toEqual({});
  });
  const zoneGroup = (department: string | null, totals: number[], sellers = totals.length, fuel: "nafta" | "hibrido" = "nafta") =>
    totals.map((total, index) => claim({
      key: `ml-${department}-${fuel}-${index}`, seller: `${department}-${index % sellers}`, year: 2005 + index, priceUsd: 11_000, fuel, department,
      patenteUyu: null, insurance: { terceros: null, total },
    }));
  it("el todo riesgo de cada zona contra la franja del país: sólo ajusta una diferencia clara", () => {
    const result = insuranceBands([
      ...many(20, 11_000, 39_000).map(item => ({ ...item, department: "Montevideo" })),
      ...zoneGroup("Canelones", spread(34_000, 44_000)),
      ...zoneGroup("Rocha", spread(22_000, 28_000, 8)),
      ...zoneGroup("Maldonado", spread(23_000, 29_000, 8)),
    ]);
    expect(result.insuranceTotal[0]).toMatchObject({ adverts: 52, sellers: 52, median: 39_150 });
    expect(result.insuranceZone).toEqual({
      montevideo: { factor: 1.02, adverts: 20, sellers: 20 },
      canelones: { factor: 1, adverts: 16, sellers: 16 },
      interior: { factor: 0.65, adverts: 16, sellers: 16 },
    });
  });
  it("una zona con pocos avisos o vendedores, un departamento desconocido o un híbrido no entran en la zona", () => {
    const base = many(20, 11_000, 39_000);
    const low = spread(22_000, 28_000);
    expect(insuranceBands([...base, ...zoneGroup("Salto", spread(22_000, 28_000, 14))]).insuranceZone).toEqual({});
    expect(insuranceBands([...base, ...zoneGroup("Salto", low, 4)]).insuranceZone).toEqual({});
    expect(insuranceBands([...base, ...zoneGroup(null, low)]).insuranceZone).toEqual({});
    expect(insuranceBands([...base, ...zoneGroup("Buenos Aires", low)]).insuranceZone).toEqual({});
    expect(insuranceBands([...base, ...zoneGroup("Salto", low, 16, "hibrido")]).insuranceZone).toEqual({});
  });
  it("una fila leída con otro lector no cuenta, y el mismo auto con dos modelos cuenta una vez", () => {
    expect(insuranceBands(many(20, 11_000, 39_000).map(item => ({ ...item, reader: undefined }))).insuranceAdverts).toBe(0);
    const twice = [claim({ key: "a", marketSlug: "peugeot-308", insurance: { terceros: null, total: 53_000 } }),
      claim({ key: "b", marketSlug: "peugeot-308-hybrid", insurance: { terceros: null, total: 53_000 } })];
    expect(insuranceBands(twice).insuranceAdverts).toBe(1);
  });
});

describe("insuranceZoneOf", () => {
  it("las tres zonas del BSE: Montevideo, Canelones y el resto del país", () => {
    expect(insuranceZoneOf("Montevideo")).toBe("montevideo");
    expect(insuranceZoneOf("canelones")).toBe("canelones");
    for (const department of ["Maldonado", "Paysandú", "Paysandu", "Treinta y Tres", "San José"]) expect(insuranceZoneOf(department)).toBe("interior");
    for (const department of [null, undefined, "", "Buenos Aires", "Ciudad de la Costa"]) expect(insuranceZoneOf(department)).toBeNull();
  });
});

describe("costClaimOf", () => {
  const listing = { key: "ml-1", marketSlug: "fiat-uno", year: 2018, fuel: "nafta" as const, sellerId: null, priceUsd: 9_000 };
  it("guarda sólo los avisos que declaran algo", () => {
    expect(costClaimOf(listing, "Muy buen estado", "2026-12-01")).toBeNull();
    expect(costClaimOf(listing, null, "2026-12-01")).toBeNull();
    expect(costClaimOf(listing, "Seguro: 30.000", "2026-12-01")).toMatchObject({ seller: "ml-1", patenteUyu: null, insurance: { total: 30_000 } });
  });
  it("guarda el departamento del aviso, para el todo riesgo por zona", () => {
    expect(costClaimOf({ ...listing, department: "Canelones" }, "Seguro: 30.000", "2026-12-01")).toMatchObject({ department: "Canelones" });
    expect(costClaimOf(listing, "Seguro: 30.000", "2026-12-01")).toMatchObject({ department: null });
  });
  it("un combustible dudoso queda en null, no vuelve a la etiqueta del aviso", () => {
    expect(costClaimOf({ ...listing, fuel: "electrico" }, "Seguro: 30.000", "2026-12-01", null)).toMatchObject({ electric: true, fuel: null });
  });
});

describe("newCarPatente", () => {
  // $ 41,826 por dólar, sobre el precio sin IVA (22 %).
  it.each([
    ["a nafta, 5 %", 24_400, false, 41_826],
    ["eléctrico de menos de US$ 19.000 sin IVA, 3 %", 18_300, true, 18_822],
    ["eléctrico entre 19.000 y 25.000, 4 %", 24_400, true, 33_461],
    ["eléctrico de más de 25.000, 5 %", 36_600, true, 62_739],
    ["nunca menos que el mínimo", 1_000, false, 8_770],
  ])("%s", (_, priceUsd, electric, expected) => {
    expect(newCarPatente(priceUsd, electric)).toEqual({ annualUyu: expected, basis: "new", adverts: null, sellers: null });
  });
});
