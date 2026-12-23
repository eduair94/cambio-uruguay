import { describe, expect, it } from "vitest";
import { evaluationProblems } from "../../classes/incubadoras/evaluate";
import { REVIEWED } from "../../classes/incubadoras/reviewed";
import { TRY_NOW_SCORE, WEIGHTS, pathOf, scoreOf } from "../../classes/incubadoras/rubric";
import { DIMENSIONS, type Evaluation, type Scores } from "../../classes/incubadoras/types";

const scores = (demanda: number, ia: number, espacio: number, capital: number, permisos: number): Scores =>
  ({ demanda, ia, espacio, capital, permisos }) as Scores;

const evaluation = (over: Partial<Evaluation> = {}): Evaluation => ({
  sector: "agro",
  outOfScope: false,
  momentPassed: false,
  scores: scores(2, 3, 2, 3, 2),
  idea: "Kits para plantar en casa.",
  payer: "Quien tiene balcón.",
  whyNow: "La IA contesta dudas por foto.",
  firstVersion: "Un kit y un chat.",
  hardPart: "El reparto.",
  cheapTest: "Vender veinte por adelantado.",
  ...over,
});

describe("la rúbrica", () => {
  it("los pesos suman 100", () => {
    expect(DIMENSIONS.reduce((sum, id) => sum + WEIGHTS[id], 0)).toBe(100);
  });

  it("el puntaje va de 0 a 100", () => {
    expect(scoreOf(scores(0, 0, 0, 0, 0))).toBe(0);
    expect(scoreOf(scores(3, 3, 3, 3, 3))).toBe(100);
  });

  it("el camino mira primero lo que frena", () => {
    expect(pathOf({ momentPassed: true, scores: scores(3, 3, 3, 3, 3) })).toBe("paso");
    expect(pathOf({ momentPassed: false, scores: scores(3, 3, 3, 1, 3) })).toBe("invertir");
    expect(pathOf({ momentPassed: false, scores: scores(3, 3, 3, 3, 0) })).toBe("invertir");
    const tryNow = scores(2, 3, 2, 3, 2);
    expect(scoreOf(tryNow)).toBeGreaterThanOrEqual(TRY_NOW_SCORE);
    expect(pathOf({ momentPassed: false, scores: tryNow })).toBe("probar");
    expect(pathOf({ momentPassed: false, scores: scores(1, 3, 1, 3, 2) })).toBe("vender");
  });
});

describe("lo que una evaluación no puede decir", () => {
  it.each([
    ["un monto", { whyNow: "Cuesta US$ 500 por mes." }, "whyNow trae un monto"],
    ["un porcentaje", { payer: "El 30 % de los tambos." }, "payer trae un monto"],
    ["que fracasó", { hardPart: "El equipo fracasó en vender." }, "hardPart habla de fracaso"],
    ["el nombre de una persona", { idea: "La app de Ana Prueba." }, "idea nombra a una persona"],
    ["un texto vacío", { cheapTest: " " }, "cheapTest vacío"],
    ["un texto largo", { idea: "a".repeat(400) }, "idea tiene 400 caracteres"],
    ["una nota fuera de escala", { scores: scores(2, 5, 2, 3, 2) }, "nota inválida: ia"],
  ])("%s", (_, over, problem) => {
    expect(evaluationProblems(evaluation(over as Partial<Evaluation>), ["Ana Prueba"]).join()).toContain(problem);
  });

  it("nombrar una moneda sin cifra está bien", () => {
    expect(evaluationProblems(evaluation({ idea: "Cobrar en dólares con un QR." }), [])).toEqual([]);
  });

  it("la tanda revisada cumple las mismas reglas", () => {
    const broken = Object.entries(REVIEWED.evaluations)
      .map(([key, item]) => ({ key, problems: evaluationProblems(item, []) }))
      .filter(row => row.problems.length);
    expect(Object.keys(REVIEWED.evaluations).length).toBeGreaterThan(80);
    expect(broken).toEqual([]);
  });
});
