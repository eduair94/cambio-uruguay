import { describe, expect, it } from "vitest";
import { audienceLines, audienceSignals, type AudienceSnapshot } from "../../classes/audience/summary";

const base = (): AudienceSnapshot => ({
  asOf: "2026-12-10T12:00:00.000Z",
  users: {
    total: 40,
    withEmail: 30,
    new7: 4,
    new30: 12,
    byMonth: ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map((month, i) => ({ month, count: i + 1 })),
  },
  activation: {
    activated: 10,
    byFeature: [
      { feature: "alerta de cotización", users: 4 },
      { feature: "aporte", users: 0 },
      { feature: "alerta de directorio", users: 6 },
    ],
  },
  lists: {
    newsletter: { confirmed: 0, pending: 3 },
    topics: { confirmed: 9, pending: 12 },
    guestRateAlerts: { confirmed: 0, pending: 0 },
    marketing: { confirmed: 0, pending: 0 },
  },
  contributions: {
    ordersLast30: 2,
    guestOrdersLast30: 1,
    approvedLast30: 0,
    approvedTotal: 0,
    donors: 0,
    activeAdFree: 0,
    expiringIn30: 0,
  },
});

describe("audienceLines", () => {
  it("resume cuentas, activación, listas y aportes sin ningún monto", () => {
    const text = audienceLines(base()).join("\n");
    expect(text).toContain("Cuentas: 40 (con correo 30)");
    expect(text).toContain("Activadas (al menos una acción real después de entrar): 10 de 40 (25 %)");
    // Sólo las funciones que alguien usó, de la más usada a la menos.
    expect(text).toContain("Por función: alerta de directorio 6, alerta de cotización 4.");
    expect(text).toContain("Avisos por tema: 9 confirmados, 12 sin confirmar (confirma el 43 %)");
    expect(text).toContain("Alertas de cotización sin cuenta: 0 confirmados, 0 sin confirmar (nadie se anotó)");
    expect(text).not.toMatch(/\$|US\$|UYU|USD/);
  });

  it("muestra sólo los últimos seis meses de altas", () => {
    const months = audienceLines(base()).find((line) => line.startsWith("- Altas por mes"));
    expect(months).toBe("- Altas por mes: 2026-06: 2 · 2026-07: 3 · 2026-08: 4 · 2026-09: 5 · 2026-10: 6 · 2026-11: 7.");
  });
});

describe("audienceSignals", () => {
  it("señala la confirmación baja, el newsletter vacío, la activación y los pagos cortados", () => {
    const signals = audienceSignals(base()).join("\n");
    expect(signals).toContain("no confirma el correo");
    expect(signals).toContain("El newsletter no tiene suscriptores confirmados");
    expect(signals).toContain("La mayoría de las cuentas no hace nada");
    expect(signals).toContain("2 pagos iniciados en 30 días no terminaron");
    expect(signals).not.toContain("vencen en 30 días");
  });

  it("no inventa señales cuando todo está sano", () => {
    const s = base();
    s.activation.activated = 30;
    s.lists = {
      newsletter: { confirmed: 50, pending: 2 },
      topics: { confirmed: 20, pending: 1 },
      guestRateAlerts: { confirmed: 5, pending: 0 },
      marketing: { confirmed: 4, pending: 1 },
    };
    s.contributions.ordersLast30 = 3;
    s.contributions.approvedLast30 = 3;
    expect(audienceSignals(s)).toEqual([]);
  });

  it("avisa de los aportes que vencen pronto", () => {
    const s = base();
    s.contributions.expiringIn30 = 2;
    expect(audienceSignals(s).join("\n")).toContain("2 aportes vencen en 30 días");
  });
});
