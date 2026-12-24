import { describe, expect, it } from "vitest";
import {
  LOAD_FAILURES_TO_STOP, SESSION_OUT_CONFIRMATIONS, createIcRunGuard, sessionStateFromHeader, stopIsFailure,
} from "../../classes/propertycontacts/sessionGuard";

describe("sessionStateFromHeader", () => {
  it("lee la sesión sólo de una cabecera que apareció", () => {
    expect(sessionStateFromHeader("Comprar Alquilar Notificaciones Mi cuenta")).toBe("in");
    expect(sessionStateFromHeader("Comprar Alquilar Eduardo")).toBe("in");
    expect(sessionStateFromHeader("Comprar Alquilar Ingresar")).toBe("out");
  });
  it("una página que no cargó no es una sesión caída (2026-12-23)", () => {
    expect(sessionStateFromHeader("")).toBe("unknown");
    expect(sessionStateFromHeader("  \n ")).toBe("unknown");
  });
});

describe("createIcRunGuard", () => {
  it("66 fichas sin cargar cortan por inalcanzable, nunca por sesión", () => {
    const guard = createIcRunGuard();
    const stops = Array.from({ length: LOAD_FAILURES_TO_STOP }, () => guard.failed());
    expect(stops.at(-1)).toBe("unreachable");
    expect(stops.slice(0, -1).every(stop => stop === null)).toBe(true);
  });
  it("una hidratación colgada no mata la corrida; «Ingresar» en todas, sí", () => {
    const guard = createIcRunGuard();
    expect(guard.loaded("out")).toBeNull();
    expect(guard.loaded("in")).toBeNull();
    for (let i = 1; i < SESSION_OUT_CONFIRMATIONS; i++) expect(guard.loaded("out")).toBeNull();
    // Una ficha que no carga en el medio ni confirma ni desmiente.
    expect(guard.failed()).toBeNull();
    expect(guard.loaded("out")).toBe("session");
  });
  it("una ficha que carga reinicia la cuenta de caídas", () => {
    const guard = createIcRunGuard();
    for (let i = 1; i < LOAD_FAILURES_TO_STOP; i++) guard.failed();
    guard.loaded("in");
    expect(guard.failed()).toBeNull();
  });
});

describe("stopIsFailure", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  it("la sesión caída falla ya; un corte, cuando pasa de seis horas", () => {
    expect(stopIsFailure("session", null, now)).toBe(true);
    expect(stopIsFailure("unreachable", "2026-12-23T11:04:00Z", now)).toBe(false);
    expect(stopIsFailure("unreachable", "2026-12-23T05:04:00Z", now)).toBe(true);
    expect(stopIsFailure(null, null, now)).toBe(false);
  });
});
