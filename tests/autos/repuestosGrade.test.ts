import { describe, expect, it } from "vitest";
import { CAR_PARTS, type CarPartOffer, type CarPartRead, type CarPartsRecord } from "../../classes/autos/repuestos";
import { electricModels, gradeModelYears, PARTS_GRADE_POLICY } from "../../classes/autos/repuestosGrade";
import type { PublicCarPartKey } from "../../classes/autos/publicTypes";

const ALL = CAR_PARTS.map(part => part.key);

/** n ofertas de dos vendedores alternados, todas con el mismo rango de años. */
const offers = (n: number, uyu: number, from: number | null = null, to: number | null = null): CarPartOffer[] =>
  Array.from({ length: n }, (_, index) => ({ uyu, seller: String(index % 2), from, to, years: from !== null || to !== null }));

const read = (key: PublicCarPartKey, list: CarPartOffer[], total: number | null = list.length): CarPartRead => ({ key, total, read: list.length, offers: list });

const record = (marketSlug: string, reads: CarPartRead[], version: 2 | null = 2): CarPartsRecord => ({
  marketSlug, brand: "Chevrolet", model: marketSlug, readAt: "2026-12-21T02:11:00.000Z", parts: [],
  ...(version ? { version, reads } : {}),
});

/** Todas las piezas disponibles (4 ofertas, 2 vendedores) para 2015–2020, salvo las que se pisen. */
const full = (marketSlug: string, uyu = 1234, override: Partial<Record<PublicCarPartKey, CarPartRead | null>> = {}): CarPartsRecord =>
  record(marketSlug, ALL.flatMap(key => {
    if (key in override) return override[key] ? [override[key]!] : [];
    return [read(key, offers(4, uyu, 2015, 2020))];
  }));

const grade = (records: CarPartsRecord[], years: Record<string, number[]>, legacy: Record<string, number | null> = {}) =>
  gradeModelYears(records, new Map(Object.entries(years)), new Map(Object.entries(legacy)));

const yearOf = (report: ReturnType<typeof grade>, slug: string, year: number) => report.get(slug)!.years.find(entry => entry.year === year)!;
const partOf = (entry: ReturnType<typeof yearOf>, key: PublicCarPartKey) => entry.parts.find(part => part.key === key)!;

describe("gradeModelYears", () => {
  it("todo disponible: fácil en choque, mecánica y total, y el golpe típico suma las tres medianas", () => {
    const entry = yearOf(grade([full("onix")], { onix: [2018] }), "onix", 2018);
    expect(entry.groups.choque.ease).toBe("facil");
    expect(entry.groups.mecanica.ease).toBe("facil");
    expect(entry.grade.ease).toBe("facil");
    expect(entry.grade.easeRank).toBe(1);
    expect(entry.grade.hitUyu).toBe(3700); // 3 × 1234 = 3702, a la centena
    expect(partOf(entry, "capot")).toMatchObject({ state: "disponible", offers: 4, sellers: 2, median: 1234 });
  });

  it("un rango que no cubre el año no entra: 2013–2016 y 2017–2020 cuentan por separado", () => {
    const bumper = read("paragolpe_delantero", [...offers(4, 5000, 2013, 2016), ...offers(4, 7000, 2017, 2020)]);
    const report = grade([full("onix", 1234, { paragolpe_delantero: bumper })], { onix: [2015, 2018] });
    expect(partOf(yearOf(report, "onix", 2015), "paragolpe_delantero")).toMatchObject({ offers: 4, median: 5000 });
    expect(partOf(yearOf(report, "onix", 2018), "paragolpe_delantero")).toMatchObject({ offers: 4, median: 7000 });
  });

  it("con menos de 3 ofertas del año, se suman las que no declaran años; con 3 o más, no", () => {
    const few = read("capot", [...offers(2, 4000, 2018, 2018), ...offers(4, 9000)]);
    const many = read("espejo", [...offers(3, 4000, 2018, 2018), ...offers(4, 9000)]);
    const entry = yearOf(grade([full("onix", 1234, { capot: few, espejo: many })], { onix: [2018] }), "onix", 2018);
    expect(partOf(entry, "capot").offers).toBe(6);
    expect(partOf(entry, "espejo")).toMatchObject({ offers: 3, median: 4000 });
  });

  it("página cortada sin ofertas del año: sin dato, y el grupo no se vuelve difícil por eso", () => {
    const cut = read("paragolpe_delantero", offers(50, 6000, 2017, 2020), 300);
    const entry = yearOf(grade([full("onix", 1234, { paragolpe_delantero: cut })], { onix: [2016] }), "onix", 2016);
    expect(partOf(entry, "paragolpe_delantero").state).toBe("sin_dato");
    expect(entry.groups.choque.ease).toBe("facil");
  });

  it("página cortada sin una sola oferta del modelo, para ningún año: no se encontró (BYD Dolphin, 21/12)", () => {
    const entry = yearOf(grade([full("dolphin", 1234, {
      paragolpe_delantero: { key: "paragolpe_delantero", total: 108, read: 50, offers: [] },
      paragolpe_trasero: { key: "paragolpe_trasero", total: 113, read: 50, offers: [] },
    })], { dolphin: [2024] }), "dolphin", 2024);
    expect(partOf(entry, "paragolpe_delantero").state).toBe("sin_oferta");
    expect(entry.groups.choque.ease).toBe("dificil");
  });

  it("dos búsquedas completas sin resultados en choque: difícil", () => {
    const entry = yearOf(grade([full("onix", 1234, {
      paragolpe_trasero: read("paragolpe_trasero", []), capot: read("capot", []),
    })], { onix: [2018] }), "onix", 2018);
    expect(partOf(entry, "capot").state).toBe("sin_oferta");
    expect(entry.groups.choque.ease).toBe("dificil");
    expect(entry.grade.ease).toBe("dificil");
  });

  it("sin el total de Mercado Libre, cero ofertas es sin dato y no 'no se encontró'", () => {
    const entry = yearOf(grade([full("onix", 1234, {
      paragolpe_trasero: read("paragolpe_trasero", [], null), capot: read("capot", [], null),
    })], { onix: [2018] }), "onix", 2018);
    expect(partOf(entry, "capot").state).toBe("sin_dato");
    expect(entry.groups.choque.ease).toBe("facil");
  });

  it("una pieza sin oferta en choque y otra en mecánica no hacen difícil al auto: cada grupo es regular", () => {
    const entry = yearOf(grade([full("onix", 1234, {
      capot: read("capot", []), radiador: read("radiador", []),
    })], { onix: [2018] }), "onix", 2018);
    expect(entry.groups.choque.ease).toBe("regular");
    expect(entry.groups.mecanica.ease).toBe("regular");
    expect(entry.grade.ease).toBe("regular");
  });

  it("un grupo difícil por piezas sin oferta ordena como difícil: el puntaje queda debajo del corte", () => {
    const entry = yearOf(grade([full("onix", 1234, {
      paragolpe_trasero: read("paragolpe_trasero", []), capot: read("capot", []),
    })], { onix: [2018] }), "onix", 2018);
    expect(entry.groups.choque.ease).toBe("dificil");
    expect(entry.groups.choque.easeScore!).toBeLessThan(PARTS_GRADE_POLICY.hardBelow);
    expect(entry.grade.easeRank!).toBeLessThan(PARTS_GRADE_POLICY.hardBelow);
  });

  it("una pieza del golpe típico sin precio deja el golpe en null, nunca una suma parcial", () => {
    const entry = yearOf(grade([full("onix", 1234, { capot: read("capot", offers(1, 4000)) })], { onix: [2018] }), "onix", 2018);
    expect(partOf(entry, "capot").state).toBe("escasa");
    expect(partOf(entry, "capot").median).toBeNull();
    expect(entry.grade.hitUyu).toBeNull();
  });

  it("mecánica con dos piezas con dato: sin calificación de grupo ni total", () => {
    const entry = yearOf(grade([full("onix", 1234, { radiador: null, alternador: null, arranque: null })], { onix: [2018] }), "onix", 2018);
    expect(entry.groups.mecanica.ease).toBeNull();
    expect(entry.groups.mecanica.easeScore).toBeNull();
    expect(entry.grade.ease).toBeNull();
    expect(entry.grade.easeRank).toBeNull();
  });

  it("un registro de la versión 1 no sale", () => {
    const report = grade([record("viejo", [], null), full("onix")], { viejo: [2018], onix: [2018] });
    expect(report.has("viejo")).toBe(false);
    expect(report.has("onix")).toBe(true);
  });

  it("mantenimiento lleva el índice viejo del asesor, sin calificación de facilidad", () => {
    const entry = yearOf(grade([full("onix")], { onix: [2018] }, { onix: 1.23 }), "onix", 2018);
    expect(entry.groups.mantenimiento).toMatchObject({ ease: null, costIndex: 1.23 });
  });

  it("costo: contra la mediana de los demás modelo-año; el doble es caro, igual es promedio", () => {
    const records = ["a", "b", "c", "d", "e"].map(slug => full(slug, 1000));
    records.push(full("caro", 2000));
    const report = grade(records, Object.fromEntries(records.map(r => [r.marketSlug, [2018]])));
    const pricey = yearOf(report, "caro", 2018);
    expect(pricey.groups.choque.costIndex).toBe(2);
    expect(pricey.groups.choque.cost).toBe("caro");
    expect(yearOf(report, "a", 2018).groups.choque.cost).toBe("promedio");
    expect(pricey.grade.cost).toBe("caro");
    expect(PARTS_GRADE_POLICY.pricyFrom).toBeLessThan(2);
  });

  it("sólo los años con avisos", () => {
    const report = grade([full("onix")], { onix: [2016, 2019] });
    expect(report.get("onix")!.years.map(entry => entry.year)).toEqual([2016, 2019]);
  });
});

describe("autos eléctricos (BYD Dolphin, muestra del 21/12/2026)", () => {
  const NOT_IN_AN_EV: PublicCarPartKey[] = ["tapa_cilindro", "radiador", "alternador", "arranque", "bomba_agua", "filtro_aceite", "embrague", "distribucion"];

  it("un eléctrico no se califica en mecánica ni lista piezas que no tiene; el total sale del choque", () => {
    const missing = Object.fromEntries(NOT_IN_AN_EV.map(key => [key, read(key, [])]));
    const report = gradeModelYears([full("dolphin", 1234, missing)], new Map([["dolphin", [2018]]]), new Map(), PARTS_GRADE_POLICY, new Set(["dolphin"]));
    const entry = yearOf(report, "dolphin", 2018);
    expect(entry.groups.mecanica).toEqual({ ease: null, easeScore: null, cost: null, costIndex: null });
    expect(entry.parts.map(part => part.key)).not.toContain("radiador");
    expect(entry.parts.map(part => part.key)).not.toContain("embrague");
    expect(entry.grade.ease).toBe("facil");
    expect(entry.grade.easeRank).toBe(1);
  });

  it("es eléctrico el modelo cuyos avisos con combustible conocido son eléctricos en su mayoría", () => {
    const set = electricModels([
      { marketSlug: "byd-dolphin", fuel: "electrico" }, { marketSlug: "byd-dolphin", fuel: "electrico" },
      { marketSlug: "byd-dolphin", fuel: null }, { marketSlug: "toyota-corolla", fuel: "hibrido" },
      { marketSlug: "renault-kwid", fuel: "electrico" }, { marketSlug: "renault-kwid", fuel: "nafta" }, { marketSlug: "renault-kwid", fuel: "nafta" },
    ]);
    expect([...set]).toEqual(["byd-dolphin"]);
  });
});

describe("años que sólo se venden 0 km", () => {
  const years = new Map([["onix", [2018]], ["cruze", [2018]]]);
  const records = [full("onix", 1_000), full("cruze", 2_000), full("recien-llegado", 9_000)];
  const run = (fresh: Map<string, number[]>) => gradeModelYears(records, years, new Map(), undefined, undefined, fresh);

  it("se califican con la misma vara, también en un modelo sin ningún usado", () => {
    const report = run(new Map([["onix", [2019, 2018]], ["recien-llegado", [2019]]]));
    expect(report.get("onix")!.years.map(entry => entry.year)).toEqual([2018, 2019]);
    expect(yearOf(report, "recien-llegado", 2019).grade.ease).toBe("facil");
  });
  it("no mueven la nota de los usados", () => {
    const before = run(new Map());
    const after = run(new Map([["onix", [2019, 2020]], ["recien-llegado", [2019, 2020]]]));
    for (const slug of ["onix", "cruze"]) expect(yearOf(after, slug, 2018)).toEqual(yearOf(before, slug, 2018));
  });
});
