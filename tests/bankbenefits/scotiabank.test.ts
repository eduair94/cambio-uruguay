import { describe, expect, it } from "vitest";
import { parseScotiabank, scotiabankBenefits, SCOTIABANK_URL } from "../../classes/bankbenefits/scotiabank";
import { SCOTIABANK_HTML } from "./fixture";

describe("la página de beneficios de Scotiabank", () => {
  const records = parseScotiabank(SCOTIABANK_HTML);

  it("lee cada pushBenefit campo por campo, con comillas escapadas, y no la definición de la función", () => {
    expect(records.map((record) => record.titulo)).toEqual(["Tokyo", "Napoleón", "Lucciano's", "Ya Vencido", "Todavía No Empezó", "Jacinto"]);
    expect(records[1]).toMatchObject({ desde: "2026-12-16", hasta: "2027-01-31", localidad: "Punta del Diablo", dias: "custom:Todos los días" });
  });

  it("publica sólo lo vigente hoy", () => {
    const live = scotiabankBenefits(records, "2026-12-18");
    expect(live.map((benefit) => benefit.name)).toEqual(["Tokyo", "Napoleón", "Lucciano's", "Jacinto"]);
    expect(scotiabankBenefits(records, "2027-01-05").map((benefit) => benefit.name)).toContain("Todavía No Empezó");
  });

  it("un «hasta» a siglos de distancia es «sin fecha de fin», no una fecha", () => {
    const [tokyo, napoleon] = scotiabankBenefits(records, "2026-12-18");
    expect(tokyo).toMatchObject({ until: null, from: "2025-06-05", days: "Todos los días", place: "montevideo", sourceUrl: SCOTIABANK_URL });
    expect(tokyo!.cap).toMatchObject({ amount: 1500, kind: "discount" });
    expect(napoleon).toMatchObject({ until: "2027-01-31", days: "Todos los días", place: "Punta del Diablo" });
    expect(napoleon!.cap).toMatchObject({ amount: 10000, kind: "purchase" });
  });

  it("una fecha de fin a más de dos años tampoco se publica como fecha", () => {
    const row = (hasta: string) => ({ titulo: "X", desde: "2026-01-01", hasta, dias: "", departamento: "", localidad: "", legal: "Tope de compra $1.000" });
    const until = (hasta: string) => scotiabankBenefits([row(hasta)], "2026-12-18")[0]!.until;
    expect(until("2030-12-18")).toBeNull();
    expect(until("2028-12-19")).toBeNull();
    expect(until("2028-12-18")).toBe("2028-12-18");
    expect(until("2027-03-31")).toBe("2027-03-31");
  });

  it("sin bases no hay tope, pero la fecha de fin sigue valiendo", () => {
    const lucciano = scotiabankBenefits(records, "2026-12-18").find((benefit) => benefit.name === "Lucciano's")!;
    expect(lucciano).toMatchObject({ cap: null, noCap: false, until: "2026-12-31", days: "Jueves y Domingos" });
  });

  it("una página sin beneficios o con otra forma no inventa nada", () => {
    expect(parseScotiabank("<html><body>Mantenimiento</body></html>")).toEqual([]);
    expect(scotiabankBenefits([{ titulo: "X", desde: "", hasta: "pronto", dias: "", departamento: "", localidad: "", legal: "Tope de compra $1.000" }], "2026-12-18")).toEqual([]);
  });
});
