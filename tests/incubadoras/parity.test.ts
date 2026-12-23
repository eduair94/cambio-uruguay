import { describe, expect, it } from "vitest";
import { WEIGHTS } from "../../classes/incubadoras/rubric";
import { SOURCES } from "../../classes/incubadoras/sources";
import { DIMENSIONS, PATHS, SECTORS } from "../../classes/incubadoras/types";
import {
  IDEA_DIMENSIONS,
  IDEA_PATHS,
  IDEA_SECTORS,
  IDEA_SOURCES,
} from "../../app/utils/ideaEvaluation";

const ids = (terms: readonly { id: string }[]): string[] => terms.map(term => term.id);

// La página publica la rúbrica con la que se calcula el puntaje: si una de las dos cambia sola, la
// página miente sobre cómo puntúa, o recibe un rubro que no sabe nombrar.
describe("la rúbrica de la página es la del job", () => {
  it("los mismos criterios con los mismos pesos, que suman 100", () => {
    expect(Object.fromEntries(IDEA_DIMENSIONS.map(({ id, weight }) => [id, weight]))).toEqual(WEIGHTS);
    expect(ids(IDEA_DIMENSIONS)).toEqual([...DIMENSIONS]);
    expect(IDEA_DIMENSIONS.reduce((sum, { weight }) => sum + weight, 0)).toBe(100);
  });

  it("los mismos rubros, caminos y fuentes", () => {
    expect(ids(IDEA_SECTORS)).toEqual([...SECTORS]);
    expect(ids(IDEA_PATHS)).toEqual([...PATHS]);
    expect(ids(IDEA_SOURCES)).toEqual(SOURCES.map(source => source.id));
  });
});
