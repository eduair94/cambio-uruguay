// Los armados de `/armar-pc-uruguay`: la mejor PC que se puede juntar hoy para cada uso, presupuesto y
// modo, con ofertas reales. Se calculan todos de una vez en una grilla: los pasos del control de
// presupuesto de la página SON esta grilla, así que el lector nunca espera un cálculo.
//
// «Mejor» es una cuenta por uso sobre los índices de `performance.ts`, no una opinión por modelo. El
// automático es conservador a propósito: sólo usa lo que se sabe compatible y ofertas creíbles; lo
// demás (una mother que pide BIOS nueva, una 1700 que no dice su RAM) lo elige el lector a mano.
import { isCredible } from "./offerPricing";
import { machineIndexOf, ramIndex } from "./performance";
import type { BuildGrid, BuildMode, BuildUse, PartOffer, PartRole, PartRow, PcBuild, RamType } from "./types";

const range = (from: number, to: number, step: number): number[] => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);
/** En dólares: de 50 en 50 hasta 1.500, de 100 en 100 hasta 3.000 y de 250 en 250 hasta 5.000. */
export const BUILD_BUDGETS: readonly number[] = [...range(300, 1500, 50), ...range(1600, 3000, 100), ...range(3250, 5000, 250)];
export const BUILD_USES: readonly BuildUse[] = ["juegos", "trabajo", "diseno", "oficina"];
export const BUILD_MODES: readonly BuildMode[] = ["nuevo", "mixto"];

/** La fuente y el disco van siempre nuevos: se gastan, y una fuente que falla se lleva a las demás. */
const ALWAYS_NEW: ReadonlySet<PartRole> = new Set(["psu", "storage", "cooler"]);
/** Chipsets de entrada: con un procesador de más de este índice sus fases quedan cortas. */
const ENTRY_CHIPSET = /^(a320|a520|a620|h[3-8]10)$/;
const ENTRY_BOARD_MAX_CPU = 70;
/** Sin placa de video alcanza con esto. */
const BASE_WATTS = 450;
/** La fuente que pide una placa supone un procesador común: uno de los más altos gasta esto de más. */
export const HUNGRY_CPU_WATTS = 100;

const STORAGE_INDEX: ReadonlyArray<readonly [number, number]> = [[2000, 100], [1000, 85], [480, 65], [240, 40]];
const storageIndexOf = (offer: PartOffer): number => (STORAGE_INDEX.find(([gb]) => (offer.facts.gb ?? 0) >= gb)?.[1] ?? 0) - (offer.facts.driveType === "nvme" ? 0 : 10);

interface Indexes {
  cpu: number;
  gpu: number;
  ram: number;
  storage: number;
}

/** Qué pesa en cada uso. `oficina` satura: a partir de cierto punto, gastar más no se nota. */
const USE_RULES: Record<BuildUse, { minRamGb: number; minDriveGb: number; discrete: boolean; value: (index: Indexes) => number }> = {
  // Un procesador muy por debajo de la placa la frena; uno muy por encima no la acelera.
  juegos: { minRamGb: 16, minDriveGb: 480, discrete: true, value: ({ cpu, gpu, ram, storage }) => 0.62 * gpu + 0.25 * Math.min(cpu, gpu + 10) + 0.08 * ram + 0.05 * storage - 0.5 * Math.max(0, gpu * 0.9 - cpu) },
  trabajo: { minRamGb: 16, minDriveGb: 240, discrete: true, value: ({ cpu, gpu, ram, storage }) => 0.6 * cpu + 0.05 * gpu + 0.25 * ram + 0.1 * storage },
  diseno: { minRamGb: 16, minDriveGb: 480, discrete: true, value: ({ cpu, gpu, ram, storage }) => 0.4 * cpu + 0.35 * gpu + 0.18 * ram + 0.07 * storage },
  oficina: { minRamGb: 8, minDriveGb: 240, discrete: false, value: ({ cpu, ram, storage }) => 0.55 * Math.min(cpu, 55) + 0.3 * Math.min(ram, 60) + 0.15 * Math.min(storage, 65) },
};
/**
 * Desde qué año una placa sigue recibiendo drivers para juegos (Nvidia cerró las GTX 900 y 1000 en
 * octubre de 2025; AMD dejó antes las RX 400, 500 y Vega en mantenimiento). Una más vieja entra al
 * armado sólo si rinde bastante más que las demás de su precio, y la página lo avisa.
 */
export const GPU_SUPPORTED_FROM = 2018;
const UNSUPPORTED_GPU_FACTOR = 0.8;
const gpuWorth = (gpu: PartOffer): number => gpu.score! * (gpu.facts.year && gpu.facts.year < GPU_SUPPORTED_FROM ? UNSUPPORTED_GPU_FACTOR : 1);
/** Menos de esta diferencia no se nota: gana el más barato. */
const SAME_VALUE = 0.75;

const cheapest = (offers: readonly PartOffer[]): PartOffer | null => offers.reduce<PartOffer | null>((best, offer) => (!best || offer.priceUsd < best.priceUsd ? offer : best), null);

/** Se queda con lo que mejora al gastar más: lo demás cuesta igual o más y rinde menos. */
function frontier<T extends { cost: number; score: number }>(items: readonly T[]): T[] {
  let best = -Infinity;
  return [...items].sort((a, b) => a.cost - b.cost || b.score - a.score).filter((item) => (item.score > best ? ((best = item.score), true) : false));
}

interface Platform {
  cost: number;
  score: number;
  cpu: PartOffer;
  board: PartOffer;
  /** Null: la caja del procesador trae el suyo. */
  cooler: PartOffer | null;
  ramType: RamType;
}
interface Graphics {
  cost: number;
  score: number;
  gpu: PartOffer | null;
  psu: PartOffer;
}

function platformsOf(cpus: readonly PartOffer[], boards: readonly PartOffer[], coolers: readonly PartOffer[]): { withGraphics: Platform[]; all: Platform[] } {
  const all: Platform[] = [];
  for (const cpu of cpus) {
    const cooler = cpu.facts.coolerIncluded ? null : cheapest(coolers.filter((entry) => (entry.facts.coolerLevel ?? 0) >= (cpu.facts.coolerLevel ?? 1)));
    if (!cpu.facts.coolerIncluded && !cooler) continue;
    const fits = boards.filter((board) => board.facts.ramType && cpu.facts.chipsets?.includes(board.facts.chipset ?? "") && !(cpu.score! > ENTRY_BOARD_MAX_CPU && ENTRY_CHIPSET.test(board.facts.chipset!)));
    for (const ramType of ["ddr3", "ddr4", "ddr5"] as const) {
      const board = cheapest(fits.filter((entry) => entry.facts.ramType === ramType));
      if (board) all.push({ cpu, board, cooler, ramType, cost: cpu.priceUsd + board.priceUsd + (cooler?.priceUsd ?? 0), score: cpu.score! });
    }
  }
  const byType = (items: Platform[]): Platform[] => (["ddr3", "ddr4", "ddr5"] as const).flatMap((type) => frontier(items.filter((item) => item.ramType === type)));
  return { withGraphics: byType(all.filter((item) => item.cpu.facts.graphics != null)), all: byType(all) };
}

interface Candidate {
  cost: number;
  value: number;
  parts: PartOffer[];
  build: () => PcBuild;
}

function candidatesFor(use: BuildUse, offers: readonly PartOffer[]): Candidate[] {
  const rule = USE_RULES[use];
  const of = (role: PartRole): PartOffer[] => offers.filter((offer) => offer.role === role);
  const box = cheapest(of("case"));
  if (!box) return [];
  const { withGraphics, all } = platformsOf(of("cpu").filter((offer) => offer.score != null), of("motherboard"), of("cooler"));
  const psu = (watts: number, certified: boolean): PartOffer | null => cheapest(of("psu").filter((offer) => (offer.facts.watts ?? 0) >= watts && (!certified || offer.facts.certified)));
  const basePsu = psu(BASE_WATTS, false);
  const graphicsWith = (extraWatts: number): Graphics[] => rule.discrete
    ? frontier(of("gpu").flatMap((gpu) => {
        const supply = gpu.score != null ? psu((gpu.facts.needsWatts ?? 0) + extraWatts, true) : null;
        return supply ? [{ gpu, psu: supply, cost: gpu.priceUsd + supply.priceUsd, score: gpuWorth(gpu) }] : [];
      }))
    : [];
  const discrete = { usual: graphicsWith(0), hungry: graphicsWith(HUNGRY_CPU_WATTS) };
  const solid = of("storage").filter((offer) => offer.facts.driveType !== "hdd" && (offer.facts.gb ?? 0) >= rule.minDriveGb && storageIndexOf(offer) > 0).map((drive) => ({ drive, cost: drive.priceUsd, score: storageIndexOf(drive) }));
  // Las dos fronteras: la general, y la de SATA para las mothers sin M.2.
  const drives = [...new Set([...frontier(solid), ...frontier(solid.filter(({ drive }) => drive.facts.driveType === "ssd"))])];
  const memories = of("ram").filter((offer) => !offer.facts.sodimm && (offer.facts.gb ?? 0) >= rule.minRamGb);
  const memoryByType = new Map((["ddr3", "ddr4", "ddr5"] as const).map((type) => [type, frontier(memories.filter((offer) => offer.facts.ramType === type).map((ram) => ({ ram, cost: ram.priceUsd, score: ramIndex(ram.facts.gb!) })))]));

  const out: Candidate[] = [];
  const add = (platform: Platform, graphics: Graphics): void => {
    for (const memory of memoryByType.get(platform.ramType) ?? []) {
      for (const drive of drives) {
        // Las mothers de DDR3 no traen el conector M.2 de un NVMe.
        if (platform.ramType === "ddr3" && drive.drive.facts.driveType === "nvme") continue;
        const gpuScore = graphics.gpu ? graphics.gpu.score! : platform.cpu.facts.graphics!;
        const cost = platform.cost + graphics.cost + memory.cost + drive.cost + box.priceUsd;
        const parts = [platform.cpu, ...(platform.cooler ? [platform.cooler] : []), platform.board, memory.ram, ...(graphics.gpu ? [graphics.gpu] : []), drive.drive, graphics.psu, box];
        out.push({
          cost,
          value: rule.value({ cpu: platform.score, gpu: graphics.gpu ? graphics.score : gpuScore, ram: memory.score, storage: drive.score }),
          parts,
          build: () => ({
            parts: parts.map((offer) => ({ role: offer.role, offer: offer.id, label: offer.label, priceUsd: offer.priceUsd, condition: offer.condition })),
            totalUsd: Math.round(cost),
            score: machineIndexOf({ cpu: platform.score, gpu: gpuScore, ramGb: memory.ram.facts.gb!, drive: drive.drive.facts.driveType ?? "unknown" }),
            cpuScore: platform.score,
            gpuScore,
          }),
        });
      }
    }
  };
  if (basePsu) for (const platform of withGraphics) add(platform, { gpu: null, psu: basePsu, cost: basePsu.priceUsd, score: 0 });
  for (const platform of all) for (const graphics of platform.cpu.facts.coolerLevel === 3 ? discrete.hungry : discrete.usual) add(platform, graphics);
  return out.sort((a, b) => a.cost - b.cost);
}

export function buildGrid(offers: readonly PartOffer[], table: ReadonlyMap<string, PartRow>, generatedAt: string): BuildGrid {
  const credible = offers.filter((offer) => isCredible(offer, table));
  const builds: PcBuild[] = [];
  const known = new Map<string, number>();
  const grid = {} as BuildGrid["grid"];
  for (const use of BUILD_USES) {
    grid[use] = {} as Record<BuildMode, number[]>;
    for (const mode of BUILD_MODES) {
      const pool = credible.filter((offer) => offer.condition === "new" || (mode === "mixto" && !ALWAYS_NEW.has(offer.role)));
      const candidates = candidatesFor(use, pool);
      grid[use][mode] = BUILD_BUDGETS.map((budget) => {
        const inside = candidates.filter((candidate) => candidate.cost <= budget);
        const best = Math.max(...inside.map((candidate) => candidate.value), -Infinity);
        // Ordenados por costo: el primero que rinde casi como el mejor es el más barato.
        const pick = inside.find((candidate) => candidate.value >= best - SAME_VALUE);
        if (!pick) return -1;
        const key = pick.parts.map((offer) => offer.id).join("|");
        let index = known.get(key);
        if (index === undefined) {
          index = builds.push(pick.build()) - 1;
          known.set(key, index);
        }
        return index;
      });
    }
  }
  return { generatedAt, budgets: [...BUILD_BUDGETS], builds, grid };
}
