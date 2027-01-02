import { describe, expect, it } from "vitest";
import { buildDepositos, publicDescription, summaryOf, zonesOf } from "../../classes/depositos/build";
import { readMlWarehouse } from "../../classes/depositos/sources/mercadolibre";
import { daysBefore, depositoChanges, depositoRefusal, depositoSeen } from "../../classes/depositos/store";
import type { DepositoReading } from "../../classes/depositos/types";

let id = 0;
const reading = (over: Partial<DepositoReading> = {}): DepositoReading => ({
  id: `infocasas:${++id}:alquiler`, source: "infocasas", op: "alquiler", url: `https://example.test/${id}`, title: `Galpón número ${id}`, description: "",
  amount: 2_000, currency: "USD", commonExpenses: null, builtM2: 400, m2: 400, landM2: null, bathrooms: null, department: "Montevideo", place: "Aguada", within: "",
  images: [], sellerName: "", sellerKey: "", sellerType: "desconocido", ownerDirect: false, publishedAt: null, observedAt: "2026-12-26T19:13:00.000Z", ...over,
});
const one = (over: Partial<DepositoReading>) => buildDepositos([reading(over)], 40).rows[0]!;

describe("precio y superficie", () => {
  it("el precio por m² sale de los dos, y uno en pesos se pasa a dólares", () => {
    expect(one({})).toMatchObject({ price: 2_000, priceUsd: 2_000, usdM2: 5, perM2: false });
    expect(one({ amount: 80_000, currency: "UYU" })).toMatchObject({ price: 80_000, currency: "UYU", priceUsd: 2_000, usdM2: 5 });
  });
  it("un relleno o un precio oculto es «a consultar»", () => {
    for (const amount of [null, 1, 1_111_111, 123_456]) expect(one({ amount })).toMatchObject({ price: null, priceUsd: null, usdM2: null });
  });
  it("«US$ 5 por m²» se multiplica sólo si el aviso lo dice", () => {
    expect(one({ amount: 5, title: "Depósito logístico", description: "U$S 5 por m2 más gastos" })).toMatchObject({ price: 2_000, usdM2: 5, perM2: true });
    expect(one({ amount: 5 })).toMatchObject({ price: null, usdM2: null });
  });
  it("la superficie del terreno no es la del galpón", () => {
    expect(one({ title: "Galpón de 400 m2 en terreno de 3.000 m2", builtM2: null, m2: 3_000 })).toMatchObject({ m2: 400 });
    expect(one({ op: "venta", amount: 300_000, builtM2: 20_000, m2: 20_000, title: "Galpón en venta", description: "Nave de 500 m2" })).toMatchObject({ m2: 500, usdM2: 600 });
  });
  it.each([
    [31_168, "J.S LOCAL INDUSTRIAL EN BARROS BLANCOS", "Predio de 31168 m2.\nConstruidos en total 6044 m2.\nGalpón principal...3937 m2. 70x 52m.", 6_044],
    [8_000, "Predio 8000 M2 Con Salida A 2 Calles, Galpones, Oficinas", "Se trata de un predio de 8.089 m2 con 5700 m2 edificados con salida a 2 calles", 5_700],
    [2_500, "Venta excelente padrón desarrollo logístico", "Área total del Padrón: 2.500 m² apróx.\nÁrea construída: 1.100 m² apróx.", 1_100],
    [1_521, "Depósito con amplio terreno", "desarrollado sobre un terreno de 1.521 m² y con 696 m² construidos.", 696],
    [1_730, "ALQUILER LOCAL INDUSTRIAL O DEPOSITO RUTA 8", "565 m2 edificados con 1730 m2 de terreno.", 565],
    [8_090, "Venta terreno 8000metros locales, galpón", "gran terreno de 8090mts cuadrados con galpones. Superficie construida 2831mts cuadrados.", 2_831],
    [37_000, "Galpón en venta sobre predio de 37.000 m²", "Oportunidad única.", null],
    [500, "Galpón de 500 m2 en padrón de 500 m2", "", 500],
    [200, "Galpón de 10 x 20 m", "", 200], [800, "Depósito 20x40 mts", "", 800],
    [5_234, "Predio En Venta De 5.234m2 En Sayago, depósito", "Área Edificada: 802m2", 802],
    [809, "GALPÓN DE 809M2", "809 m2 de terreno con 569 m2 construidos", 569],
    [841, "Depósito 841m2", "galpón de 400m2 + anexos livianos sobre 841m2 de terreno", 400],
    [869, "Local depósito 869m2", "869m2 terreno y 592m edificados", 592],
    [3_600, "Galpón 3600 m2", "terreno 3600, construida 3200", 3_200],
    [500, "Galpón de 500 m2", "sobre terreno de 500 m2", 500],
    [800, "Dos galpones de 400 m2", "", 800], [null, "Galpón con altura de 8 m", "", null], [null, "Depósito 12 mts frente", "", null],
    [10_590, "5 naves de 10.590 m2 más oficinas", "5 naves de 2.000 m2 edificados aprox. cada una de ellas, confirmando 10.590 m2 totales construidos.", 10_590],
    [1_360, "Galpón en venta de 1360m2", "Padrón de 1.360 m² de superficie total. Superficie construida actual: 1.360 m² (galpón)", 1_360],
    [5_234, "Venta depósito en Sayago", "Superficie Total: 5.234 m²\nSuperficie Construida: 802 m²", 802],
    [8_100, "Predio con galpones", "8.089 m2 de Superficie Total del Predio, metraje edificado: 5.700 m2", 5_700],
    [100_000, "5 naves de 10.590 m2 más oficinas", "5 naves unificadas de 2.000 m2 edificados aprox. cada una de ellas, confirmando 10.590 m2 totales construidos.", 10_590],
    [411, "Galpón en venta de 411m2", "Con un área total de 411 m², de los cuales 205 m² son techados y 206 m² son descubiertos", 205],
    [500, "Galpón 500 m2", "Predio cerrado", 500],
    [466, "Padrón único, vivienda u oficinas + depósito", "dos niveles en 498 m2. Al frente, 122 m2 construidos.", 466],
    [240, "Galpones a pasos de Ruta 39", "Estos 2 galpones cuenta cada uno con 120m2 techados y 40m2 de explanada", 240],
    [4_400, "Alquiler depósito logístico", "4.685 m2 y 5.950 m2, sumando entre ambas 10.600 m2 totales construidos.", 4_400],
    [1_000, "Galpón en venta", "Nave de 1.000 m2 con 80 m2 construidos de oficinas", 1_000],
  ])("el portal dice %s y el aviso «%s»", (portal, title, description, m2) =>
    expect(one({ op: "venta", amount: 900_000, builtM2: portal, m2: portal, title, description }).m2).toBe(m2));
  it("los gastos comunes que superan el alquiler no son gastos comunes", () => {
    expect(one({ commonExpenses: { amount: 200, currency: "USD" } }).expensesUsd).toBe(200);
    expect(one({ commonExpenses: { amount: 24_000, currency: "USD" } }).expensesUsd).toBeNull();
  });
});

describe("el mismo lugar en dos portales", () => {
  it("queda una vez, con el enlace al otro", () => {
    const { rows, unpublished } = buildDepositos([
      reading({ id: "mercadolibre:MLU1:alquiler", source: "mercadolibre", url: "https://ml.test/1", title: "Galpon Aguada Entrada Camiones" }),
      reading({ id: "infocasas:9:alquiler", url: "https://ic.test/9", title: "Alquiler galpón Aguada con entrada de camiones" }),
    ], 40);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ listingId: "infocasas:9:alquiler", others: [{ source: "mercadolibre", url: "https://ml.test/1" }] });
    expect(unpublished).toEqual(["mercadolibre:MLU1:alquiler"]);
  });
  it("otro barrio, otro tamaño u otra operación son otra propiedad", () => {
    const base = reading({ title: "Depósito uno" });
    expect(buildDepositos([base, reading({ title: "Nave dos", place: "Sayago" })], 40).rows).toHaveLength(2);
    expect(buildDepositos([base, reading({ title: "Nave dos", builtM2: 700, m2: 700 })], 40).rows).toHaveLength(2);
    expect(buildDepositos([base, reading({ op: "venta", amount: 200_000 })], 40).rows).toHaveLength(2);
  });
});

describe("dos lugares no son uno", () => {
  const twice = (a: Partial<DepositoReading>, b: Partial<DepositoReading>) => buildDepositos([reading({ title: "Galpón en alquiler", ...a }), reading({ title: "Galpón en alquiler", ...b })], 40).rows.length;
  it("el mismo título no alcanza", () => {
    expect(twice({ builtM2: 200, m2: 200, place: "Unión" }, { builtM2: 900, m2: 900, place: "Cerro" })).toBe(2);
    expect(twice({ place: "Unión", sellerKey: "x" }, { place: "Cerro", sellerKey: "x" })).toBe(2);
    expect(twice({ builtM2: null, m2: null, place: "Unión" }, { builtM2: null, m2: null, place: "Cerro" })).toBe(2);
    expect(twice({ builtM2: null, m2: null }, { builtM2: null, m2: null })).toBe(1);
  });
  it("un título que no dice nada no une dos barrios", () => {
    expect(twice({ place: "Cerro" }, { place: "Carrasco Norte", id: "casasweb:A2:alquiler", source: "casasweb" })).toBe(2);
  });
  it("entre portales el barrio cambia de nombre y el título manda", () => {
    expect(twice({ place: "Bella Italia", title: "Galpón con muelle sobre Rafael" }, { place: "Unión", id: "casasweb:A1:alquiler", source: "casasweb", title: "Galpón muelle Rafael" })).toBe(1);
  });
});

describe("los boxes para guardar cosas", () => {
  it("son bauleras aunque el título diga galpón, y no entran en el precio típico", () => {
    expect(one({ title: "Depósito Galpón Box 8m² Acceso 24hs", builtM2: null, m2: 8, amount: 188 })).toMatchObject({ kind: "baulera", m2: 8, priceUsd: 188 });
    expect(one({ title: "Alquiler De Boxes Y Depósitos", builtM2: null, m2: 18_000, amount: 188 })).toMatchObject({ kind: "baulera", m2: null, usdM2: null });
    expect(one({ title: "Depósito Galpón Box 300m2", builtM2: null, m2: 300 }).kind).toBe("galpon");
  });
  it("un alquiler de quince días no tiene precio por mes", () => {
    expect(one({ title: "Alquiler 15 Días Depósito Galpón Box 100m²", builtM2: 100, m2: 100, amount: 470 })).toMatchObject({ price: null, usdM2: null, m2: 100 });
    expect(one({ title: "Galpón con vigilancia 24 hs los 7 días", amount: 900 }).price).toBe(900);
  });
});

describe("el nombre del barrio", () => {
  it("con las mayúsculas del idioma antes que las de un título", () => {
    const rows = buildDepositos([reading({ place: "Paso de la Arena", title: "Galpón uno" }), reading({ place: "Paso De La Arena", title: "Nave dos", builtM2: 900, m2: 900 })], 40).rows;
    expect(rows.map((row) => row.place)).toEqual(["Paso de la Arena", "Paso de la Arena"]);
  });
  it("con y sin tilde es el mismo, y queda el que la lleva", () => {
    const rows = buildDepositos([reading({ place: "Malvin Norte", title: "Galpón uno" }), reading({ place: "Malvín Norte", title: "Nave dos", builtM2: 900, m2: 900 })], 40).rows;
    expect(rows.map((row) => row.place)).toEqual(["Malvín Norte", "Malvín Norte"]);
  });
});

describe("lo que hoy no se leyó", () => {
  it("sus avisos siguen contando y su copia no vuelve suelta", () => {
    const shown = one({ id: "infocasas:7:alquiler", title: "Alquiler galpón Aguada con entrada de camiones" });
    const twin = reading({ id: "casasweb:A7:alquiler", source: "casasweb", title: "Galpón Aguada entrada camiones" });
    const built = buildDepositos([twin, reading({ title: "Otro", place: "Sayago" })], 40, [shown]);
    expect(built.rows.map((row) => row.place)).toEqual(["Sayago"]);
    expect(built.shown).toHaveLength(2);
    expect(built.unpublished).toEqual(["casasweb:A7:alquiler"]);
  });
  it("si su portal se leyó entero, el que se fue deja el lugar al que sigue", () => {
    const old = one({ id: "infocasas:8:alquiler", url: "https://ic.test/8", title: "Galpón Aguada con muelle", amount: 80_000, currency: "UYU" });
    const again = reading({ id: "infocasas:9:alquiler", url: "https://ic.test/9", title: "Galpón Aguada con muelle", amount: 80_000, currency: "UYU" });
    const built = buildDepositos([again], 40.05, [old], ["infocasas"]);
    expect(built.shown.map((row) => [row.listingId, row.others])).toEqual([["infocasas:9:alquiler", []]]);
    expect(built.unpublished).toEqual(["infocasas:8:alquiler"]);
  });
});

describe("lo que se publica del vendedor", () => {
  it("una inmobiliaria con su nombre, un particular nunca", () => {
    expect(one({ sellerType: "inmobiliaria", sellerName: "Inmobiliaria Sur" }).sellerName).toBe("Inmobiliaria Sur");
    expect(one({ sellerType: "particular", sellerName: "Ana Pérez" }).sellerName).toBeNull();
  });
  it("la descripción no lleva contacto, comisión ni firma", () => {
    const text = "Galpón con oficinas y entrada para camiones.\nINMOBILIARIA MONYMAR -\nMarisol Huergo\nConsultas por WhatsApp\nComisión: un mes + IVA\nPALLARES BRUZZONE PROPIEDADES\n(LO 20436)\nPRECIO DE VENTA: U$S ***\nPiso de hormigón.";
    expect(publicDescription(text, "Marisol Huergo")).toBe("Galpón con oficinas y entrada para camiones.\nPiso de hormigón.");
  });
  it("y el texto entero va aparte, para la vista rápida", () => {
    const description = `Consultas por WhatsApp\n${"Galpón amplio. ".repeat(120)}`.trim();
    const row = one({ description });
    expect(row.original).toBe(description);
    expect(row.description.length).toBeLessThanOrEqual(901);
    expect(row.description).not.toContain("WhatsApp");
  });
});

describe("summaryOf", () => {
  it("por tamaño, sin mezclar alquiler con venta ni contar bauleras, y con muestra", () => {
    const rents = Array.from({ length: 8 }, (_, at) => reading({ amount: 1_600 + at * 100 }));
    const { rows } = buildDepositos([...rents, reading({ op: "venta", amount: 300_000 }), reading({ title: "Baulera en Pocitos", amount: 60, builtM2: 5, m2: 5 })], 40);
    const summary = summaryOf(rows);
    expect(summary.map((row) => [row.op, row.size, row.n])).toEqual([["alquiler", "total", 8], ["alquiler", "400", 8]]);
    expect(summary[0]!.usd.median).toBe(1_950);
  });
});

describe("zonesOf", () => {
  it("un barrio con ocho avisos o más, cada operación por su lado", () => {
    const { rows } = buildDepositos([
      ...Array.from({ length: 8 }, (_, at) => reading({ amount: 1_600 + at * 100 })),
      ...Array.from({ length: 7 }, (_, at) => reading({ amount: 1_600 + at * 100, place: "Sayago" })),
      reading({ op: "venta", amount: 300_000 }),
    ], 40);
    expect(zonesOf(rows)).toEqual([{ op: "alquiler", department: "Montevideo", place: "Aguada", usdM2: 4.9, m2: 400, n: 8 }]);
  });
});

describe("lo que cambia una corrida", () => {
  const row = one({ title: "Galpón fijo", id: "infocasas:500:alquiler", url: "https://ic.test/500" });
  const stored = depositoChanges([], [row], [], "2026-12-20").changed.map((saved) => ({ ...saved, firstSeen: "2026-12-20", lastSeen: "2026-12-25" }));

  it("igual: sólo la fecha; distinto: se escribe y conserva el primer día", () => {
    expect(depositoChanges(stored, [row], [], "2026-12-26")).toMatchObject({ changed: [], same: [row.listingId], gone: [] });
    expect(depositoChanges(stored, [{ ...row, price: 1_900 }], [], "2026-12-26").changed).toMatchObject([{ firstSeen: "2026-12-20", price: 1_900 }]);
  });
  it("lo que no vino espera, salvo que hoy sea la copia de otro o pasen los días", () => {
    expect(depositoChanges(stored, [], [], "2026-12-26").gone).toEqual([]);
    expect(depositoChanges(stored, [], [row.listingId], "2026-12-26").gone).toEqual([row.listingId]);
    expect(depositoChanges(stored, [], [], "2027-01-20").gone).toEqual([row.listingId]);
  });
  it("de una ficha que no contestó sólo se mueve el día, y con otro precio ni eso", () => {
    const thin = (price: number | null) => depositoChanges(stored, [{ ...row, description: "", trucks: null, price }], [], "2026-12-26", [row.listingId]);
    expect(thin(row.price)).toMatchObject({ changed: [], same: [row.listingId], gone: [] });
    expect(thin(1_500)).toMatchObject({ changed: [], same: [], gone: [] });
  });
  it("sin fecha del portal vale el primer día que se leyó, si el portal ya se había leído entero", () => {
    const [a1, a2] = [{ id: "casasweb:1:alquiler", source: "casasweb" as const }, { id: "casasweb:2:alquiler", source: "casasweb" as const }];
    const cut = depositoSeen({ baseline: [], ids: [] }, [], [], "2026-12-25"), whole = depositoSeen(cut, [a1], ["casasweb"], "2026-12-26"), later = depositoSeen(whole, [a1, a2], ["casasweb"], "2027-02-20");
    const since = (id: string, publishedAt: string | null = null) => depositoChanges([], [{ ...row, listingId: id, publishedAt }], [], "2027-02-21", [], later).changed[0]!.since;
    expect(since(a1.id)).toBeNull();
    expect(since(a2.id)).toBe("2027-02-20");
    expect(since(a1.id, "2026-12-01")).toBe("2026-12-01");
  });
  it("una corrida flaca no pisa el directorio", () => {
    const many = Array.from({ length: 10 }, (_, at) => ({ ...stored[0]!, listingId: String(at) }));
    expect(depositoRefusal(3, many, "2026-12-26")).toContain("3 avisos contra 10");
    expect(depositoRefusal(4, many, "2026-12-26")).toBeNull();
    expect(depositoRefusal(0, [], "2026-12-26")).not.toBeNull();
    expect(daysBefore("2026-12-26", 3)).toBe("2026-12-23");
  });
});

describe("la tarjeta de Mercado Libre", () => {
  const place = (text: string) => readMlWarehouse({
    metadata: { category_id: "MLU455467", id: "MLU1", url_params: `?permalink=${encodeURIComponent("https://inmueble.mercadolibre.com.uy/MLU-1")}` },
    components: [{ type: "title", title: { text: "Galpón" } }, { type: "price", price: { current_price: { currency: "USD", value: 900 } } }, { type: "location", location: { text } }],
  } as unknown as Parameters<typeof readMlWarehouse>[0], "2026-12-27T00:00:00.000Z")?.place;
  it("una calle no es un barrio", () => {
    expect(place("Damasio Larrañaga 1080, Montevideo")).toBe("");
    expect(place("Av. Aparicio Saravia, Montevideo")).toBe("");
    expect(place("Malvín Norte, Montevideo")).toBe("Malvín Norte");
    expect(place("25 de Mayo, Florida")).toBe("25 de Mayo");
  });
});
