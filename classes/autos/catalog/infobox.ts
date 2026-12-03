// Las medidas de cada generación, leídas del `Infobox automobile` de Wikipedia en inglés.
//
// Sólo funciones puras sobre el wikitexto: quien baja los artículos y escribe la tabla es
// scripts/oneoff/car_reference.ts, a mano, y el resultado queda versionado en
// ./dimensionReference.ts. Las medidas de un auto que ya salió no cambian: no hace falta un job.
import type { CarBodyType } from "../bodyType";

export interface InfoboxMeasure {
  min: number;
  max: number;
  /** Las carrocerías que nombra ESE renglón ("4,230 mm (sedan)"); vacío si no nombra ninguna. */
  bodies: CarBodyType[];
}
export interface InfoboxGeneration {
  article: string;
  from: number;
  to: number;
  /** Las carrocerías que declara la generación entera (`body_style`). */
  bodies: CarBodyType[];
  length: InfoboxMeasure[];
  width: InfoboxMeasure[];
  height: InfoboxMeasure[];
  wheelbase: InfoboxMeasure[];
}
export interface ReferenceMeasures {
  lengthMm: number;
  widthMm: number | null;
  heightMm: number;
  wheelbaseMm: number | null;
  article: string;
}

/** "2019–present": todavía se fabrica. */
export const STILL_MADE = 2100;

const BODIES: Array<[RegExp, CarBodyType]> = [
  [/pick-?up|coup[eé] utility|\bute\b|\bcab\b/i, "pickup"],
  [/notchback|sedan|saloon/i, "sedan"],
  [/hatch|liftback|[35]-door(?! (?:wagon|estate|suv))/i, "hatchback"],
  [/estate|wagon|touring|avant|variant|tourer/i, "rural"],
  [/coup[eé](?! utility)/i, "coupe"],
  [/convertible|cabrio|roadster/i, "cabriolet"],
  [/suv|crossover/i, "suv"],
  [/\bvan\b/i, "furgon"],
  [/mpv|minivan/i, "monovolumen"],
];
const bodiesOf = (text: string): CarBodyType[] => BODIES.filter(([pattern]) => pattern.test(text)).map(([, body]) => body);

const withoutNotes = (text: string): string =>
  text.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "");
/** [[Artículo|texto]] → texto, y sin las comillas de negrita. */
const plain = (text: string): string => text.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "");

/** Los parámetros de cada infobox de auto del artículo, en orden. */
export function readInfoboxes(wikitext: string): Array<Record<string, string>> {
  const text = withoutNotes(wikitext);
  const boxes: Array<Record<string, string>> = [];
  for (const start of text.matchAll(/\{\{\s*Infobox (?:automobile|electric vehicle)/gi)) {
    const params: string[] = [];
    let depth = 0;
    let current = "";
    for (let i = start.index; i < text.length; i++) {
      const pair = text.slice(i, i + 2);
      if (pair === "{{" || pair === "[[") depth++;
      else if (pair === "}}" || pair === "]]") depth--;
      else {
        if (text[i] === "|" && depth === 1) {
          params.push(current);
          current = "";
        } else current += text[i];
        continue;
      }
      if (!depth) break;
      current += pair;
      i++;
    }
    params.push(current);
    const box: Record<string, string> = {};
    for (const param of params.slice(1)) {
      const equals = param.indexOf("=");
      if (equals > 0) box[param.slice(0, equals).trim().toLowerCase().replace(/ /g, "_")] = param.slice(equals + 1).trim();
    }
    boxes.push(box);
  }
  return boxes;
}

/** {{ubl|a|b}}, {{plainlist|…}}: la lista, no su contenido, es lo que sobra. */
const LIST = /\{\{\s*(?:ubl|unbulleted list|plainlist|flatlist|hlist)\s*\|?/gi;
/** La versión deportiva y la de batalla larga no son el largo del modelo. */
const VARIANT = /\bsport\b|\bgti\b|\brs\b|\blwb\b|long[- ]wheelbase/i;

// "1998–04" sólo con raya: con guion es el mes de una fecha.
const YEARS = /(19[5-9]\d|20[0-3]\d)(?:–(\d{2})\b(?!-)|\s*(?:–|—|-|&ndash;|to)\s*(?:[a-z]+\.?\s*)?(19[5-9]\d|20[0-3]\d)?)?/gi;

/** El primer y el último año que nombra "2012–2019 (Brazil)<br>2015–present (Uruguay)". */
export function readYears(value: string | undefined): [number, number] | null {
  const text = plain(value ?? "").replace(LIST, " ").replace(/\{\{[^{}]*\}\}/g, " ")
    // Una fecha ISO vale por su año; si no, "1992-11-30" se leía como "de 1992 en adelante".
    .replace(/(\d{4})-\d{2}(?:-\d{2})?(?!\d)/g, "$1");
  const years: number[] = [];
  for (const match of text.matchAll(YEARS)) {
    const from = Number(match[1]);
    years.push(from);
    if (match[2]) {
      const year = Math.floor(from / 100) * 100 + Number(match[2]);
      years.push(year < from ? year + 100 : year);
    } else if (match[3]) years.push(Number(match[3]));
    else if (/[–—-]\s*$/.test(match[0])) years.push(STILL_MADE);
  }
  if (!years.length) return null;
  if (/present|current/i.test(text)) years.push(STILL_MADE);
  return [Math.min(...years), Math.max(...years)];
}

const UNITS: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4 };

/** "{{convert|3,920|-|3,995|mm|in}}" → [3920, 3995]; una fórmula en pies y pulgadas no se lee. */
function convertValues(args: string): number[] {
  const numbers: number[] = [];
  for (const arg of args.replace(/(\d)\s*[-–]\s*(?=\d)/g, "$1|").split("|").map(item => item.trim().replace(/,/g, ""))) {
    if (/^\d+(?:\.\d+)?$/.test(arg)) numbers.push(Number(arg));
    else if (arg in UNITS) return numbers.map(value => Math.round(value * UNITS[arg]!));
    else if (/^[a-z]/i.test(arg) && !/^(?:to|and|or)$/i.test(arg)) return [];
  }
  return [];
}

/** Un renglón por medida, con la carrocería que nombra al lado o en el renglón de arriba. */
export function readMeasures(value: string | undefined, min: number, max: number): InfoboxMeasure[] {
  const lines = plain(value ?? "")
    .replace(LIST, "\n")
    .replace(/<br[^>]*>/gi, "\n")
    .replace(/\|\s*(?=\{\{(?:convert|cvt))/gi, "\n")
    .replace(/\*/g, "\n")
    .split("\n");
  const measures: InfoboxMeasure[] = [];
  const variants: InfoboxMeasure[] = [];
  let heading = "";
  for (const line of lines) {
    const converts = [...line.matchAll(/\{\{\s*(?:convert|cvt)\s*\|([^}]*)\}\}/gi)];
    const label = line.replace(/\{\{[^}]*\}\}/g, " ").trim();
    const values = converts.length
      ? converts.flatMap(match => convertValues(match[1]!))
      : [...line.matchAll(/(\d[\d,.]{2,5})\s*(?:&nbsp;)?\s*mm/g)].map(match => Number(match[1]!.replace(/[,.]/g, "")));
    const valid = values.filter(item => item >= min && item <= max);
    if (valid.length) (VARIANT.test(label || heading) ? variants : measures).push({ min: Math.min(...valid), max: Math.max(...valid), bodies: bodiesOf(label || heading) });
    else heading = label;
  }
  return measures.length ? measures : variants;
}

/** Las generaciones con largo y alto de un artículo. */
export function readGenerations(article: string, wikitext: string): InfoboxGeneration[] {
  return readInfoboxes(wikitext).flatMap(box => {
    const production = readYears(box.production);
    const models = readYears(box.model_years);
    const years = production && models ? ([Math.min(production[0], models[0]), Math.max(production[1], models[1])] as const) : (production ?? models);
    if (!years) return [];
    const generation: InfoboxGeneration = {
      article, from: years[0], to: years[1], bodies: bodiesOf(plain(box.body_style ?? "")),
      length: readMeasures(box.length, 2400, 6800), width: readMeasures(box.width, 1300, 2300),
      height: readMeasures(box.height, 1100, 2900), wheelbase: readMeasures(box.wheelbase, 1700, 4500),
    };
    return generation.length.length && generation.height.length ? [generation] : [];
  });
}

/** Un SUV se archiva a menudo como hatchback o familiar de cinco puertas. */
const SUV_BODIES: readonly CarBodyType[] = ["hatchback", "rural", "suv"];

/** Los renglones que valen para esa carrocería; `null` = carrocería desconocida, valen todos. */
function measuresFor(generation: InfoboxGeneration, measures: readonly InfoboxMeasure[], body: CarBodyType | null): InfoboxMeasure[] {
  if (!body) return [...measures];
  const labelled = measures.filter(measure => measure.bodies.includes(body));
  if (labelled.length) return labelled;
  const declared = generation.bodies;
  const fits = !declared.length || declared.includes(body) || (body === "suv" && declared.every(item => SUV_BODIES.includes(item)));
  return fits ? measures.filter(measure => !measure.bodies.length) : [];
}

/** El medio del rango si todas las cifras están a menos de `spread` entre sí; si no, nada. */
function agreed(measures: readonly InfoboxMeasure[], spread: number): number | null {
  if (!measures.length) return null;
  const low = Math.min(...measures.map(measure => measure.min));
  const high = Math.max(...measures.map(measure => measure.max));
  return high - low <= low * spread ? Math.round((low + high) / 2) : null;
}

/**
 * Las medidas de un modelo en un año y una carrocería. Dos generaciones que conviven ese año con
 * largos distintos se abstienen: mejor sin medidas que con las de otro auto.
 */
export function referenceFrom(generations: readonly InfoboxGeneration[], year: number, body: CarBodyType | null): ReferenceMeasures | null {
  const within = (margin: number) => generations.filter(item => item.from - margin <= year && year <= item.to + margin);
  const exact = within(0);
  const current = exact.length ? exact : within(1);
  const pick = (field: "length" | "width" | "height" | "wheelbase") => current.flatMap(item => measuresFor(item, item[field], body));
  const lengthMm = agreed(pick("length"), 0.025);
  const heightMm = agreed(pick("height"), 0.08);
  if (lengthMm === null || heightMm === null) return null;
  const source = current.find(item => measuresFor(item, item.length, body).length)!;
  return { lengthMm, heightMm, widthMm: agreed(pick("width"), 0.08), wheelbaseMm: agreed(pick("wheelbase"), 0.025), article: source.article };
}
