import { describe, expect, it } from "vitest";
import {
  CALL_DEPARTMENTS,
  CALL_QUOTAS,
  CALL_STUDIES,
} from "../../app/utils/publicCalls";
import { DEPARTMENTS, QUOTAS, STUDY_LEVELS } from "../../classes/llamados/types";

// El job escribe estos valores y el app los traduce a rótulos y filtros. Uno que falte de un lado no
// rompe nada: el llamado deja de aparecer en un filtro, sin aviso.
describe("términos de los llamados, job contra app", () => {
  it("estudios, en el mismo orden", () => {
    expect(CALL_STUDIES.map((term) => term.id)).toEqual([...STUDY_LEVELS]);
  });
  it("departamentos", () => {
    expect([...CALL_DEPARTMENTS]).toEqual([...DEPARTMENTS]);
  });
  it("cupos", () => {
    expect(CALL_QUOTAS.map((term) => term.id)).toEqual([...QUOTAS]);
  });
});
