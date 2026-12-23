import { describe, expect, it } from "vitest";
import { REVIEWED } from "../../classes/incubadoras/reviewed";
import { claimProblem } from "../../classes/incubadoras/verify";

describe("las investigaciones revisadas", () => {
  const all = Object.entries(REVIEWED.dossiers);

  it("cada dato trae su cita y ninguna cifra que no esté en ella", () => {
    const broken = all.flatMap(([key, { reason, today, facts }]) =>
      [reason, today, ...facts].flatMap(claim => {
        const problem = claim && claimProblem(claim, { people: [], name: "" });
        return problem ? [`${key}: ${problem}`] : [];
      })
    );
    expect(broken).toEqual([]);
  });

  it("hay una por cada idea que se publica", () => {
    const published = Object.entries(REVIEWED.evaluations).filter(([, evaluation]) => !evaluation.outOfScope);
    expect(published.map(([key]) => key).filter(key => !REVIEWED.dossiers[key])).toEqual([]);
  });
});
