import { describe, expect, it } from "vitest";
import { benefitsDue, crossReason } from "../../classes/discountsync/plan";

const now = new Date("2026-12-22T14:46:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const same = { generatedAt: hoursAgo(6), tenguiChanged: false, bankosChangedAt: hoursAgo(30), now };

describe("cuándo se rehace el cruce", () => {
  it("nada cambió y la lectura es reciente: no se vuelven a pedir las páginas de los emisores", () => {
    expect(crossReason(same)).toBeNull();
  });
  it("Tengui publicó otra versión: en el acto, aunque el cruce tenga una hora", () => {
    expect(crossReason({ ...same, generatedAt: hoursAgo(1), tenguiChanged: true })).toMatch(/Tengui/);
  });
  it("un emisor puede dar de baja sin que ninguna app cambie: se relee a las 11 h", () => {
    expect(crossReason({ ...same, generatedAt: hoursAgo(10.9) })).toBeNull();
    expect(crossReason({ ...same, generatedAt: hoursAgo(12) })).toMatch(/12 h/);
  });
  it("un cambio sólo de Bankos espera cuatro horas", () => {
    expect(crossReason({ ...same, generatedAt: hoursAgo(3), bankosChangedAt: hoursAgo(1) })).toBeNull();
    expect(crossReason({ ...same, generatedAt: hoursAgo(4), bankosChangedAt: hoursAgo(1) })).toMatch(/Bankos/);
  });
  it("sin cruce publicado se arma", () => {
    expect(crossReason({ ...same, generatedAt: null })).toMatch(/ningún cruce/);
  });
});

describe("topes y vigencias", () => {
  it("manda el banco leído hace más tiempo", () => {
    expect(benefitsDue([], now)).toBe(true);
    expect(benefitsDue([hoursAgo(2).toISOString()], now)).toBe(false);
    expect(benefitsDue([hoursAgo(2).toISOString(), hoursAgo(20).toISOString()], now)).toBe(true);
    expect(benefitsDue(["no es una fecha"], now)).toBe(true);
  });
});
