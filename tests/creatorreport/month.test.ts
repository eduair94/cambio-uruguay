import { describe, expect, it } from "vitest";
import { dayLabel, monthLabel, monthWindow, previousMonth } from "../../classes/creatorreport/month";

describe("el mes del informe", () => {
  it("el día 2 a las 13:00 UTC informa el mes anterior entero", () => {
    expect(previousMonth(new Date("2026-12-02T13:00:00Z"))).toEqual({
      month: "2026-11",
      startDate: "2026-11-01",
      endDate: "2026-11-30",
    });
  });

  it("decide con la fecha de Montevideo, no con la de UTC", () => {
    // 1/1/2027 a las 02:00 UTC todavía es 31/12/2026 en Montevideo: el mes anterior es noviembre.
    expect(previousMonth(new Date("2027-01-01T02:00:00Z")).month).toBe("2026-11");
    expect(previousMonth(new Date("2027-01-01T04:00:00Z")).month).toBe("2026-12");
  });

  it("cruza el año y respeta febrero bisiesto", () => {
    expect(previousMonth(new Date("2027-01-15T15:00:00Z"))).toEqual({
      month: "2026-12",
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
    expect(monthWindow("2028-02")?.endDate).toBe("2028-02-29");
    expect(monthWindow("2027-02")?.endDate).toBe("2027-02-28");
  });

  it("rechaza un mes mal escrito", () => {
    expect(monthWindow("2026-13")).toBeNull();
    expect(monthWindow("2026-1")).toBeNull();
    expect(monthWindow("noviembre")).toBeNull();
  });

  it("nombra el mes y el día en castellano", () => {
    expect(monthLabel("2026-11")).toBe("noviembre de 2026");
    expect(dayLabel("2026-12-10")).toBe("10 de diciembre de 2026");
  });
});
