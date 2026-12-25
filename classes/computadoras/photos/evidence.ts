// Qué se acepta de lo que el modelo leyó en las fotos de un aviso.
//
// El modelo transcribe; acá se decide. Tres filtros, en orden:
//  1. El lector del directorio. `value` («Intel Core i5-10400») pasa por los mismos lectores que un
//     título (`readCpu`, `readGpu`, `readRam`…): si no reconocen una pieza, el dato no existe. La
//     etiqueta «CPU: Intel ICP 847» de una Lenovo se lee bien y no es nada.
//  2. Los números. Todo número de `value` tiene que estar escrito en `read`, el renglón tal cual:
//     «Core i5» en una calcomanía no puede volverse «i5-8350U». La RAM y los discos tienen su propia
//     cuenta, porque una pantalla muestra la capacidad utilizable («15,8 GB», «932 GB») y lo que se
//     publica es la nominal. Y el NOMBRE también: la familia del procesador y la serie de la placa
//     tienen que estar escritas en el renglón, o el renglón solo tiene que alcanzar para
//     identificarlos. Gemini leyó «CPU: Intel ICP 847» y devolvió «Intel Celeron 847»: acertó de
//     memoria, y de memoria es justo como no se acepta nada.
//  3. El acuerdo entre fotos. Si dos dicen cosas distintas manda la de mayor rango: la pantalla de
//     sistema es el equipo HOY, la etiqueta es el de fábrica, y una captura de tienda es el modelo
//     del catálogo. Dos del mismo rango que se contradicen anulan el campo (el aviso vende dos
//     máquinas, o una foto es de otra cosa). Una de menor rango sólo PRECISA lo que la de arriba
//     dejó a medias: la calcomanía dice «Core i7» y la captura dice cuál.
import { readCpu } from "../cpu";
import { readGpu } from "../gpu";
import { chipsetOf, readPsuWatts, readRam, readRamType, readScreenInches, readStorage } from "../specs";
import { norm } from "../text";
import type { ComputerKind, ComputerPhotoRead, CpuIdentity, Drive, DriveType, GpuIdentity, PhotoFinding, PhotoSpecField, PhotoSpecs, RamType, SpecPhotoKind } from "../types";

const RANK: Record<SpecPhotoKind, number> = {
  pantalla_sistema: 4,
  texto_vendedor: 3,
  etiqueta: 2,
  caja_o_ficha: 2,
  captura_web: 1,
  producto: 0,
  otro: 0,
};

/** Los totales de memoria que existen: un total calculado («cantidad 3» de 16) tiene que ser uno. */
const RAM_TOTALS = new Set([2, 3, 4, 6, 8, 10, 12, 16, 20, 24, 32, 36, 40, 48, 64, 96, 128, 192, 256]);

const digitRuns = (text: string): string[] => text.match(/\d+/g) ?? [];

/** Todo número de `value` está escrito en `read`. */
export function digitsHeld(value: string, read: string): boolean {
  const seen = new Set(digitRuns(read));
  return digitRuns(value).every((run) => seen.has(run));
}

/**
 * Los números sueltos de un renglón, con coma o punto decimal: «16,0 GB (15,8 GB utilizable)» → 16 y
 * 15.8. Un número pegado a una letra es parte de un nombre («DDR4», «Trident Z5», «WD10EZEX») y no
 * cuenta, salvo detrás de la «x» de «2x16GB».
 */
const numbersOf = (text: string): number[] =>
  (text.toLowerCase().match(/(?<![a-wyz0-9.,])\d+(?:[.,]\d+)?/g) ?? []).map((raw) => Number(raw.replace(",", "."))).filter(Number.isFinite);

/**
 * La RAM que se publica, o `null` si el renglón no la sostiene. Vale el número mismo, el utilizable
 * que redondea a él («15,8» → 16, «7,9» → 8) y los megas («16384MB» → 16). Cuando el renglón cuenta
 * módulos, el total se calcula ACÁ: «2x16GB» son 32, y «16gb … (cantidad 2)» de una factura también,
 * diga el modelo el total o el módulo (en la sonda del 18/12/2026 dijo una vez cada uno).
 */
export function ramCapacity(gb: number, read: string): number | null {
  const text = read.toLowerCase();
  const numbers = numbersOf(text);
  const kit = /(?<![a-z0-9.,])([2-4])\s*x\s*(\d{1,3})\s*g/.exec(text);
  if (kit) {
    const modules = Number(kit[2]);
    const total = Number(kit[1]) * modules;
    return gb === total || gb === modules ? total : null;
  }
  const count = Number(/\bcantidad:?\s*([2-4])\b/.exec(text)?.[1] ?? 0);
  if (count && numbers.includes(gb / count)) return gb;
  if (count && numbers.includes(gb)) return gb * count;
  const nominal = (n: number): boolean => n <= gb && n >= gb * 0.85;
  return numbers.some((n) => nominal(n) || nominal(n / 1024)) ? gb : null;
}

/** Las capacidades con las que se vende un disco. */
const DRIVE_SIZES = [16, 32, 60, 64, 80, 120, 128, 160, 180, 240, 250, 256, 320, 480, 500, 512, 640, 750, 960, 1000, 1500, 2000, 3000, 4000, 6000, 8000];

/** «264 GB disponibles», «120 GB libres», «Espacio libre: 80 GB»: lo que queda, no lo que el disco mide. */
const FREE_SPACE = /\d+(?:[.,]\d+)?\s*(?:[kmgt]i?b)?\s*(?:disponibles?|libres?|free|available)|(?:disponibles?|libres?|free|available)\s*:?\s*\d+(?:[.,]\d+)?\s*(?:[kmgt]i?b)?/gi;

/**
 * La capacidad que se publica de un disco, o `null` si el renglón no la sostiene. Escrita en el
 * renglón (en gigas, en teras, o el binario «1024»), vale tal cual si es un tamaño con el que se
 * vende un disco. Si el renglón trae lo que muestra el sistema («232 GB», «931 GB», «1,82 TB»), la
 * capacidad comercial se calcula ACÁ y manda sobre la del modelo: en la sonda del 18/12/2026
 * convirtió «232 GB» en 256, y son 250. El espacio libre no es una capacidad: Gemini publicó un
 * disco de «264 GB» leído de «264 GB disponibles».
 */
export function driveCapacity(gb: number, read: string): number | null {
  const numbers = numbersOf(read.replace(FREE_SPACE, " "));
  if (DRIVE_SIZES.includes(gb) && numbers.some((n) => n === gb || n * 1000 === gb || Math.round(n / 1.024) === gb)) return gb;
  for (const n of numbers) {
    for (const shown of [n * 1.073741824, n * 1099.511627776]) {
      const size = DRIVE_SIZES.reduce((best, nominal) => (Math.abs(nominal - shown) < Math.abs(best - shown) ? nominal : best));
      if (Math.abs(size - shown) / size <= 0.02 && Math.abs(size - gb) / gb <= 0.1) return size;
    }
  }
  return null;
}

interface Candidate<T> {
  rank: number;
  photo: number;
  value: T;
}

type Merge<T> = (above: T, below: T) => T | null;

/**
 * El valor de un campo entre varias fotos. Dentro de un rango todo tiene que ser compatible; hacia
 * abajo, un rango sólo precisa lo ya elegido, y si lo contradice se ignora. `merge` devuelve el más
 * preciso de dos compatibles, o `null` si se contradicen.
 */
function settle<T>(candidates: Array<Candidate<T>>, merge: Merge<T>): Candidate<T> | null {
  const ranks = [...new Set(candidates.map((candidate) => candidate.rank))].sort((a, b) => b - a);
  let chosen: Candidate<T> | null = null;
  for (const rank of ranks) {
    let tier: Candidate<T> | null = null;
    let conflict = false;
    for (const candidate of candidates.filter((entry) => entry.rank === rank)) {
      if (!tier) {
        tier = candidate;
        continue;
      }
      const merged = merge(tier.value, candidate.value);
      if (merged === null) {
        conflict = true;
        break;
      }
      if (merged !== tier.value) tier = { ...candidate, value: merged };
    }
    if (conflict) {
      if (!chosen) return null;
      break;
    }
    if (!tier) continue;
    if (!chosen) {
      chosen = tier;
      continue;
    }
    const merged = merge(chosen.value, tier.value);
    if (merged !== null && merged !== chosen.value) chosen = { ...tier, rank: chosen.rank, value: merged };
  }
  return chosen;
}

const mergeCpu: Merge<CpuIdentity> = (a, b) => {
  if (a.family !== b.family) return null;
  if (a.slug && b.slug) return a.slug === b.slug ? a : null;
  return a.slug ? a : b.slug ? b : a;
};

const mergeGpu: Merge<GpuIdentity> = (a, b) => {
  // Una notebook tiene las dos: la integrada del procesador y la dedicada. La que cuenta es la dedicada.
  if (a.integrated !== b.integrated) return a.integrated ? b : a;
  if (a.integrated) return a;
  if (a.model !== b.model) return null;
  if (a.vramGb && b.vramGb) return a.vramGb === b.vramGb ? a : null;
  return a.vramGb ? a : b.vramGb ? b : a;
};

const mergeEqual: Merge<number | string> = (a, b) => (a === b ? a : null);

/** Las palabras con las que un renglón dice de qué tipo es un disco. */
const DRIVE_WORDS: Record<Exclude<DriveType, "unknown">, RegExp> = {
  nvme: /nvme|pcie|m\.?2/,
  ssd: /ssd|solido|solid state/,
  hdd: /hdd|disco duro|hard dis[ck]|rigido|mecanico|\d\s?rpm/,
  emmc: /emmc/,
};

/**
 * El renglón nombra el aparato por su código («SA400S37480G», «WD10EZEX», «ST1000DM010»): saber de
 * qué tipo es ESE disco es conocer un modelo, no adivinar por el tamaño.
 */
const namesDevice = (read: string): boolean =>
  norm(read)
    .split(/[^a-z0-9]+/)
    .some((token) => token.length >= 6 && (token.match(/[a-z]/g) ?? []).length >= 2 && (token.match(/\d/g) ?? []).length >= 2 && !/^\d+[a-z]{1,3}$/.test(token));

/**
 * El tipo del disco sólo si el renglón lo escribe o nombra el aparato: «Disco local (C:) 237 GB» no
 * dice que sea SSD, y Gemini lo dio por hecho.
 */
const writtenDriveType = (type: DriveType, read: string): DriveType =>
  type !== "unknown" && (DRIVE_WORDS[type].test(norm(read)) || namesDevice(read)) ? type : "unknown";

/** Sin espacios ni signos: «GeForce RTX 3060 Ti» y «rtx3060ti» son el mismo renglón. */
const squash = (text: string): string => norm(text).replace(/[^a-z0-9]+/g, "");

/** La palabra que nombra a la familia está escrita en el renglón («Intel 847» no dice «Celeron»). */
function familyWritten(cpu: CpuIdentity, read: string): boolean {
  const text = norm(read);
  const { family } = cpu;
  if (family.startsWith("core-i")) return new RegExp(`(?<![a-z0-9])i\\s?${family.slice(-1)}(?![a-z])`).test(text);
  if (family.startsWith("core-ultra")) return /ultra/.test(text);
  if (family.startsWith("ryzen")) return /r[yi][sz]en/.test(text);
  if (family === "apple-m") return /(?<![a-z0-9])m\s?[1-5](?![0-9])/.test(text);
  if (family === "core-2") return /core\s*2|duo|quad/.test(text);
  if (family === "intel-n") return /(?<![a-z0-9])n\s?\d{2,3}(?![0-9])/.test(text);
  if (family === "a-series") return /(?<![a-z0-9])a(?:4|6|8|9|10|12)(?![0-9])/.test(text);
  if (family === "core-m") return /core\s*m(?![a-z])/.test(text);
  if (family === "amd-e") return /(?<![a-z0-9])e[12][\s-]*\d{0,4}(?![a-z])/.test(text);
  if (family === "apple-a") return /(?<![a-z0-9])a18(?![0-9])/.test(text);
  return text.includes(family);
}

/**
 * El procesador de `value`, si el renglón lo sostiene: sus números están escritos y, además, o el
 * renglón solo ya lo identifica («N4020» alcanza) o nombra a su familia.
 */
function cpuOf(finding: PhotoFinding): CpuIdentity | null {
  if (!digitsHeld(finding.value, finding.read)) return null;
  const cpu = readCpu(norm(finding.value));
  if (!cpu) return null;
  const alone = readCpu(norm(finding.read));
  const same = !!alone && (cpu.slug ? alone.slug === cpu.slug : alone.family === cpu.family);
  return same || familyWritten(cpu, finding.read) ? cpu : null;
}

/** Las palabras del modelo de la placa («rtx», «ti», «super») están en el renglón. */
function seriesWritten(gpu: GpuIdentity, read: string): boolean {
  if (!gpu.model) return true;
  const text = squash(read);
  return norm(gpu.model)
    .split(/[^a-z0-9]+/)
    .filter((token) => /[a-z]/.test(token))
    .every((token) => text.includes(token));
}

const VRAM = /\b\d{1,2}\s*gb\b|\bgddr\d\b/gi;

/**
 * La placa de `value`, con los números de `read`. La memoria de video suele estar en otro renglón de
 * la misma pantalla: si el modelo la sumó y el renglón no la dice, la placa se acepta sin ella.
 */
function gpuOf(finding: PhotoFinding, notebook: boolean): GpuIdentity | null {
  const bare = finding.value.replace(VRAM, " ");
  const value = digitsHeld(finding.value, finding.read) ? finding.value : digitsHeld(bare, finding.read) ? bare : null;
  const gpu = value === null ? null : readGpu(norm(value), notebook);
  // Una dedicada sin modelo («GeForce RTX») dice algo en el texto del vendedor; en una calcomanía, nada.
  if (!gpu || (!gpu.model && !gpu.integrated)) return null;
  return seriesWritten(gpu, finding.read) ? gpu : null;
}

/**
 * Lo que las fotos de un aviso aportan, o `null` si nada pasa los filtros. `kind` es el tipo que el
 * TEXTO del aviso ya decidió: la foto no clasifica.
 */
export function photoSpecsOf(read: Pick<ComputerPhotoRead, "findings" | "sent">, kind: ComputerKind): PhotoSpecs | null {
  const notebook = kind === "notebook";
  const cpus: Array<Candidate<CpuIdentity>> = [];
  const gpus: Array<Candidate<GpuIdentity>> = [];
  const rams: Array<Candidate<number>> = [];
  const ramTypes: Array<Candidate<RamType>> = [];
  const drives: Array<Candidate<Drive[]>> = [];
  const screens: Array<Candidate<number>> = [];
  const psus: Array<Candidate<number>> = [];
  const chipsets: Array<Candidate<string>> = [];

  for (const finding of read.findings) {
    if (finding.photo < 0 || finding.photo >= read.sent.length) continue;
    const at = { rank: RANK[finding.kind] ?? 0, photo: finding.photo };
    const text = norm(finding.value);
    if (finding.field === "cpu") {
      const cpu = cpuOf(finding);
      if (cpu) cpus.push({ ...at, value: cpu });
    } else if (finding.field === "gpu") {
      const gpu = gpuOf(finding, notebook);
      if (gpu) gpus.push({ ...at, value: gpu });
    } else if (finding.field === "ram") {
      const ram = readRam(text);
      const gb = ram ? ramCapacity(ram.gb, finding.read) : null;
      if (!gb || !RAM_TOTALS.has(gb)) continue;
      rams.push({ ...at, value: gb });
      const type = readRamType(text);
      if (type && readRamType(norm(finding.read)) === type) ramTypes.push({ ...at, value: type });
    } else if (finding.field === "storage") {
      const found = readStorage(text).flatMap((drive): Drive[] => {
        const gb = driveCapacity(drive.gb, finding.read);
        return gb ? [{ type: writtenDriveType(drive.type, finding.read), gb }] : [];
      });
      if (found.length) drives.push({ ...at, value: found });
    } else if (finding.field === "screen") {
      const inches = digitsHeld(finding.value, finding.read) ? readScreenInches(text, kind) : null;
      if (inches) screens.push({ ...at, value: inches });
    } else if (finding.field === "psu") {
      const watts = digitsHeld(finding.value, finding.read) ? readPsuWatts(text, true) : null;
      if (watts) psus.push({ ...at, value: watts });
    } else if (finding.field === "motherboard") {
      const chipset = chipsetOf(text);
      if (chipset && digitsHeld(chipset, finding.read)) chipsets.push({ ...at, value: chipset });
    }
  }

  const photos: PhotoSpecs["photos"] = {};
  const take = <T>(field: PhotoSpecField, settled: Candidate<T> | null): T | null => {
    if (!settled) return null;
    photos[field] = read.sent[settled.photo];
    return settled.value;
  };
  const cpu = take("cpu", settle(cpus, mergeCpu));
  const gpu = take("gpu", settle(gpus, mergeGpu));
  const ramGb = take("ram", settle(rams, mergeEqual as Merge<number>));
  const ramType = ramGb ? settle(ramTypes, mergeEqual as Merge<RamType>)?.value ?? null : null;
  const screenInches = take("screen", settle(screens, mergeEqual as Merge<number>));
  const psuWatts = take("psu", settle(psus, mergeEqual as Merge<number>));
  const chipset = take("chipset", settle(chipsets, mergeEqual as Merge<string>));

  // Los discos no se concilian entre rangos: una unidad por renglón, todas las del rango más alto.
  const top = Math.max(-1, ...drives.map((entry) => entry.rank));
  const storage: Drive[] = [];
  for (const entry of drives.filter((candidate) => candidate.rank === top)) {
    for (const drive of entry.value) {
      const twin = storage.find((other) => other.gb === drive.gb && (other.type === drive.type || other.type === "unknown" || drive.type === "unknown"));
      if (twin) {
        if (twin.type === "unknown") twin.type = drive.type;
        continue;
      }
      storage.push({ ...drive });
      photos.storage ??= read.sent[entry.photo];
    }
  }

  if (!cpu && !gpu && !ramGb && !storage.length && !screenInches && !psuWatts && !chipset) return null;
  return { cpu, gpu, ramGb, ramType, storage: storage.slice(0, 4), screenInches, psuWatts, chipset, photos };
}
