import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { readAbTests } from "../../classes/abtests";
import { APOYO_STEPS, apoyoLines, apoyoVerdict, MIN_SHOWN, type ApoyoSnapshot, type ArmCounts, type Step } from "../../classes/apoyo/summary";

const counts = (steps: Partial<Record<Step, number>>, paid = 0): ArmCounts => ({
  steps: { ...(Object.fromEntries(APOYO_STEPS.map((s) => [s, 0])) as Record<Step, number>), ...steps },
  orders: paid,
  paid,
});
const snapshot = (a: ArmCounts, b: ArmCounts, today = "2027-01-10"): ApoyoSnapshot => ({
  today,
  test: { startsOn: "2026-12-30", endsOn: "2027-01-31" },
  arms: { a, b },
});

describe("apoyoVerdict", () => {
  it("espera sin muestra, aunque un brazo vaya ganando", () => {
    const s = snapshot(counts({ visto: 200 }), counts({ visto: 200, apoyar: 60 }, 12));
    expect(apoyoVerdict(s).verdict).toBe("esperar");
  });

  it("decide al cerrar aunque falte muestra", () => {
    const s = snapshot(counts({ visto: 200 }), counts({ visto: 200, apoyar: 60 }), "2027-02-01");
    expect(apoyoVerdict(s).verdict).toBe("b");
  });

  it("los pagos mandan cuando alcanzan", () => {
    const s = snapshot(counts({ visto: MIN_SHOWN, apoyar: 90 }, 1), counts({ visto: MIN_SHOWN, apoyar: 20 }, 14));
    expect(apoyoVerdict(s).verdict).toBe("b");
  });

  it("un brazo que gana en una salida y pierde en la otra no gana", () => {
    const s = snapshot(counts({ visto: MIN_SHOWN, permitido: 90, apoyar: 5 }), counts({ visto: MIN_SHOWN, permitido: 20, apoyar: 60 }));
    expect(apoyoVerdict(s).verdict).toBe("sin diferencia");
  });

  it("una diferencia chica es azar", () => {
    const s = snapshot(counts({ visto: MIN_SHOWN, apoyar: 20 }), counts({ visto: MIN_SHOWN, apoyar: 25 }));
    expect(apoyoVerdict(s).verdict).toBe("sin diferencia");
  });

  it("sin un solo aviso visto no hay ganador", () => {
    expect(apoyoVerdict(snapshot(counts({}), counts({}), "2027-02-01")).verdict).toBe("sin diferencia");
  });
});

describe("apoyoLines", () => {
  it("dice si toca decidir y avisa si el formulario no abre", () => {
    const quiet = apoyoLines(snapshot(counts({ visto: 10, tarjeta: 20 }), counts({ visto: 10 })));
    expect(quiet.at(-1)).toContain("TODAVÍA NO");
    const broken = apoyoLines(snapshot(counts({ tarjeta: 4, "tarjeta-falla": 6 }), counts({})));
    expect(broken.at(-1)).toContain("REVISAR HOY");
  });
});

describe("contratos con el app", () => {
  const app = (file: string) => fs.readFileSync(path.join(__dirname, "..", "..", "app", "utils", file), "utf8");

  it("lee todos los experimentos del registro", () => {
    expect(readAbTests()).toHaveLength(app("abTests.ts").match(/^\s+startsOn: '/gm)?.length ?? 0);
  });

  it("los pasos son los que cuenta el sitio", () => {
    const list = /export const APOYO_STEPS = \[([^\]]+)\]/.exec(app("apoyo.ts"))?.[1] ?? "";
    expect([...list.matchAll(/'([a-z-]+)'/g)].map((m) => m[1])).toEqual([...APOYO_STEPS]);
  });
});
