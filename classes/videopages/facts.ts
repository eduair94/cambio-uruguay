// Lo que un resumen no puede inventar: números, nombres y frases. Todo se compara contra lo que dice el video.
import { fold as plain } from "../autos/normalize";

const UNITS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21,
  veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
  veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
  doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500,
  quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800,
  novecientos: 900, novecientas: 900,
};
const SCALES: Record<string, number> = { mil: 1_000, millon: 1_000_000, millones: 1_000_000 };

/** «40.000», «40,5» y «1.234,5» a la uruguaya; «40.5» y «1,234» como los escribe un subtítulo automático. */
function readings(token: string): number[] {
  const values = new Set<number>();
  const add = (text: string): void => {
    const value = Number(text);
    if (text && Number.isFinite(value)) values.add(value);
  };
  add(token.replace(/\./g, "").replace(",", "."));
  add(token.replace(/,/g, "").replace(/\.(?=\d{3}(?:\D|$))/g, ""));
  add(token.replace(/,/g, ""));
  return [...values];
}

interface Token {
  /** Lo que puede valer; vacío si no es un número. */
  values: number[];
  scale: number;
  digits: boolean;
  joins: boolean;
}

const tokens = (text: string): Token[] =>
  (plain(text).match(/\d+(?:[.,]\d+)*|[a-zñ]+/g) ?? []).map(word => ({
    values: /^\d/.test(word) ? readings(word) : word in UNITS ? [UNITS[word]!] : [],
    scale: SCALES[word] ?? 0,
    digits: /^\d/.test(word),
    joins: word === "y" || word === "de" || word === "con",
  }));

/** «Un metro y medio» es 1,5 y «dos millones y medio», 2.500.000: la mitad es de lo último que se nombró. */
function halves(text: string): number[] {
  return [...plain(text).matchAll(/(\d+(?:[.,]\d+)*|[a-zñ]+)(?:\s+([a-zñ]+))?\s+y\s+medi[oa]\b/g)].flatMap(([, amount, unit]) => {
    const scale = SCALES[unit ?? ""] ?? 1;
    const values = /^\d/.test(amount!) ? readings(amount!) : amount! in UNITS ? [UNITS[amount!]!] : [];
    return values.map(value => (value + 0.5) * scale);
  });
}

/** «Ocho coma cinco», «treinta y nueve coma veinte» y «3 punto 5»: el decimal dicho con su nombre. */
function spokenDecimals(text: string): number[] {
  const amount = (words: string): number =>
    words.split(/\s+/).reduce((total, word) => total + (/^\d+$/.test(word) ? Number(word) : word === "y" ? 0 : UNITS[word] ?? NaN), 0);
  const part = "\\d+|[a-zñ]+(?:\\s+y\\s+[a-zñ]+)?";
  return [...plain(text).matchAll(new RegExp(`(${part})\\s+(?:coma|punto)\\s+(\\d+|[a-zñ]+)(?:\\s+y\\s+([a-zñ]+))?`, "g"))].flatMap(([, whole, tenth, unit]) => {
    const tail = amount(tenth!) + (amount(tenth!) >= 30 && unit ? UNITS[unit] ?? 0 : 0);
    const value = Number(`${amount(whole!)}.${tail}`);
    return Number.isFinite(value) ? [value] : [];
  });
}

/** Todos los números que dice un texto, en cifras o en palabras: «40 mil», «cuarenta mil» y «40.000» son 40000. */
export function numbersIn(text: string): Set<number> {
  const found = new Set<number>([...halves(text), ...spokenDecimals(text)]);
  const list = tokens(text);
  for (let start = 0; start < list.length; start++) {
    const first = list[start]!;
    if (!first.values.length && !first.scale) continue;
    for (const value of first.values.length ? first.values : [1]) {
      let group = value;
      let total = 0;
      if (first.values.length) found.add(value);
      else group = 0;
      let end = start;
      if (!first.values.length) {
        total = first.scale;
        found.add(total);
      }
      // «dos mil quinientos treinta y cinco»: cada pedazo que se completa también vale como número.
      for (let next = end + 1; next < Math.min(list.length, start + 9); next++) {
        const token = list[next]!;
        if (token.scale) {
          total = total >= token.scale || !total ? total + (group || 1) * token.scale : (total + group) * token.scale;
          group = 0;
          found.add(total);
        } else if (token.values.length && (!token.digits || group === 0)) {
          group += token.values[0]!;
          found.add(total + group);
        } else if (!token.joins) break;
        end = next;
      }
    }
  }
  return found;
}

/** Los números escritos en cifras en `text` que `source` no dice. */
export function numbersMissing(text: string, source: string | ReadonlySet<number>): string[] {
  const said = typeof source === "string" ? numbersIn(source) : source;
  const missing: string[] = [];
  for (const match of plain(text).matchAll(/(\d+(?:[.,]\d+)*)(?:\s+(mil(?!l)|millones|millon)\b)?/g)) {
    const scale = match[2] ? SCALES[match[2]]! : 1;
    const values = readings(match[1]!).map(value => value * scale);
    // «En el 96» es 1996. «En el 25» no se completa: veinticinco se dice de mil cosas.
    const spoken = /^19[3-9]\d$/.test(match[1]!) ? [Number(match[1]) - 1_900] : [];
    if (![...values, ...spoken].some(value => said.has(value))) missing.push(match[0].trim());
  }
  return missing;
}

const wordsOf = (text: string): string[] => plain(text).match(/[a-z0-9ñ]+/g) ?? [];

/** Monedas y unidades que se escriben con mayúscula: no son un nombre. */
const SYMBOLS = new Set(["us", "usd", "uyu", "ui", "ur", "iva", "eeuu", "km"]);

/** «Amalfitana» sale de «Amalfi» y «Uruguaya» de «Uruguay»: comparten el comienzo. */
function sameRoot(name: string, word: string): boolean {
  let shared = 0;
  while (shared < name.length && name[shared] === word[shared]) shared++;
  return shared >= Math.max(4, Math.ceil(name.length * 0.6)) && Math.abs(name.length - word.length) <= 4;
}

/** Nombres propios que el video no nombra, sin contar la palabra que abre la oración. */
export function namesMissing(text: string, source: string): string[] {
  const said = new Set(wordsOf(source));
  const missing: string[] = [];
  for (const sentence of text.split(/(?<=[.!?:;])\s+|["«»“”¿¡(]/)) {
    for (const match of sentence.trim().matchAll(/(?<=[\p{L}\p{N},)]\s)\p{Lu}[\p{L}\p{N}]+/gu)) {
      const name = plain(match[0]);
      if (SYMBOLS.has(name) || said.has(name) || [...said].some(word => sameRoot(name, word))) continue;
      missing.push(match[0]);
    }
  }
  return missing;
}

/** ¿Repite `length` palabras seguidas de lo que dice el video? Un resumen se escribe con palabras propias. */
export function copiesRun(text: string, source: string, length = 12): boolean {
  const words = wordsOf(text);
  if (words.length < length) return false;
  const haystack = ` ${wordsOf(source.replace(/\[\d+(?::\d{2}){1,2}\]/g, " ")).join(" ")} `;
  for (let start = 0; start + length <= words.length; start++) {
    if (haystack.includes(` ${words.slice(start, start + length).join(" ")} `)) return true;
  }
  return false;
}
