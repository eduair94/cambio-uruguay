// Para qué años sirve un repuesto, leído de su título en Mercado Libre: "Paragolpe Onix 2013...2016",
// "Onix 17-17", "Gol 1.6 G5 G6 2009/2023", "Gol 1.9d Hasta 2008". Con esto la calificación de
// repuestos (./repuestosGrade.ts) cuenta para un Onix 2018 sólo lo que le sirve a un 2018.
//
// Precisión sobre recall: un número que no es seguro que sea un año no excluye nada. Las cilindradas
// ("1.6", "1.9d"), los códigos de generación ("G5") y los números que son el MODELO ("Peugeot 2008")
// se borran antes de buscar años; un título sin años devuelve null y vale para cualquier año.
import { fold } from "./normalize";

export interface PartYearRange {
  from: number | null;
  to: number | null;
}

const MIN_YEAR = 1970;

function fullYear(text: string, maxYear: number): number | null {
  const value = Number(text);
  if (!Number.isInteger(value)) return null;
  if (text.length === 4) return value >= MIN_YEAR && value <= maxYear ? value : null;
  if (text.length === 2) return value <= maxYear % 100 ? 2000 + value : 1900 + value;
  return null;
}

/**
 * El rango de años que declara el título, o null si no declara ninguno.
 * `ignore`: palabras del modelo que son números ("2008" del Peugeot 2008), para no leerlas como año.
 */
export function partYearRange(title: string, maxYear: number, ignore: readonly string[] = []): PartYearRange | null {
  let text = ` ${fold(title)} `
    .replace(/\d+[.,]\d+[a-z]*/g, " ")
    .replace(/\bg\d+\b/g, " ");
  for (const word of ignore) {
    if (/^\d+$/.test(word)) text = text.replace(new RegExp(`\\b${word}\\b`, "g"), " ");
  }

  // Dos años unidos: "2013...2016", "2017-2020", "2009/2023", "96/00", "17-17", "2017 a 2019",
  // "1997-99", "2009 -13", "09 al 13" y, como lo escriben algunas casas, "Onix 13 16".
  for (const pair of text.matchAll(/\b(\d{4}|\d{2})(?:\s*(?:-|\/|\.{2,})\s*|\s+(?:al?\s+)?)(\d{4}|\d{2})\b/g)) {
    const [, left, right] = pair as unknown as [string, string, string];
    const from = fullYear(left, maxYear);
    let to: number | null;
    if (left.length === 4 && right.length === 2 && from !== null) {
      // "1997-99", "2009/12": el siglo es el del primero; "1998-02" cruza al siguiente.
      to = Math.floor(from / 100) * 100 + Number(right);
      if (to < from) to += 100;
    } else {
      to = left.length === 2 && right.length === 4 ? null : fullYear(right, maxYear);
    }
    if (from !== null && to !== null && from <= to && to <= maxYear && to - from <= 30) return { from, to };
  }

  const years = [...text.matchAll(/\b(\d{4})\b/g)]
    .map(match => ({ year: fullYear(match[1]!, maxYear), index: match.index! }))
    .filter((item): item is { year: number; index: number } => item.year !== null);
  if (!years.length) return null;

  const first = years[0]!;
  const before = text.slice(0, first.index);
  const after = text.slice(first.index + 4);
  if (/\bhasta\s*$/.test(before)) return { from: null, to: first.year };
  if (/\bdesde\s*$/.test(before) || /^\s*(?:\/\s*)?(?:\.{2,}|\+|>|-(?!\s*\d)|en adelante\b)/.test(after)) {
    return { from: first.year, to: null };
  }
  const values = years.map(item => item.year);
  return { from: Math.min(...values), to: Math.max(...values) };
}

/** Si un rango sirve para un año; null si el título no declaró años. */
export function rangeCovers(range: PartYearRange | null, year: number): boolean | null {
  if (!range) return null;
  if (range.from !== null && year < range.from) return false;
  if (range.to !== null && year > range.to) return false;
  return true;
}
