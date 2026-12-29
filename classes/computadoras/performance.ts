// El rendimiento ESPERADO de un equipo según las piezas que el aviso declara: lo que ordena «de mejor
// a peor» en /computadoras-usadas-uruguay.
//
// No es un benchmark y no lo quiere ser: nadie midió estas máquinas. Es un índice de 0 a 100 armado
// con un nivel APROXIMADO de cada pieza —el orden de magnitud del rendimiento multinúcleo de la gama
// y la generación del procesador, y del rendimiento gráfico del modelo de placa—, que alcanza para
// ordenar una lista (un i5 de 12ª arriba de uno de 4ª, una RTX 4060 arriba de una GTX 1650) y no para
// afirmar cuántos cuadros por segundo da un juego. Los niveles son una estimación propia, redondeada
// por gama: no se copió ninguna base de puntajes (PassMark lo prohíbe). Si algún día hace falta
// precisión por modelo, la fuente libre es Blender Open Data (docs/app/COMPUTADORAS.md).
//
// Tres reglas:
//  1. Lo que el aviso no declara vale lo más básico: decir la pieza nunca deja peor que callarla.
//  2. Un «i7» sin generación se cuenta como el más viejo que todavía se vende, y el índice queda
//     marcado `approx`. Sin procesador ni placa dedicada identificados no hay índice (null): con RAM
//     y disco solos no se ordena una máquina.
//  3. La escala es una raíz: el doble de puntaje no es el doble de índice. Entre una placa de gama
//     media y la más cara hay 4× de puntaje y nadie siente 4× de computadora.
import { gpuModelSlug } from "./gpu";
import { isMachineKind, type ComputerSpecs, type Drive, type Performance } from "./types";

/** Cuánto pesa cada pieza en el índice de una máquina. Suman 1. */
export const PERFORMANCE_WEIGHTS = { cpu: 0.45, gpu: 0.4, ram: 0.1, storage: 0.05 } as const;

type Cpu = NonNullable<ComputerSpecs["cpu"]>;
type Gpu = NonNullable<ComputerSpecs["gpu"]>;
interface Level {
  raw: number;
  approx: boolean;
}

/** El tope de cada escala: el procesador y la placa de consumo más rápidos a la venta. */
const CPU_REF = 68_000;
const GPU_REF = 48_000;
/** Sin procesador identificado (pero con placa): el de una máquina básica de hace diez años. */
const CPU_FLOOR = 2_000;
/** Sin placa identificable (ni integrada conocida): una placa de video mínima. */
const GPU_FLOOR = 300;

const toIndex = (raw: number, ref: number): number => Math.max(1, Math.min(100, Math.round(100 * Math.sqrt(raw / ref))));
const exact = (raw: number): Level => ({ raw, approx: false });
const guess = (raw: number): Level => ({ raw, approx: true });
/** El valor de una tablita por gama (o por serie), con su respaldo. */
const at = (table: Record<number, number>, key: number, fallback: number): number => table[key] ?? fallback;

// ---------------------------------------------------------------------------------------------
// Procesador. Puntajes multinúcleo aproximados del modelo típico de cada gama y generación.

/** Core de escritorio: [i3, i5, i7, i9] por generación. */
const INTEL_DESKTOP: Record<number, readonly [number, number, number, number]> = {
  1: [1500, 2500, 3000, 3500], 2: [1900, 3800, 5400, 5400], 3: [2200, 4600, 6400, 6400], 4: [3400, 5000, 7100, 7100],
  5: [3600, 6000, 7800, 7800], 6: [4200, 5700, 8100, 8100], 7: [4300, 5800, 8700, 12000], 8: [6100, 9200, 13000, 13000],
  9: [6700, 9500, 13400, 17200], 10: [8800, 12200, 16700, 20000], 11: [9000, 17000, 20000, 22500], 12: [14000, 19500, 31000, 38000],
  13: [14700, 25000, 38000, 48000], 14: [15400, 25500, 43000, 50000],
};
/** Core de notebook de bajo consumo (U, Y, G1–G7, M): [i3, i5, i7]. */
const INTEL_U: Record<number, readonly [number, number, number]> = {
  1: [1100, 1500, 1700], 2: [1400, 2100, 2400], 3: [1700, 2500, 2800], 4: [1700, 2400, 2700], 5: [2000, 2500, 2900],
  6: [2600, 3000, 3300], 7: [2600, 3400, 3700], 8: [3700, 5900, 6100], 9: [3700, 5900, 6100], 10: [4300, 6800, 7600],
  11: [6100, 9800, 10300], 12: [10500, 13000, 13400], 13: [11500, 15500, 15600], 14: [11500, 15500, 15600],
};
/** Core de notebook de alto rendimiento (H, HQ, HK, HX, QM, MQ): [i5, i7, i9]. */
const INTEL_H: Record<number, readonly [number, number, number]> = {
  1: [2000, 2800, 2800], 2: [2500, 4200, 4200], 3: [2800, 5200, 5200], 4: [3000, 5600, 5600], 5: [3200, 6000, 6000],
  6: [4700, 6500, 6500], 7: [5000, 6900, 6900], 8: [7500, 10000, 10500], 9: [7600, 10900, 13500], 10: [8300, 11900, 14500],
  11: [15300, 20500, 21000], 12: [17500, 26000, 28000], 13: [19000, 27000, 29500], 14: [19000, 27500, 30000],
};
/** Ryzen de escritorio: [3, 5, 7, 9] por serie (la primera cifra del modelo). */
const RYZEN_DESKTOP: Record<number, readonly [number, number, number, number]> = {
  1: [6300, 12300, 14100, 14100], 2: [6800, 13200, 15700, 15700], 3: [11600, 17800, 22600, 32700], 4: [11200, 16000, 19800, 19800],
  5: [13900, 21500, 26700, 39000], 7: [20000, 27500, 34500, 48500], 8: [15000, 25000, 31500, 31500], 9: [20000, 30000, 37000, 54500],
};
/** Ryzen de notebook U: [3, 5, 7]. */
const RYZEN_U: Record<number, readonly [number, number, number]> = {
  2: [3600, 6600, 7000], 3: [3900, 7000, 7200], 4: [7500, 11000, 13500], 5: [9600, 13000, 15500],
  6: [12000, 16500, 20000], 7: [13500, 18500, 24500], 8: [14000, 19500, 24500],
};
/** Ryzen de notebook H/HS/HX: [5, 7, 9]. */
const RYZEN_H: Record<number, readonly [number, number, number]> = {
  2: [7500, 7800, 7800], 3: [7700, 8100, 8100], 4: [14500, 18500, 19000], 5: [17000, 21000, 22500],
  6: [18500, 23000, 24000], 7: [22500, 28500, 30000], 8: [22700, 29000, 30500],
};
/**
 * Modelos que la tabla por gama y generación deja lejos: los Ryzen G viejos (núcleos de la serie
 * anterior), los de 16 núcleos y los que no siguen a su gama. Por identidad (`cpu.slug`).
 */
const CPU_EXACT: Record<string, number> = {
  "cpu:ryzen-3-2200g": 6800, "cpu:ryzen-3-3200g": 7200, "cpu:ryzen-5-2400g": 8700, "cpu:ryzen-5-3400g": 9300,
  "cpu:ryzen-5-1400": 7800, "cpu:ryzen-5-3500": 12800, "cpu:ryzen-5-3500x": 13200, "cpu:ryzen-5-5500": 19400,
  "cpu:ryzen-7-5700": 24500, "cpu:ryzen-5-8400f": 24000, "cpu:ryzen-5-8500g": 21500,
  "cpu:ryzen-9-3950x": 38800, "cpu:ryzen-9-5950x": 45800, "cpu:ryzen-9-7950x": 63000, "cpu:ryzen-9-7950x3d": 62500,
  "cpu:ryzen-9-9950x": 66000, "cpu:ryzen-9-9950x3d": 69500, "cpu:ryzen-7-9800x3d": 40000,
  "cpu:i5-12600k": 27000, "cpu:i5-12600kf": 27000, "cpu:i5-13500": 32000, "cpu:i5-14500": 32500, "cpu:i3-10105f": 8900,
  "cpu:i7-1260p": 17000, "cpu:i5-12450h": 16500, "cpu:i5-13420h": 17500, "cpu:i7-13620h": 24500, "cpu:i5-12500h": 21000, "cpu:i5-13500h": 22500,
};

const APPLE: Record<string, number> = {
  m1: 14200, "m1 pro": 21800, "m1 max": 22500, "m1 ultra": 41000,
  m2: 15400, "m2 pro": 26000, "m2 max": 26800, "m2 ultra": 49000,
  m3: 19000, "m3 pro": 24000, "m3 max": 39500, "m3 ultra": 56000,
  m4: 25000, "m4 pro": 38000, "m4 max": 43500,
  m5: 29000, "m5 pro": 43000, "m5 max": 50000,
};

/** El sufijo del modelo en minúsculas («12400F» → «f», «1165G7» → «g7»). */
const suffixOf = (model: string | null): string => (model ?? "").replace(/^[^a-z]*\d+/i, "").toLowerCase();
const tierOf = (family: string): number => Number(family.slice(-1));
const H_CLASS = /^(h|hq|hk|hx|hs|hz|qm|mq)$/;

function intelCore(cpu: Cpu, notebook: boolean, gaming: boolean): Level {
  if (cpu.model && /^N\d/.test(cpu.model)) return exact(10_000);
  const tier = tierOf(cpu.family);
  const suffix = suffixOf(cpu.model);
  // Sin generación, la 3ª: la más vieja que todavía se publica seguido.
  const generation = Math.min(14, Math.max(1, cpu.generation ?? 3));
  const approx = !cpu.model;
  // «Notebook i5 8250» sin la U: en una notebook, un modelo sin sufijo es el de notebook.
  const mobile = cpu.model ? cpu.mobile || (notebook && suffix === "") : notebook;
  let raw: number;
  if (!mobile) {
    raw = INTEL_DESKTOP[generation]![tier === 3 ? 0 : tier === 5 ? 1 : tier === 7 ? 2 : 3];
    if (/^k/.test(suffix)) raw *= generation >= 12 ? (tier === 5 ? 1.45 : 1.18) : 1.1;
    else if (suffix === "t") raw *= 0.85;
  } else if (H_CLASS.test(suffix) || (suffix === "" && gaming)) {
    const row = INTEL_H[generation]!;
    raw = tier === 3 ? row[0] * 0.8 : row[tier === 5 ? 0 : tier === 7 ? 1 : 2];
    if (suffix === "hx" && generation >= 12) raw *= tier === 9 ? 1.45 : 1.28;
  } else {
    raw = INTEL_U[generation]![tier === 3 ? 0 : tier === 5 ? 1 : 2];
    if (suffix === "y") raw *= 0.7;
    else if (suffix === "p") raw *= 1.3;
    else if (suffix === "m") raw *= 1.1;
  }
  return { raw, approx };
}

function coreUltra(cpu: Cpu): Level {
  const tier = tierOf(cpu.family);
  // La familia sola («Ultra 7»): la de notebook de bajo consumo de la primera serie.
  if (!cpu.model) return guess(at({ 5: 17500, 7: 17500, 9: 29000 }, tier, 17500));
  const suffix = suffixOf(cpu.model);
  if (cpu.generation === 1) return exact(at(suffix === "u" ? { 5: 17500, 7: 17500, 9: 20000 } : { 5: 21500, 7: 24500, 9: 29000 }, tier, 17500));
  if (suffix === "hx") return exact(at({ 5: 38000, 7: 50000, 9: 57000 }, tier, 38000));
  if (suffix === "h") return exact(at({ 5: 24500, 7: 32000, 9: 36000 }, tier, 24500));
  if (suffix === "u" || suffix === "v") return exact(at({ 5: 17500, 7: 19000, 9: 20000 }, tier, 17500));
  const base = at({ 5: 32000, 7: 48000, 9: 60000 }, tier, 32000);
  return exact(/^k/.test(suffix) ? base * at({ 5: 1.35, 7: 1.22, 9: 1.12 }, tier, 1.2) : suffix === "t" ? base * 0.8 : base);
}

function ryzen(cpu: Cpu, notebook: boolean, gaming: boolean): Level {
  const tier = tierOf(cpu.family);
  if (cpu.model?.startsWith("AI")) return exact(at({ 5: 22000, 7: 26000, 9: 33000 }, tier, 22000));
  const three = tier === 3 ? 0 : tier === 5 ? 1 : 2;
  if (!cpu.model) {
    // La familia sola: la serie más vieja que todavía se publica (2ª de escritorio, 3ª de notebook).
    if (!notebook) return guess(RYZEN_DESKTOP[2]![tier === 9 ? 3 : three]);
    return guess(gaming ? RYZEN_H[3]![tier === 5 || tier === 3 ? 0 : tier === 7 ? 1 : 2] : RYZEN_U[3]![three]);
  }
  const digits = cpu.model.slice(0, 4);
  const suffix = suffixOf(cpu.model);
  const series = Number(digits[0]);
  if (!(cpu.mobile || (notebook && suffix === ""))) {
    const row = RYZEN_DESKTOP[series] ?? RYZEN_DESKTOP[5]!;
    let raw: number = row[tier === 9 ? 3 : three];
    if (suffix === "x" || suffix === "x3d") raw *= 1.04;
    else if (suffix === "xt") raw *= 1.05;
    else if (/^g/.test(suffix) && (series === 4 || series === 5)) raw *= 0.93;
    return exact(raw);
  }
  // De notebook. La serie 7000 mezcla cuatro arquitecturas y la dice la tercera cifra: 7x20 es la
  // de 2019, 7x30 la de la serie 5000, 7x35 la de la 6000 y 7x40 en adelante la nueva.
  const high = /^(h|hs|hx)$/.test(suffix) || (suffix === "" && gaming);
  const pick = (table: Record<number, readonly [number, number, number]>, at: number): number | null => {
    const row = table[at];
    if (!row) return null;
    return high ? (tier === 3 ? row[0] * 0.8 : row[tier === 5 ? 0 : tier === 7 ? 1 : 2]) : row[three];
  };
  const table = high ? RYZEN_H : RYZEN_U;
  let raw: number | null;
  if (series === 7 && digits[2] === "2") raw = [9000, 9300, 9500][three]!;
  else if (series === 7 && digits[2] === "3") raw = digits[3] === "5" ? pick(table, 6) : (pick(table, 5) ?? 0) * 1.15;
  else raw = pick(table, series);
  // Una serie que la tabla de notebook no tiene (9000 HX): es un chip de escritorio en una notebook.
  if (raw == null) return exact((RYZEN_DESKTOP[series] ?? RYZEN_DESKTOP[5]!)[tier === 9 ? 3 : three] * 0.95);
  if (suffix === "hx" && series >= 7) raw *= tier === 9 ? 1.8 : 1.15;
  return exact(raw);
}

function xeon(model: string | null): Level {
  const text = (model ?? "").toUpperCase();
  const version = Math.max(1, Number(/V(\d)$/.exec(text)?.[1] ?? 1));
  if (/^E3/.test(text)) return guess(at({ 1: 5500, 2: 6300, 3: 7000, 4: 7200, 5: 8000 }, version, 8500));
  if (/^E5/.test(text)) {
    const size = Number(/(\d{2})(?:V\d)?$/.exec(text)?.[1] ?? 40);
    return guess(at({ 1: 7500, 2: 9500, 3: 11500 }, version, 13000) * (size >= 60 ? 1.25 : size <= 20 ? 0.75 : 1));
  }
  if (/^E-?2[1-4]\d{2}|^W/.test(text)) return guess(11_000);
  return guess(5_000);
}

/** Los Celeron, Pentium, Athlon y compañía: procesadores de entrada, por familia y por la letra del modelo. */
function entryLevel(cpu: Cpu): Level | null {
  const model = (cpu.model ?? "").toUpperCase();
  switch (cpu.family) {
    case "celeron":
      if (/^N3/.test(model)) return exact(800);
      if (/^N40/.test(model)) return exact(1400);
      if (/^N4[5-9]|^N5/.test(model)) return exact(2000);
      if (/^J/.test(model)) return exact(2300);
      if (/^G/.test(model)) return exact(2800);
      return guess(1500);
    case "pentium":
      if (/^N/.test(model)) return exact(2700);
      if (/^G/.test(model)) return exact(/^G7/.test(model) ? 6600 : 3700);
      return guess(2500);
    case "intel-n":
      return exact(/^N30/.test(model) ? 10_000 : 5_500);
    case "core-2":
      return guess(1400);
    case "core-m":
      return guess(2300);
    case "atom":
    case "amd-e":
      return guess(700);
    case "xeon":
      return xeon(cpu.model);
    case "threadripper":
      return guess(at({ 1: 25_000, 2: 31_000, 3: 58_000, 5: 70_000, 7: 90_000 }, Number(model[0]), 30_000));
    case "fx":
      return exact(at({ 4: 3000, 6: 4200, 8: 5900, 9: 6700 }, Number(model[0]), 4000));
    case "athlon":
      return /^(200|220|240|300|3000|305|315|320)/.test(model) ? exact(4000) : guess(1500);
    case "a-series": {
      const level = at({ 4: 1300, 6: 1600, 8: 2900, 9: 1500, 10: 3300, 12: 3500 }, Number(/^A(\d+)/.exec(model)?.[1]), 1600);
      return exact(cpu.mobile ? level * 0.7 : level);
    }
    case "sempron":
      return guess(700);
    case "phenom":
      return guess(2500);
    default:
      return null;
  }
}

function cpuLevel(cpu: Cpu, notebook: boolean, gaming: boolean): Level | null {
  const known = cpu.slug ? CPU_EXACT[cpu.slug] : undefined;
  if (known) return exact(known);
  if (/^core-i[3579]$/.test(cpu.family)) return intelCore(cpu, notebook, gaming);
  if (/^core-ultra-/.test(cpu.family)) return coreUltra(cpu);
  if (/^ryzen-/.test(cpu.family)) return ryzen(cpu, notebook, gaming);
  if (cpu.family === "apple-m") {
    const level = APPLE[(cpu.model ?? "").toLowerCase()];
    if (level) return exact(level);
    // Uno más nuevo que la tabla vale, por lo menos, lo que el último que está.
    return guess(cpu.model ? APPLE.m5! : APPLE.m1!);
  }
  if (cpu.family === "apple-a") return guess(12_000);
  return entryLevel(cpu);
}

// ---------------------------------------------------------------------------------------------
// Placa de video. Puntajes gráficos aproximados por modelo (`gpuModelSlug`), en rendimiento en juegos y
// no en pruebas sintéticas: «¿hay otra mejor por la misma plata?» (`app/utils/pcBetter.ts`) compara dos
// placas por acá. Las Arc puntúan en una prueba bastante más de lo que rinden en un juego.

const GPU_DESKTOP: Record<string, number> = {
  "gt-210": 50, "gt-610": 150, "gt-620": 180, "gt-630": 250, "gt-640": 400, "gt-710": 220, "gt-720": 250, "gt-730": 400, "gt-740": 550, "gt-1030": 1100,
  "gtx-450": 350, "gtx-460": 700, "gtx-470": 950, "gtx-480": 1100, "gtx-550-ti": 550, "gtx-560": 850, "gtx-560-ti": 1000, "gtx-570": 1250, "gtx-580": 1450,
  "gtx-650": 650, "gtx-650-ti": 950, "gtx-660": 1500, "gtx-660-ti": 1750, "gtx-670": 2000, "gtx-680": 2300, "gtx-690": 3800,
  "gtx-750": 1100, "gtx-750-ti": 1300, "gtx-760": 1800, "gtx-770": 2400, "gtx-780": 2900, "gtx-780-ti": 3400,
  "gtx-950": 1900, "gtx-960": 2300, "gtx-970": 3650, "gtx-980": 4400, "gtx-980-ti": 5800,
  "gtx-1050": 1850, "gtx-1050-ti": 2350, "gtx-1060": 4200, "gtx-1070": 6500, "gtx-1070-ti": 7400, "gtx-1080": 8100, "gtx-1080-ti": 9900,
  "gtx-1630": 1500, "gtx-1650": 3600, "gtx-1650-super": 4700, "gtx-1650-ti": 3700, "gtx-1660": 5400, "gtx-1660-super": 6000, "gtx-1660-ti": 6300,
  "rtx-2060": 7600, "rtx-2060-super": 8700, "rtx-2070": 9100, "rtx-2070-super": 10100, "rtx-2080": 11000, "rtx-2080-super": 11600, "rtx-2080-ti": 14600,
  "rtx-3050": 6200, "rtx-3060": 8800, "rtx-3060-ti": 11700, "rtx-3070": 13700, "rtx-3070-ti": 14800, "rtx-3080": 17700, "rtx-3080-ti": 19600, "rtx-3090": 19900, "rtx-3090-ti": 21800,
  "rtx-4060": 10600, "rtx-4060-ti": 13500, "rtx-4070": 17900, "rtx-4070-super": 21000, "rtx-4070-ti": 22800, "rtx-4080": 28100, "rtx-4080-super": 28500, "rtx-4090": 36300,
  "rtx-5050": 9000, "rtx-5060": 13400, "rtx-5060-ti": 15800, "rtx-5070": 22500, "rtx-5070-ti": 27800, "rtx-5080": 32500, "rtx-5090": 48000,
  "rx-460": 1750, "rx-470": 3600, "rx-480": 4100, "rx-550": 1200, "rx-560": 1850, "rx-570": 3900, "rx-580": 4350, "rx-590": 4800,
  "rx-5500": 4700, "rx-5500-xt": 4900, "rx-5600": 6700, "rx-5600-xt": 7200, "rx-5700": 8200, "rx-5700-xt": 9300,
  "rx-6400": 3600, "rx-6500": 4800, "rx-6500-xt": 5000, "rx-6600": 8500, "rx-6600-xt": 9700, "rx-6650-xt": 9900, "rx-6700": 11300, "rx-6700-xt": 12700,
  "rx-6750-xt": 13300, "rx-6800": 16000, "rx-6800-xt": 19000, "rx-6900-xt": 20500, "rx-6950-xt": 22000,
  "rx-7600": 10900, "rx-7600-xt": 11400, "rx-7700-xt": 17000, "rx-7800-xt": 20200, "rx-7900-gre": 22200, "rx-7900-xt": 26500, "rx-7900-xtx": 30500,
  "rx-9060": 13500, "rx-9060-xt": 15500, "rx-9070": 24500, "rx-9070-xt": 27500, "rx-vega-56": 6600, "rx-vega-64": 7300,
  "arc-a310": 3200, "arc-a380": 4300, "arc-a580": 8100, "arc-a750": 9000, "arc-a770": 9700, "arc-b570": 10700, "arc-b580": 12200,
  "radeon-r7-240": 300, "radeon-r7-250": 500, "radeon-r7-260x": 1000, "radeon-r7-360": 1100, "radeon-r7-370": 1600,
  "radeon-r9-270": 1700, "radeon-r9-270x": 1900, "radeon-r9-280": 2400, "radeon-r9-280x": 2700, "radeon-r9-290": 3800, "radeon-r9-290x": 4100,
  "radeon-r9-380": 2700, "radeon-r9-380x": 2900, "radeon-r9-390": 4300, "radeon-r9-390x": 4500, "radeon-r9-fury": 4900, "radeon-r9-furyx": 5200, "radeon-r9-nano": 4900,
  "radeon-r7-265": 1500, "radeon-r9-285": 2600,
  "radeon-4670": 200, "radeon-4850": 480, "radeon-4870": 600, "radeon-5450": 80, "radeon-5570": 230, "radeon-5670": 330, "radeon-5750": 520, "radeon-5770": 620,
  "radeon-5850": 900, "radeon-5870": 1050, "radeon-6450": 100, "radeon-6570": 270, "radeon-6670": 400, "radeon-6750": 570, "radeon-6770": 650, "radeon-6790": 800,
  "radeon-6850": 950, "radeon-6870": 1100, "radeon-6950": 1250, "radeon-6970": 1400, "radeon-7750": 600, "radeon-7770": 850, "radeon-7790": 1100,
  "radeon-7850": 1400, "radeon-7870": 1700, "radeon-7950": 1950, "radeon-7970": 2200,
};
/** Las de notebook, que rinden menos que la de escritorio del mismo nombre (y las que sólo existen ahí). */
const GPU_MOBILE: Record<string, number> = {
  mx110: 500, mx130: 650, mx150: 1050, mx230: 900, mx250: 1200, mx330: 1250, mx350: 1500, mx450: 2100, mx550: 2600, mx570: 3300,
  "gtx-850m": 900, "gtx-860m": 1200, "gtx-870m": 1700, "gtx-880m": 2000, "gtx-950m": 1100, "gtx-960m": 1400, "gtx-965m": 1900, "gtx-970m": 2700, "gtx-980m": 3400,
  "gtx-1050": 1750, "gtx-1050-ti": 2250, "gtx-1060": 3700, "gtx-1070": 5400, "gtx-1080": 6800, "gtx-1650": 3400, "gtx-1650-ti": 3700, "gtx-1660-ti": 5600,
  "rtx-2050": 3500, "rtx-2060": 6000, "rtx-2070": 7400, "rtx-2070-super": 8200, "rtx-2080": 8800, "rtx-2080-super": 9600,
  "rtx-3050": 4900, "rtx-3050-ti": 5300, "rtx-3060": 8300, "rtx-3070": 10300, "rtx-3070-ti": 11400, "rtx-3080": 11900, "rtx-3080-ti": 12800,
  "rtx-4050": 8500, "rtx-4060": 10300, "rtx-4070": 11900, "rtx-4080": 17500, "rtx-4090": 21000,
  "rtx-5050": 10000, "rtx-5060": 12300, "rtx-5070": 13500, "rtx-5070-ti": 17000, "rtx-5080": 20500, "rtx-5090": 23500,
};

/** Una placa dedicada que las tablas no tienen: lo típico de su línea, marcado como estimado. */
function gpuFamilyGuess(slug: string): number {
  if (/^quadro/.test(slug)) return 1200;
  if (/^firepro/.test(slug)) return 900;
  if (/^radeon-pro/.test(slug)) return 2500;
  if (/^radeon-vii/.test(slug)) return 9000;
  if (/^radeon-r9/.test(slug)) return 2500;
  if (/^radeon-r7/.test(slug)) return 800;
  if (/^mx/.test(slug)) return 1000;
  if (/^9[34]0mx?$/.test(slug)) return 700;
  if (/^rtx/.test(slug)) return 6000;
  if (/^gtx/.test(slug)) return 800;
  if (/^(rx|arc)/.test(slug)) return 3000;
  return GPU_FLOOR;
}

function dedicatedLevel(gpu: Gpu): Level {
  const slug = gpuModelSlug(gpu);
  if (!slug) return guess(GPU_FLOOR);
  const desktop = GPU_DESKTOP[slug];
  const mobile = GPU_MOBILE[slug];
  // «RX 6600M»: la de notebook de una RX que la tabla sí tiene.
  const sibling = gpu.mobile ? GPU_DESKTOP[slug.replace(/^(rx-\d{4})m$/, "$1")] : undefined;
  if (!mobile && !desktop && sibling) return exact(sibling * 0.85);
  if (gpu.mobile) return mobile ? exact(mobile) : desktop ? exact(desktop * 0.85) : guess(gpuFamilyGuess(slug));
  return desktop ? exact(desktop) : mobile ? exact(mobile) : guess(gpuFamilyGuess(slug));
}

const APPLE_GPU: Record<string, number> = {
  m1: 2600, "m1 pro": 5000, "m1 max": 9000, "m1 ultra": 15000, m2: 3500, "m2 pro": 6500, "m2 max": 11500, "m2 ultra": 20000,
  m3: 4500, "m3 pro": 7000, "m3 max": 15000, "m3 ultra": 24000, m4: 5500, "m4 pro": 10000, "m4 max": 19000, m5: 7000, "m5 pro": 12500, "m5 max": 23000,
};

/** La integrada del procesador, o null si no tiene (un Intel o un Ryzen F, un Ryzen de escritorio viejo sin G). */
function integratedLevel(cpu: Cpu | null, notebook: boolean): number | null {
  if (!cpu) return null;
  const suffix = suffixOf(cpu.model);
  const tier = tierOf(cpu.family);
  if (cpu.family === "apple-m") return APPLE_GPU[(cpu.model ?? "m1").toLowerCase()] ?? APPLE_GPU.m5!;
  if (cpu.family === "apple-a") return 2500;
  if (/^core-ultra-/.test(cpu.family)) {
    if (!cpu.model) return 2000;
    if (/f$/.test(suffix)) return null;
    if (suffix === "hx") return 1100;
    if (cpu.generation === 1) return suffix === "h" ? 3300 : 2000;
    return suffix === "v" || suffix === "h" ? 4000 : suffix === "u" ? 2300 : 900;
  }
  if (/^core-i[3579]$/.test(cpu.family)) {
    if (/f$/.test(suffix)) return null;
    if (cpu.model && /^N\d/.test(cpu.model)) return 500;
    const generation = cpu.generation;
    if (!generation) return GPU_FLOOR;
    const mobile = cpu.model ? cpu.mobile || (notebook && suffix === "") : notebook;
    if (!mobile) return generation <= 3 ? 200 : generation <= 5 ? 300 : generation <= 7 ? 400 : generation <= 10 ? 450 : generation === 11 ? 650 : 700;
    if (generation <= 3) return 200;
    if (generation <= 5) return 300;
    if (generation <= 7) return 380;
    if (generation <= 9) return 430;
    if (generation === 10) return suffix === "g7" ? 1000 : suffix === "g4" ? 800 : suffix === "g1" ? 550 : 450;
    if (suffix === "hx") return 700;
    if (tier === 3) return 950;
    return generation === 11 && H_CLASS.test(suffix) ? 750 : 1500;
  }
  if (/^ryzen-/.test(cpu.family)) {
    if (cpu.model?.startsWith("AI")) return 3500;
    if (!cpu.model) return notebook ? 650 : null;
    const digits = cpu.model.slice(0, 4);
    const series = Number(digits[0]);
    const three = tier === 3 ? 0 : tier === 5 ? 1 : 2;
    if (cpu.mobile || (notebook && suffix === "")) {
      if (suffix === "hx" && series >= 7) return 650;
      if (series <= 3) return [650, 850, 950][three]!;
      if (series === 7 && digits[2] === "2") return 650;
      if (series <= 5 || (series === 7 && digits[2] === "3" && digits[3] !== "5")) return [1100, 1300, 1450][three]!;
      if (series === 6 || (series === 7 && digits[2] === "3")) return tier <= 5 ? 1800 : 2400;
      return tier <= 5 ? 2200 : 2800;
    }
    if (/^g/.test(suffix)) {
      if (series <= 3) return tier === 3 ? 1100 : 1350;
      if (series <= 5) return [1300, 1600, 1750][three]!;
      return [1500, 2400, 3200][three]!;
    }
    // Desde la serie 7000 todos traen gráficos, menos los F (7500F, 8400F, 8700F).
    return series >= 7 && !/f$/.test(suffix) ? 600 : null;
  }
  switch (cpu.family) {
    case "intel-n":
      return 400;
    case "celeron":
    case "pentium":
      return cpu.mobile ? 180 : 300;
    case "athlon":
      return 450;
    case "a-series":
      return /^A(8|10|12)/i.test(cpu.model ?? "") ? 450 : 200;
    case "core-2":
      return 60;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Memoria y disco

/** 4 GB = 20, 8 = 40, 16 = 60, 32 = 80, 64 o más = 100. Sin declarar, como 4 GB. */
export function ramIndex(gb: number | null): number {
  if (!gb || gb <= 0) return 20;
  return Math.max(5, Math.min(100, Math.round((100 * Math.log2(gb / 2)) / 5)));
}

const DRIVE_INDEX: Record<Drive["type"], number> = { nvme: 100, ssd: 85, unknown: 55, emmc: 45, hdd: 35 };

/** El mejor disco declarado: es donde vive el sistema. Sin declarar, como un disco mecánico. */
export function storageIndexOf(storage: readonly Drive[]): number {
  return storage.length ? Math.max(...storage.map((drive) => DRIVE_INDEX[drive.type] ?? DRIVE_INDEX.unknown)) : DRIVE_INDEX.hdd;
}

// ---------------------------------------------------------------------------------------------

// Los índices por pieza, para armar una PC con piezas sueltas (`builds.ts`): la misma escala que
// ordena el directorio, así «esta PC armada» y «aquella usada» se comparan con la misma vara.

/** El procesador de escritorio, de 1 a 100; null si no se lo conoce. */
export function cpuIndexOf(cpu: Cpu): number | null {
  const level = cpuLevel(cpu, false, false);
  return level ? toIndex(level.raw, CPU_REF) : null;
}

/** Una MX es la placa de una notebook de oficina: no convierte a su procesador en uno de alto rendimiento. */
const isGamingGpu = (gpu: Gpu | null): boolean => !!gpu?.model && !/^(?:mx|[4-9]\d\dm)/i.test(gpu.model);

/** El puntaje crudo del procesador de una máquina, sin pasar a índice: lo usa el consumo por watt. */
export function cpuLevelOf(specs: Pick<ComputerSpecs, "kind" | "cpu" | "gpu">): { raw: number; approx: boolean } | null {
  if (!specs.cpu) return null;
  return cpuLevel(specs.cpu, specs.kind === "notebook", isGamingGpu(specs.gpu && !specs.gpu.integrated ? specs.gpu : null));
}

/** El puntaje crudo de una placa dedicada, conocida o estimada por su línea. */
export const dedicatedRawOf = (gpu: Gpu): number => dedicatedLevel(gpu).raw;

/** La placa dedicada de escritorio, de 1 a 100; null si el modelo no está en la tabla. */
export function gpuIndexOf(gpu: Gpu): number | null {
  const level = dedicatedLevel(gpu);
  return level.approx ? null : toIndex(level.raw, GPU_REF);
}

/** Un puntaje gráfico crudo en la misma escala de 1 a 100. */
export const gpuRawIndex = (raw: number): number => toIndex(raw, GPU_REF);

/** Los gráficos que trae el procesador de escritorio, o null si sin placa no da imagen. */
export function integratedIndexOf(cpu: Cpu): number | null {
  const raw = integratedLevel(cpu, false);
  return raw == null ? null : toIndex(raw, GPU_REF);
}

/** El índice de una PC armada con piezas conocidas: la misma suma que `performanceOf`. */
export function machineIndexOf(parts: { cpu: number; gpu: number; ramGb: number; drive: Drive["type"] }): number {
  const weights = PERFORMANCE_WEIGHTS;
  return Math.round(weights.cpu * parts.cpu + weights.gpu * parts.gpu + weights.ram * ramIndex(parts.ramGb) + weights.storage * DRIVE_INDEX[parts.drive]);
}

/**
 * El índice de un aviso, o null si no hay con qué armarlo. En una máquina combina procesador, placa,
 * memoria y disco (`PERFORMANCE_WEIGHTS`); en una placa o un procesador sueltos es el de la pieza.
 */
export function performanceOf(specs: Pick<ComputerSpecs, "kind" | "cpu" | "gpu" | "ramGb" | "storage">): Performance | null {
  const { kind } = specs;
  if (!kind) return null;
  const dedicated = specs.gpu && !specs.gpu.integrated ? specs.gpu : null;
  if (!isMachineKind(kind)) {
    if (kind === "gpu" && dedicated) {
      const level = dedicatedLevel(dedicated);
      const gpu = toIndex(level.raw, GPU_REF);
      return { score: gpu, cpu: null, gpu, ram: null, storage: null, approx: level.approx };
    }
    if ((kind === "cpu" || kind === "combo") && specs.cpu) {
      const level = cpuLevel(specs.cpu, false, false);
      if (!level) return null;
      const cpu = toIndex(level.raw, CPU_REF);
      return { score: cpu, cpu, gpu: null, ram: null, storage: null, approx: level.approx };
    }
    return null;
  }
  const notebook = kind === "notebook";
  const cpuLvl = cpuLevelOf(specs);
  if (!cpuLvl && !dedicated) return null;
  const integrated = dedicated ? null : integratedLevel(specs.cpu, notebook);
  const gpuLvl = dedicated ? dedicatedLevel(dedicated) : integrated != null ? exact(integrated) : guess(GPU_FLOOR);
  const cpu = toIndex(cpuLvl?.raw ?? CPU_FLOOR, CPU_REF);
  const gpu = toIndex(gpuLvl.raw, GPU_REF);
  const ram = ramIndex(specs.ramGb);
  const storage = storageIndexOf(specs.storage);
  const weights = PERFORMANCE_WEIGHTS;
  return {
    score: Math.round(weights.cpu * cpu + weights.gpu * gpu + weights.ram * ram + weights.storage * storage),
    cpu: cpuLvl ? cpu : null,
    gpu,
    ram: specs.ramGb ? ram : null,
    storage: specs.storage.length ? storage : null,
    // La integrada que no se conoce (un Intel F sin placa declarada) no vuelve estimado al índice: el
    // piso es justamente lo que la regla promete.
    approx: !cpuLvl || cpuLvl.approx || (!!dedicated && gpuLvl.approx),
  };
}
