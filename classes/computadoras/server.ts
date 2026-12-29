// Cuánta electricidad gasta una computadora prendida las 24 horas y qué tan buena es como servidor
// en casa: los órdenes «Mejor para servidor», «Menor gasto de luz»… de /computadoras-usadas-uruguay.
//
// Nadie enchufó estas máquinas a un medidor. Es una ESTIMACIÓN en el enchufe por tipo de equipo,
// procesador, placa y discos declarados, y la página lo dice. De dónde sale:
//  - Reposo de lo moderno de marca (notebook, mini PC, all-in-one, PC de oficina): los watts medidos
//    que publica Energy Star (data.energystar.gov, 1.857 equipos leídos el 27/12/2026: notebook 4-6 W,
//    mini PC 5-8 W, PC de oficina 10-26 W, all-in-one 15-17 W). Lo usado es más viejo: va por encima.
//  - Una PC armada gasta más en reposo que una de marca: fuente ATX, mother y chipset.
//  - A pleno: el límite de potencia que publica el fabricante de cada procesador y placa.
//
// Reglas, las mismas que en `performance.ts`: sin procesador identificado no hay estimación, y un «i5»
// a secas queda marcado `approx`. La plata NO está acá: el job guarda watts y el sitio los pasa a pesos
// con la tarifa vigente de UTE (`app/utils/householdBills.ts`), así un ajuste no espera otra corrida.
import { gpuModelSlug } from "./gpu";
import { cpuLevelOf, dedicatedRawOf, ramIndex, storageIndexOf } from "./performance";
import { isMachineKind, type ComputerSpecs, type Fault, type Power, type ServerFit } from "./types";

type Cpu = NonNullable<ComputerSpecs["cpu"]>;
type Machine = Pick<ComputerSpecs, "kind" | "brand" | "cpu" | "gpu" | "ramGb" | "storage" | "faults">;

/**
 * Cuánto de un procesador a pleno trabaja, en promedio, un servidor de casa. Medido el 27/12/2026 en
 * la notebook que hace de servidor del dueño (i7-7700HQ, siete días): 16 %.
 */
export const SERVER_LOAD = 0.15;
/** Cuánto pesa cada cosa en el índice de servidor. Suman 1. La placa de video no suma: sólo gasta. */
export const SERVER_WEIGHTS = { cpu: 0.4, ram: 0.3, power: 0.2, storage: 0.1 } as const;
/** El mínimo para decir «sirve de servidor»: un i5 de 4ª de escritorio y 8 GB corren varios servicios. */
export const SERVER_MIN = { cpuRaw: 5_000, ramGb: 8 } as const;
/**
 * El kWh que se le suma a un hogar (UTE, Residencial Simple, escalón 101-600 kWh con IVA) y los años
 * de uso, sólo para ordenar «Servidor: rinde más por su costo». `app_mirror.test.ts` lo coteja con la
 * tarifa del sitio.
 */
export const SERVER_KWH_UYU = 10.73;
export const SERVER_YEARS = 3;

/** Con esto declarado no es un servidor hasta que se arregle. Una pantalla rota o sin batería, sí. */
const NOT_A_SERVER: readonly Fault[] = ["no-enciende", "no-da-video", "para-repuesto", "bloqueada", "falla"];

/** Las que se compran armadas: fuente chica y mother propia, la mitad de reposo que una armada. */
const OFFICE_BRAND = /^(?:hp|dell|lenovo|acer|fujitsu|ibm)$/i;

const suffixOf = (model: string | null): string => (model ?? "").replace(/^[^a-z]*\d+/i, "").toLowerCase();
const tierOf = (family: string): number => Number(family.slice(-1)) || 5;
const isRyzen = (cpu: Cpu): boolean => /^ryzen-/.test(cpu.family);
const seriesOf = (cpu: Cpu): number => Number((cpu.model ?? "")[0]) || 0;

/** El reposo de una PC de escritorio sin placa dedicada y con un disco SSD. */
function desktopIdle(cpu: Cpu, office: boolean): number {
  const year = cpu.year ?? 2012;
  if (cpu.brand === "apple") return 6;
  if (cpu.family === "threadripper") return 100;
  // Un Xeon E3 es un i5 con otro nombre; los demás, y el que no dice cuál, van en una torre de trabajo.
  if (cpu.family === "xeon") return /^E3/i.test(cpu.model ?? "") ? (office ? 25 : 38) : 75;
  if (cpu.family === "core-2") return office ? 45 : 60;
  if (cpu.family === "fx" || cpu.family === "phenom") return 65;
  if (isRyzen(cpu)) {
    const series = seriesOf(cpu);
    const apu = /^g/.test(suffixOf(cpu.model));
    if (office || apu) return office ? 18 : 28;
    // Desde la serie 3000 el controlador de memoria es otro chip que no descansa.
    return series >= 7 ? 50 : series >= 3 ? 45 : 40;
  }
  if (cpu.brand === "amd") return office ? 30 : 42;
  if (cpu.family === "intel-n" || (cpu.family === "celeron" && /^[JN]/i.test(cpu.model ?? ""))) return 10;
  if (year <= 2010) return office ? 42 : 60;
  if (year <= 2012) return office ? 28 : 42;
  return office ? 18 : year >= 2021 ? 38 : 32;
}

/** El reposo de la máquina en el enchufe, con la pantalla apagada y sin contar placa ni discos rígidos. */
function platformIdle(specs: Machine, cpu: Cpu): number {
  const suffix = suffixOf(cpu.model);
  const old = (cpu.year ?? 2012) <= 2012;
  switch (specs.kind) {
    case "notebook":
      if (cpu.brand === "apple") return 4;
      return old ? 14 : /^h|^mq|^k/.test(suffix) ? 10 : 7;
    case "mini-pc":
      return cpu.brand === "apple" ? 5 : old ? 18 : /^h/.test(suffix) ? 12 : 10;
    case "all-in-one":
      return cpu.brand === "apple" ? 8 : old ? 30 : 18;
    default:
      return desktopIdle(cpu, OFFICE_BRAND.test(specs.brand ?? "") && !dedicatedOf(specs));
  }
}

/** Lo que el procesador suma a pleno, en watts del chip (límite sostenido del fabricante, redondeado). */
function cpuWatts(cpu: Cpu, kind: Machine["kind"]): number {
  const suffix = suffixOf(cpu.model);
  const generation = cpu.generation ?? 0;
  if (cpu.brand === "apple") return /ultra/i.test(cpu.model ?? "") ? 110 : /max/i.test(cpu.model ?? "") ? 60 : /pro/i.test(cpu.model ?? "") ? 40 : 22;
  // «m7-6Y75»: la letra va adelante, así que el sufijo no sirve para reconocerlo.
  if (cpu.family === "core-m") return 8;
  if (cpu.family === "intel-n" || cpu.family === "atom" || cpu.family === "amd-e") return 12;
  const mobile = cpu.mobile || (kind === "notebook" && !/^k|^x|^t/.test(suffix));
  if (mobile) {
    if (/^hx/.test(suffix)) return 130;
    if (/^h|^mq|^qm/.test(suffix)) return isRyzen(cpu) || (generation > 0 && generation < 11) ? 50 : 80;
    if (suffix === "y") return 8;
    if (suffix === "p") return 45;
    if (/^m/.test(suffix)) return 35;
    return generation >= 12 ? 35 : 22;
  }
  const tier = tierOf(cpu.family);
  if (/^core-ultra-/.test(cpu.family)) return /^k/.test(suffix) ? (tier === 5 ? 160 : 240) : 120;
  if (/^core-i[3579]$/.test(cpu.family)) {
    if (suffix === "t") return 40;
    if (/^k/.test(suffix)) return generation >= 12 ? (tier === 5 ? 160 : tier === 7 ? 225 : 253) : generation >= 10 ? 190 : generation >= 8 ? 125 : 95;
    if (generation >= 12) return tier === 3 ? 65 : tier === 5 ? 100 : tier === 7 ? 160 : 200;
    if (generation >= 10) return tier === 3 ? 60 : tier === 5 ? 80 : 130;
    return generation === 1 ? 90 : tier === 3 ? 50 : tier === 5 ? 65 : 80;
  }
  if (isRyzen(cpu)) {
    const x = /^x/.test(suffix);
    if (/^g/.test(suffix)) return 70;
    if (seriesOf(cpu) >= 7) return suffix === "x3d" ? (tier === 9 ? 160 : 110) : x ? (tier === 9 ? 200 : 125) : 85;
    if (tier === 9) return 140;
    return x && tier === 7 ? 125 : 80;
  }
  switch (cpu.family) {
    case "threadripper": return 260;
    case "xeon": return /^E3/i.test(cpu.model ?? "") ? 75 : 115;
    case "fx": return 125;
    case "phenom": return 110;
    case "core-2": return 70;
    case "celeron":
    case "pentium": return /^[JN]/i.test(cpu.model ?? "") ? 10 : 45;
    default: return 65;
  }
}

/** El consumo de catálogo de cada placa de escritorio (TGP / TBP del fabricante), en watts. */
const GPU_WATTS: Record<string, number> = {
  "gt-710": 19, "gt-730": 40, "gt-1030": 30, "gtx-750": 55, "gtx-750-ti": 60, "gtx-760": 170, "gtx-770": 230, "gtx-780": 250, "gtx-780-ti": 250,
  "gtx-950": 90, "gtx-960": 120, "gtx-970": 145, "gtx-980": 165, "gtx-980-ti": 250,
  "gtx-1050": 75, "gtx-1050-ti": 75, "gtx-1060": 120, "gtx-1070": 150, "gtx-1070-ti": 180, "gtx-1080": 180, "gtx-1080-ti": 250,
  "gtx-1630": 75, "gtx-1650": 75, "gtx-1650-super": 100, "gtx-1660": 120, "gtx-1660-super": 125, "gtx-1660-ti": 120,
  "rtx-2060": 160, "rtx-2060-super": 175, "rtx-2070": 175, "rtx-2070-super": 215, "rtx-2080": 215, "rtx-2080-super": 250, "rtx-2080-ti": 250,
  "rtx-3050": 130, "rtx-3060": 170, "rtx-3060-ti": 200, "rtx-3070": 220, "rtx-3070-ti": 290, "rtx-3080": 320, "rtx-3080-ti": 350, "rtx-3090": 350, "rtx-3090-ti": 450,
  "rtx-4060": 115, "rtx-4060-ti": 160, "rtx-4070": 200, "rtx-4070-super": 220, "rtx-4070-ti": 285, "rtx-4080": 320, "rtx-4080-super": 320, "rtx-4090": 450,
  "rtx-5050": 130, "rtx-5060": 145, "rtx-5060-ti": 180, "rtx-5070": 250, "rtx-5070-ti": 300, "rtx-5080": 360, "rtx-5090": 575,
  "rx-460": 75, "rx-470": 120, "rx-480": 150, "rx-550": 50, "rx-560": 75, "rx-570": 150, "rx-580": 185, "rx-590": 225,
  "rx-5500-xt": 130, "rx-5600-xt": 160, "rx-5700": 180, "rx-5700-xt": 225, "rx-6400": 53, "rx-6500-xt": 107, "rx-6600": 132, "rx-6600-xt": 160, "rx-6650-xt": 180,
  "rx-6700-xt": 230, "rx-6750-xt": 250, "rx-6800": 250, "rx-6800-xt": 300, "rx-6900-xt": 300, "rx-6950-xt": 335,
  "rx-7600": 165, "rx-7600-xt": 190, "rx-7700-xt": 245, "rx-7800-xt": 263, "rx-7900-gre": 260, "rx-7900-xt": 315, "rx-7900-xtx": 355,
  "rx-9060-xt": 160, "rx-9070": 220, "rx-9070-xt": 304, "rx-vega-56": 210, "rx-vega-64": 295,
  "arc-a380": 75, "arc-a580": 185, "arc-a750": 225, "arc-a770": 225, "arc-b570": 150, "arc-b580": 190,
};

const dedicatedOf = (specs: Pick<Machine, "gpu">) => (specs.gpu && !specs.gpu.integrated ? specs.gpu : null);

/** Lo que gasta la placa dedicada: sin hacer nada (`idle`) y a pleno (`full`, null si no está en la tabla). */
function gpuWatts(specs: Machine): { idle: number; full: number | null } | null {
  const gpu = dedicatedOf(specs);
  if (!gpu) return null;
  const raw = dedicatedRawOf(gpu) ?? 0;
  // La de notebook se apaga sola cuando no se usa.
  if (specs.kind === "notebook" || gpu.mobile) return { idle: 2, full: raw >= 8_000 ? 100 : raw >= 3_000 ? 60 : 30 };
  const full = GPU_WATTS[gpuModelSlug(gpu) ?? ""] ?? null;
  const size = full ?? (raw >= 1_500 ? 100 : 45);
  return { idle: size >= 280 ? 20 : size >= 100 ? 12 : 7, full };
}

/** Una fuente de PC pierde más que el cargador de una notebook: del chip al enchufe. */
const wallLoss = (kind: Machine["kind"]): number => (kind === "desktop" ? 1.18 : 1.12);

/**
 * Los watts en el enchufe de una máquina: en reposo, de promedio como servidor, con el procesador a
 * pleno y con la placa también a pleno. Null sin procesador identificado o en una pieza suelta.
 */
export function powerOf(specs: Machine): Power | null {
  const { kind, cpu } = specs;
  if (!kind || !isMachineKind(kind) || !cpu) return null;
  const level = cpuLevelOf(specs);
  if (!level) return null;
  const gpu = gpuWatts(specs);
  const hdds = specs.storage.filter((drive) => drive.type === "hdd").length;
  const idle = platformIdle(specs, cpu) + (gpu?.idle ?? 0) + hdds * (kind === "desktop" ? 5 : 2);
  const work = cpuWatts(cpu, kind) * wallLoss(kind);
  const load = idle + work;
  return {
    idleW: Math.round(idle),
    averageW: Math.round(idle + SERVER_LOAD * work),
    loadW: Math.round(load),
    fullW: gpu?.full ? Math.round(load + (gpu.full - gpu.idle) * wallLoss(kind)) : null,
    approx: level.approx,
  };
}

/** El índice de consumo: 100 con 8 W o menos, 0 con 150 W o más. Logarítmico: de 20 a 40 W duele igual que de 40 a 80. */
const powerIndex = (watts: number): number => Math.max(0, Math.min(100, Math.round(100 * (1 - Math.log(Math.max(8, watts) / 8) / Math.log(150 / 8)))));
/** Puntos de procesador por watt del equipo más eficiente a la venta (un Mac mini con chip M). */
const EFFICIENCY_REF = 3_000;

/**
 * Qué tan buena es como servidor en casa. Null si el aviso no dice el procesador o si declara una falla
 * que no la deja andar. Una memoria no declarada cuenta como la más chica, igual que en `performanceOf`.
 */
export function serverOf(specs: Machine, priceUsd: number, usdUyu: number): ServerFit | null {
  const power = powerOf(specs);
  const level = cpuLevelOf(specs);
  if (!power || !level || specs.faults.some((fault) => NOT_A_SERVER.includes(fault))) return null;
  const cpu = Math.max(1, Math.min(100, Math.round(100 * Math.sqrt(level.raw / 68_000))));
  const ram = ramIndex(specs.ramGb);
  const storage = storageIndexOf(specs.storage);
  const saving = powerIndex(power.averageW);
  const weights = SERVER_WEIGHTS;
  // Un Xeon con su modelo escrito es un procesador concreto aunque su puntaje sea aproximado.
  const enough = !!specs.cpu?.model && level.raw >= SERVER_MIN.cpuRaw && (specs.ramGb ?? 0) >= SERVER_MIN.ramGb;
  // Lo que cuesta de verdad: comprarla y tenerla prendida tres años. La capacidad es la media geométrica
  // de procesador y memoria, porque el doble de una sola no es el doble de servidor.
  const electricityUsd = usdUyu > 0 ? (((power.averageW * 24 * 365 * SERVER_YEARS) / 1000) * SERVER_KWH_UYU) / usdUyu : 0;
  const capacity = Math.sqrt((level.raw / 1000) * (specs.ramGb ?? 0));
  return {
    score: Math.round(weights.cpu * cpu + weights.ram * ram + weights.power * saving + weights.storage * storage),
    cpu,
    ram: specs.ramGb ? ram : null,
    power: saving,
    storage: specs.storage.length ? storage : null,
    efficiency: Math.max(1, Math.min(100, Math.round(100 * Math.sqrt(level.raw / power.averageW / EFFICIENCY_REF)))),
    value: enough && electricityUsd > 0 ? Math.round((10_000 * capacity) / (priceUsd + electricityUsd)) / 10 : null,
    fit: enough,
  };
}
