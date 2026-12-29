// The days named in the text of a card discount. A copy of app/utils/bankos.ts, which this package
// cannot import: app/tests/unit/mcpDirectories.test.ts checks that both read the same.

const TEXT_DAY: Readonly<Record<string, number>> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  sabados: 6,
  domingo: 7,
  domingos: 7,
};
const DAY_ALT = "lunes|martes|miercoles|jueves|viernes|sabados?|domingos?";
const DAY_RANGE_RE = new RegExp(`\\b(${DAY_ALT})\\s+(?:a|al)\\s+(${DAY_ALT})\\b`, "g");
const DAY_WORD_RE = new RegExp(`\\b(${DAY_ALT})\\b`, "g");
/** Lo que vuelve ambigua la lista de días: todos los días, excepciones, una fecha. */
const DAY_ABSTAIN_RE = new RegExp(
  [
    "\\btodos los dias\\b",
    "\\bcualquier dia\\b",
    "\\b(?:resto|demas|otros) (?:de )?(?:los )?dias\\b",
    "\\b(?:excepto|salvo|menos|no valido|no aplica|no incluye)\\b",
    // «domingo 15 de marzo» es una fecha; «viernes 20%» y «lunes 2x1» no.
    `\\b(?:${DAY_ALT})\\s+\\d{1,2}(?!\\d|\\s*%|x)`,
  ].join("|"),
);

/** The days a benefit's text names as its restriction; null when it names none or cannot be told. */
export function weekdaysNamedIn(text: string | null | undefined): number[] | null {
  if (!text) return null;
  const folded = text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
  if (DAY_ABSTAIN_RE.test(folded)) return null;
  const days = new Set<number>();
  const rest = folded.replace(DAY_RANGE_RE, (_, from: string, to: string) => {
    const a = TEXT_DAY[from]!;
    const b = TEXT_DAY[to]!;
    for (let d = a; ; d = (d % 7) + 1) {
      days.add(d);
      if (d === b) break;
    }
    return " ";
  });
  for (const m of rest.matchAll(DAY_WORD_RE)) days.add(TEXT_DAY[m[1]!]!);
  if (/\bfin(?:es)? de semana\b/.test(rest)) {
    days.add(6);
    days.add(7);
  }
  if (!days.size || days.size === 7) return null;
  return [...days].sort((a, b) => a - b);
}
