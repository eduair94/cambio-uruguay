// Qué entra con qué al armar una PC: qué chipsets aceptan a un procesador (y cuáles piden una BIOS
// más nueva), qué RAM lleva una mother y cuánta fuente pide una placa de video.
//
// Es la compatibilidad que publican los fabricantes por serie, no modelo por modelo: un procesador
// que falta acá no se adivina, queda «sin verificar» y el armado automático no lo usa.
import { readRamType, socketOfChipset } from "./specs";
import { norm } from "./text";
import type { CpuIdentity, RamType } from "./types";

export interface BoardSupport {
  /** Chipsets que lo aceptan tal como salen de fábrica. */
  chipsets: string[];
  /** Chipsets que lo aceptan con una BIOS posterior al lanzamiento: hay que confirmarlo. */
  biosChipsets: string[];
}

const AM5 = ["a620", "b650", "b840", "b850", "x670", "x870"];
const LGA1700 = ["h610", "b660", "h670", "z690", "b760", "h770", "z790"];

function amdSupport(cpu: CpuIdentity): BoardSupport | null {
  if (cpu.socket === "AM5") return { chipsets: AM5, biosChipsets: [] };
  if (cpu.socket !== "AM4") return null;
  if (cpu.family === "athlon" || cpu.family === "a-series") return { chipsets: ["a320", "b350", "x370", "b450", "x470"], biosChipsets: [] };
  const model = cpu.model ?? "";
  const series = Number(/^(\d)\d{3}/.exec(model)?.[1] ?? 0);
  if (!series) return null;
  // Los G de la serie 3000 tienen núcleos de la 2000: ni la A520 ni la B550 los aceptan.
  if (series <= 2 || (series === 3 && /G/i.test(model))) return { chipsets: ["a320", "b350", "x370", "b450", "x470"], biosChipsets: series === 1 ? [] : ["x570"] };
  if (series === 3) return { chipsets: ["b450", "x470", "a520", "b550", "x570"], biosChipsets: ["a320", "b350", "x370"] };
  return { chipsets: ["a520", "b550", "x570"], biosChipsets: ["a320", "b350", "x370", "b450", "x470"] };
}

function intelSupport(cpu: CpuIdentity): BoardSupport | null {
  switch (cpu.socket) {
    case "LGA1851":
      return { chipsets: ["h810", "b860", "z890"], biosChipsets: [] };
    case "LGA1700":
      return cpu.generation === 12 ? { chipsets: LGA1700, biosChipsets: [] } : { chipsets: ["b760", "h770", "z790"], biosChipsets: ["h610", "b660", "h670", "z690"] };
    case "LGA1200":
      return cpu.generation === 11 ? { chipsets: ["h510", "b560", "h570", "z590"], biosChipsets: ["h470", "z490"] } : { chipsets: ["h410", "b460", "h470", "z490", "h510", "b560", "h570", "z590"], biosChipsets: [] };
    // El mismo zócalo con dos juegos de contactos: 6ª y 7ª no van en las 300, 8ª y 9ª sólo ahí.
    case "LGA1151":
      if (cpu.generation === 8 || cpu.generation === 9) return { chipsets: ["h310", "b360", "b365", "h370", "z370", "q370", "z390"], biosChipsets: [] };
      return { chipsets: ["b250", "h270", "z270", "q270", "h110", "b150", "h170", "z170", "q170"], biosChipsets: [] };
    case "LGA1150":
      return cpu.generation === 5 ? { chipsets: ["h97", "z97"], biosChipsets: [] } : { chipsets: ["h81", "b85", "h87", "z87", "h97", "z97"], biosChipsets: [] };
    case "LGA1155":
      return { chipsets: ["h61", "h67", "h77", "b75", "z77"], biosChipsets: [] };
    default:
      return null;
  }
}

export function boardSupportOf(cpu: CpuIdentity): BoardSupport | null {
  return cpu.brand === "amd" ? amdSupport(cpu) : cpu.brand === "intel" ? intelSupport(cpu) : null;
}

/** La RAM de una mother: la que dice su título («D4», «DDR5»); si no, la del zócalo cuando hay una sola. */
export function boardRamType(title: string, chipset: string | null): RamType | null {
  const t = norm(title);
  const short = /(?<![a-z0-9])d([45])(?![a-z0-9])/.exec(t);
  const written = readRamType(t) ?? (short ? (`ddr${short[1]}` as RamType) : null);
  if (written) return written;
  switch (socketOfChipset(chipset)) {
    case "AM5":
    case "LGA1851":
      return "ddr5";
    case "AM4":
    case "LGA1200":
    case "LGA1151":
      return "ddr4";
    case "LGA1150":
    case "LGA1155":
      return "ddr3";
    default:
      // Las 1700 se fabricaron con las dos: sin que lo diga, no se sabe.
      return null;
  }
}
