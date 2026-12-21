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
 * `soft`: los números de OTROS modelos de la marca ("2008" y "3008" para un 208): no valen como año
 * sueltos ni unidos por un espacio ("208 2008 2013-2019"), sí unidos por un guion o una barra
 * ("3008 2008-2016").
 *
 * Un título puede declarar varios rangos o una lista ("2009 2010 2011 2012", "2017/2018/2019",
 * "G5 2009-2012 G6 2013-2016"): vale de punta a punta, porque quedarse con el primero excluiría
 * años que el vendedor sí escribió.
 */
export function partYearRange(
  title: string, maxYear: number, ignore: readonly string[] = [], soft: readonly string[] = [],
): PartYearRange | null {
  let text = ` ${fold(title)} `
    .replace(/\d+[.,]\d+[a-z]*/g, " ")
    .replace(/\bg\d+\b/g, " ");
  for (const word of ignore) {
    if (/^\d+$/.test(word)) text = text.replace(new RegExp(`\\b${word}\\b`, "g"), " ");
  }
  const softSet = new Set(soft.filter(word => /^\d+$/.test(word)));

  const tokens = [...text.matchAll(/\b(\d{4}|\d{2})\b/g)].map(match => ({
    text: match[1]!, start: match.index!, end: match.index! + match[1]!.length, soft: softSet.has(match[1]!),
  }));

  // Dos años unidos: "2013...2016", "2017-2020", "2009/2023", "96/00", "17-17", "2017 a 2019",
  // "1997-99", "2009 -13", "09 al 13" y, como lo escriben algunas casas, "Onix 13 16".
  const pairOf = (left: (typeof tokens)[number], right: (typeof tokens)[number]): PartYearRange | null => {
    const between = text.slice(left.end, right.start);
    const explicit = /^\s*(?:-|\/|\.{2,})\s*$/.test(between) || /^\s+al?\s+$/.test(between);
    const spaced = /^\s+$/.test(between);
    if (!explicit && !(spaced && !left.soft && !right.soft)) return null;
    const from = fullYear(left.text, maxYear);
    let to: number | null;
    if (left.text.length === 4 && right.text.length === 2 && from !== null) {
      // "1997-99", "2009/12": el siglo es el del primero; "1998-02" cruza al siguiente.
      to = Math.floor(from / 100) * 100 + Number(right.text);
      if (to < from) to += 100;
    } else {
      to = left.text.length === 2 && right.text.length === 4 ? null : fullYear(right.text, maxYear);
    }
    return from !== null && to !== null && from <= to && to <= maxYear && to - from <= 30 ? { from, to } : null;
  };

  const ranges: PartYearRange[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    const next = tokens[index + 1];
    const pair = next ? pairOf(token, next) : null;
    if (pair) {
      ranges.push(pair);
      index += 1;
      continue;
    }
    // Suelto sólo vale un año de cuatro cifras que no sea el número de otro modelo.
    if (token.soft || token.text.length !== 4) continue;
    const year = fullYear(token.text, maxYear);
    if (year === null) continue;
    const before = text.slice(0, token.start);
    const after = text.slice(token.end);
    if (/\bhasta\s*$/.test(before)) ranges.push({ from: null, to: year });
    else if (/\bdesde\s*$/.test(before) || /^\s*(?:\/\s*)?(?:\.{2,}|\+|>|-(?!\s*\d)|en adelante\b)/.test(after)) {
      ranges.push({ from: year, to: null });
    } else ranges.push({ from: year, to: year });
  }
  if (!ranges.length) return null;

  const froms = ranges.map(range => range.from);
  const tos = ranges.map(range => range.to);
  return {
    from: froms.includes(null) ? null : Math.min(...(froms as number[])),
    to: tos.includes(null) ? null : Math.max(...(tos as number[])),
  };
}

/** Si un rango sirve para un año; null si el título no declaró años. */
export function rangeCovers(range: PartYearRange | null, year: number): boolean | null {
  if (!range) return null;
  if (range.from !== null && year < range.from) return false;
  if (range.to !== null && year > range.to) return false;
  return true;
}
