// El PDF que manda UTE, leído con reglas y sin IA: el texto trae cada renglón cobrado y el gráfico de
// consumos es vectorial, así que la altura de cada barra es un dato y no una estimación a ojo.
//
// Los renglones, tal como los imprime UTE (Doble Horario):
//
//   31/07/2025 a 31/08/2025 Residencial Doble Horario
//   … Punta días hábiles 40,00 kWh x $12,034 481,36
//   … Punta NO hábiles 20,00 kWh x $4,771 95,42
//   … Fuera de Punta 300,000 kWh x $4,771 1.431,30
//   … 6,000 kW x $83,20 499,20
//   Total 3.546,00
//
// Se lee lo COBRADO y no los renglones del medidor: el medidor cuenta como punta la de sábados,
// domingos y feriados, que UTE cobra al otro precio. PURO.
import type { PdfItem, PdfPage } from "./pdf";
import { emptyUteBillReading, sanitizeUteBillReading, type UteBillReading } from "./reading";

/** «1.706,89», «386,000» y «44»: el punto separa miles y la coma, decimales. */
export function uyNumber(text: string): number | null {
  if (!/^-?\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^-?\d+(?:,\d+)?$/.test(text)) return null;
  return Number(text.replace(/\./g, "").replace(",", "."));
}

/** Minúsculas, sin tildes y con un solo espacio, para comparar rótulos. */
const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\S\n]+/g, " ");

const NUMBER = String.raw`(-?\d[\d.]*(?:,\d+)?)`;
const DATE = String.raw`(\d{2})\/(\d{2})\/(20\d{2})`;

const iso = (dd: string, mm: string, yyyy: string): string => `${yyyy}-${mm}-${dd}`;

function readPeriod(text: string): Pick<UteBillReading, "periodFrom" | "periodTo"> {
  const match = new RegExp(`${DATE} ?(?:a|al|-|hasta) ?${DATE}`).exec(text);
  if (!match) return { periodFrom: null, periodTo: null };
  return { periodFrom: iso(match[1]!, match[2]!, match[3]!), periodTo: iso(match[4]!, match[5]!, match[6]!) };
}

function readTariff(text: string): UteBillReading["tariff"] {
  const match = /residencial (simple|doble|triple)|\b(doble|triple) horario/.exec(text);
  return (match?.[1] ?? match?.[2] ?? null) as UteBillReading["tariff"];
}

const sum = (values: number[]): number | null =>
  values.length ? Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100 : null;

/** Los kWh cobrados, por precio. Un período que cruza un cambio de tarifa trae cada renglón dos veces. */
function readEnergy(text: string, tariff: UteBillReading["tariff"]) {
  const peak: number[] = [];
  const flat: number[] = [];
  const valley: number[] = [];
  const all: number[] = [];
  for (const [, label, kwh] of text.matchAll(new RegExp(`^(.*?) ?${NUMBER} kwh x`, "gm"))) {
    const value = uyNumber(kwh!);
    // Lo que un hogar con paneles le vende a UTE no es consumo.
    if (value === null || value < 0 || /inyect|entreg|genera/.test(label!)) continue;
    all.push(value);
    if (/valle/.test(label!)) valley.push(value);
    else if (/fuera de punta|llano|punta no habil|punta (?:sabado|domingo|feriado|fin)/.test(label!)) flat.push(value);
    else if (/punta/.test(label!)) peak.push(value);
  }
  const energy = { kwhTotal: sum(all), kwhPeak: sum(peak), kwhFlat: sum(flat), kwhValley: sum(valley) };
  // Un mes sin consumo en una franja puede no traer su renglón, pero eso no se adivina: queda en null.
  return tariff === "simple" ? { ...energy, kwhPeak: null, kwhFlat: null, kwhValley: null } : energy;
}

/** «6,000 kW x $83,20»; sin ese renglón, la potencia junto a su rótulo. */
function readPower(text: string): number | null {
  const charged = new RegExp(`${NUMBER} kw x`).exec(text)?.[1];
  const labelled = new RegExp(`potencia contratada:? ${NUMBER} ?kw(?!h)`).exec(text)?.[1];
  return uyNumber(charged ?? labelled ?? "");
}

/** El total de los cargos del mes. Nunca «total a pagar», que puede sumar deuda anterior. */
function readTotal(text: string): number | null {
  const match =
    new RegExp(`^total:? \\$? ?${NUMBER}$`, "m").exec(text) ??
    new RegExp(`total cargos del mes:?\\s+\\$? ?${NUMBER}`).exec(text);
  return uyNumber(match?.[1] ?? "");
}

// ── El gráfico de consumos ───────────────────────────────────────────────────────────────────

const MONTHS: Record<string, number> = {};
[
  "en ene",
  "fb feb",
  "mr mar",
  "ab abr",
  "my may",
  "jn jun",
  "jl jul",
  "ag ago",
  "st set sep",
  "oc oct",
  "nv nov",
  "dc dic",
].forEach((names, index) => names.split(" ").forEach((name) => (MONTHS[name] = index + 1)));

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
const near = (a: number, b: number, distance: number): boolean => Math.abs(a - b) <= distance;

/** Los meses del eje, de izquierda a derecha, si son consecutivos y terminan en `lastMonth`. */
function monthAxis(items: PdfItem[], lastMonth: number): PdfItem[] {
  const labels = items.filter((item) => MONTHS[plain(item.text)]);
  const row = labels.length ? labels.filter((item) => near(item.y, median(labels.map((label) => label.y)), 1)) : [];
  row.sort((a, b) => a.x - b.x);
  const months = row.map((item) => MONTHS[plain(item.text)]!);
  const consecutive = months.every((month, i) => i === 0 || month === (months[i - 1]! % 12) + 1);
  return row.length >= 3 && consecutive && months.at(-1) === lastMonth ? row : [];
}

/** kWh por punto de altura, de los números del eje vertical (0, 100, 200…). */
function kwhPerPoint(items: PdfItem[], firstLabel: PdfItem): number | null {
  const ticks = items
    .filter((item) => /^\d{1,3}(?:\.?\d{3})?$/.test(item.text) && item.x < firstLabel.x && firstLabel.x - item.x < 40)
    .filter((item) => item.y >= firstLabel.y)
    .map((item) => ({ value: uyNumber(item.text)!, y: item.y }))
    .sort((a, b) => a.y - b.y);
  if (ticks.length < 3 || ticks[0]!.value !== 0) return null;
  const slopes = ticks.slice(1).map((tick, i) => (tick.value - ticks[i]!.value) / (tick.y - ticks[i]!.y));
  return slopes.every((slope) => Number.isFinite(slope) && slope > 0) ? median(slopes) : null;
}

/** Cuánto puede diferir la última barra del consumo facturado para creerle al resto. */
const LAST_BAR_TOLERANCE = 0.05;

/**
 * Los consumos del gráfico, o nada. La última barra es el mes de esta factura, cuyo consumo se conoce:
 * si no coincide, el gráfico se entendió mal y no se usa ninguna.
 */
export function readHistory(
  page: PdfPage,
  periodTo: string | null,
  kwhTotal: number | null
): UteBillReading["monthlyKwh"] {
  if (!periodTo || !kwhTotal) return [];
  const [year, month] = periodTo.split("-").map(Number) as [number, number];
  const labels = monthAxis(page.items, month);
  const scale = labels.length ? kwhPerPoint(page.items, labels[0]!) : null;
  if (!scale) return [];
  const heights = labels.map((label) => {
    const center = label.x + label.width / 2;
    const bars = page.rects.filter(
      ([x0, y0, x1, y1]) =>
        x1 - x0 > 0.5 &&
        x1 - x0 < 12 &&
        y1 > y0 &&
        near((x0 + x1) / 2, center, 7) &&
        y0 > label.y &&
        near(y0, label.y, 12)
    );
    return bars.length === 1 ? bars[0]![3] - bars[0]![1] : null;
  });
  const last = heights.at(-1);
  if (!last || !near(last * scale, kwhTotal, Math.max(5, kwhTotal * LAST_BAR_TOLERANCE))) return [];
  return heights.flatMap((height, i) => {
    if (height === null) return [];
    const at = new Date(Date.UTC(year, month - 1 - (labels.length - 1 - i), 1));
    const isLast = i === labels.length - 1;
    return [{ month: at.toISOString().slice(0, 7), kwh: isLast ? kwhTotal : Math.round(height * scale) }];
  });
}

/** Lo que el texto del PDF dice; lo que no dice, en `null`. */
export function parseUteBill(pages: PdfPage[]): UteBillReading {
  const text = plain(pages.map((page) => page.text).join("\n"));
  const tariff = readTariff(text);
  const period = readPeriod(text);
  const energy = readEnergy(text, tariff);
  const history = pages.map((page) => readHistory(page, period.periodTo, energy.kwhTotal)).find((rows) => rows.length);
  return sanitizeUteBillReading({
    ...emptyUteBillReading(),
    tariff,
    ...period,
    ...energy,
    contractedKw: readPower(text),
    totalUyu: readTotal(text),
    monthlyKwh: history ?? [],
  });
}
