// What a parameter accepts, read from the words of its hint in registry.ts: the same line tells the model
// what to write and the tool what to check. The site drops in silence a value it cannot read ("Toyota",
// "20.000", "60 m2") and answers for everything, so each one is written here as the route wants it, or refused.

import { fold, slugify } from "../format.js";
import { DEPARTMENTS } from "../register/departments.js";
import { plain } from "./echo.js";

/** Undefined for a value that does not fit. */
type Reader = (value: string) => string | undefined;

/** "$ 20.000", "80 mil", "60 m2", "120000 km" → its digits. */
const AMOUNT = /^(?:u\$s|us\$|usd|uyu|\$u?)?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(mil|k)?\s*(?:usd|uyu|dolares|pesos|m2|m²|metros?|mts?|m|kms?|kilometros|cc|anos?|dormitorios?|banos?|personas?)?$/;
const amount =
  (min = 0, max = Infinity): Reader =>
  (value) => {
    const [, digits, thousands] = AMOUNT.exec(fold(value).trim()) ?? [];
    const number = digits ? Number(digits.replace(/[.,]/g, "")) * (thousands ? 1000 : 1) : NaN;
    return number >= min && number <= max ? String(number) : undefined;
  };
/** "número 1 a 9: …" → [1, 9]. */
const rangeOf = (hint: string): number[] => /^número (\d+) a (\d+)/.exec(hint)?.slice(1).map(Number) ?? [];
const oneOf =
  (options: readonly string[]): Reader =>
  (value) =>
    options.find((option) => plain(option) === plain(value));
/** "a, b": every one has to fit. */
const each =
  (read: Reader): Reader =>
  (value) => {
    const items = value.split(",").filter((item) => item.trim()).map((item) => read(item.trim()));
    return items.length && items.every(Boolean) ? items.join(",") : undefined;
  };
const matching =
  (shape: RegExp): Reader =>
  (value) =>
    shape.test(value) ? value : undefined;
const slug: Reader = (value) => slugify(value) || undefined;
/** A model of car goes with its brand: "corolla" alone finds nothing. */
const model: Reader = (value) => matching(/-/)(slugify(value));
const flag: Reader = (value) => (/^(1|si|true)$/.test(fold(value)) ? "1" : undefined);
const currency: Reader = (value) => matching(/^[A-Z]{3}$/)(value.toUpperCase());

/** The kinds, by how the hint starts. The first that fits is used. */
const KINDS: readonly (readonly [RegExp, (rest: string, hint: string) => Reader])[] = [
  [/^(?=[\w-]+( \| [\w-]+)+$)/, (rest) => oneOf(rest.split(" | "))],
  [/^nombre del departamento$/, () => oneOf(DEPARTMENTS)],
  [/^departamento con guiones/, () => (value) => slug(oneOf(DEPARTMENTS)(value) ?? "")],
  [/^con guiones y con la marca/, () => model],
  [/^varios con guiones y con la marca/, () => each(model)],
  [/^con guiones/, () => slug],
  [/^(?:varios|hasta tres) de: /, (rest) => each(oneOf(rest.split(", ")))],
  [/^número/, (_, hint) => amount(...rangeOf(hint))],
  [/^año/, () => matching(/^(19|20)\d{2}$/)],
  [/^coordenada/, () => matching(/^-?\d{1,3}(\.\d+)?$/)],
  [/^1( si|$)/, () => flag],
  [/^moneda/, () => currency],
  [/^AAAA-MM-DD/, () => matching(/^\d{4}-\d{2}-\d{2}$/)],
  [/^AAAA-MM/, () => matching(/^\d{4}-\d{2}$/)],
];
/** Free text and the names that another answer gives: they go as they came. */
export const AS_IT_COMES = /^texto|(como l[oa] da |del (enlace|aviso))/;

/** The value as the route wants it. Undefined when it does not fit what the hint asks for. */
export function paramValue(value: string, hint: string): string | undefined {
  for (const [start, reader] of KINDS) if (start.test(hint)) return reader(hint.replace(start, ""), hint)(value);
  return value;
}
export const hasKind = (hint: string): boolean => KINDS.some(([start]) => start.test(hint));

/** The closed list of a hint, to show it whole when a value is not in it. */
export const optionsText = (hint: string): string => (/^(nombre del departamento|departamento con)/.test(hint) ? DEPARTMENTS.join(" | ") : hint);
