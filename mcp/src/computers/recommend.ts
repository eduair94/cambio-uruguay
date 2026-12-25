// recommend_used_computer: ranks the directory for what the machine is FOR. The site can
// filter by a number; it cannot say which of 400 adverts makes the best home server under
// US$ 400. The score orders the list, it is not a benchmark, and the answer says so.

import { fmt, money, siteUrl, type QueryValue } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
import { compactComputer, computerLine, COMPUTERS_PATH, ramOf, type RawComputer, type RawCpu, type RawGpu } from "./compact.js";
import { assertAvailable, type ComputersResponse } from "./search.js";

export const PURPOSES = ["servidor", "programacion", "oficina", "estudio", "gaming", "edicion"] as const;
export type Purpose = (typeof PURPOSES)[number];
export const MACHINE_KINDS = ["notebook", "desktop", "mini-pc", "all-in-one"] as const;
export type MachineKind = (typeof MACHINE_KINDS)[number];

export interface Profile {
  label: string;
  kinds: readonly MachineKind[];
  ramMin: number;
  ramIdeal: number;
  /** The CPU index (see cpuIndex) from which more power stops counting for this use. */
  cpuIdeal: number;
  /** Add up to 1. */
  weights: { cpu: number; ram: number; disk: number; gpu: number };
  needsGpu?: boolean;
  tips: readonly string[];
}

export const PROFILES: Record<Purpose, Profile> = {
  servidor: {
    label: "un servidor en casa",
    kinds: ["desktop", "mini-pc"],
    ramMin: 16,
    ramIdeal: 32,
    cpuIdeal: 14,
    weights: { cpu: 0.4, ram: 0.45, disk: 0.15, gpu: 0 },
    tips: [
      "Antes de comprar: que la BIOS permita encenderla sola cuando vuelve la luz, y cuántas ranuras de RAM tiene.",
      "Una placa de video dedicada sólo suma consumo en un equipo prendido las 24 horas.",
      "Si ya hay una PC con procesador de sobra, ampliarle la RAM puede salir menos que comprar otra: mirá computer_part_prices.",
    ],
  },
  programacion: {
    label: "programar",
    kinds: ["notebook", "desktop", "mini-pc"],
    ramMin: 16,
    ramIdeal: 32,
    cpuIdeal: 14,
    weights: { cpu: 0.45, ram: 0.35, disk: 0.2, gpu: 0 },
    tips: ["En una notebook preguntá por la batería y si la RAM está soldada."],
  },
  oficina: {
    label: "oficina",
    kinds: ["notebook", "desktop", "mini-pc", "all-in-one"],
    ramMin: 8,
    ramIdeal: 16,
    cpuIdeal: 7,
    weights: { cpu: 0.4, ram: 0.3, disk: 0.3, gpu: 0 },
    tips: ["Windows 11 pide Intel de 8ª generación o AMD Ryzen 2000 en adelante."],
  },
  estudio: {
    label: "estudiar",
    kinds: ["notebook"],
    ramMin: 8,
    ramIdeal: 16,
    cpuIdeal: 8,
    weights: { cpu: 0.4, ram: 0.3, disk: 0.3, gpu: 0 },
    tips: ["Preguntá cuánto dura la batería y si incluye el cargador original."],
  },
  gaming: {
    label: "jugar",
    kinds: ["desktop", "notebook"],
    ramMin: 16,
    ramIdeal: 16,
    cpuIdeal: 12,
    weights: { cpu: 0.25, ram: 0.1, disk: 0.1, gpu: 0.55 },
    needsGpu: true,
    tips: ["Pedí un video de un juego corriendo 10 minutos con la temperatura en pantalla, y la marca de la fuente."],
  },
  edicion: {
    label: "editar video y foto",
    kinds: ["desktop", "notebook"],
    ramMin: 16,
    ramIdeal: 32,
    cpuIdeal: 16,
    weights: { cpu: 0.4, ram: 0.3, disk: 0.1, gpu: 0.2 },
    tips: ["Editar video pide un SSD para el proyecto y otro disco para el archivo."],
  },
};

const FAMILY_TIER: Record<string, number> = {
  "core-i3": 1, "core-i5": 1.6, "core-i7": 2.1, "core-i9": 2.8,
  "core-ultra-5": 1.6, "core-ultra-7": 2.1, "core-ultra-9": 2.8,
  "ryzen-3": 1, "ryzen-5": 1.6, "ryzen-7": 2.1, "ryzen-9": 2.8,
  "apple-m": 2, xeon: 1.8, threadripper: 3.5,
  "intel-n": 0.5, celeron: 0.4, pentium: 0.5, athlon: 0.5, "a-series": 0.5, sempron: 0.3, fx: 0.9, phenom: 0.6, "core-2": 0.4,
  "core-m": 0.7, atom: 0.2, "amd-e": 0.25, "apple-a": 1.8,
};

/**
 * Rough power of a processor from what an advert lets us know: its tier, the year of its
 * series and whether it is a notebook part. A desktop Core i5 of 2018 is 10. Null without a
 * series year: "i7" alone covers fifteen years of processors.
 */
export function cpuIndex(cpu: RawCpu | null | undefined): number | null {
  const tier = FAMILY_TIER[cpu?.family ?? ""];
  if (!cpu?.year || !tier) return null;
  const notebookPart = cpu.mobile && cpu.brand !== "apple" ? 0.65 : 1;
  return 10 * (tier / 1.6) * 1.13 ** (cpu.year - 2018) * notebookPart;
}

/** 0 without a dedicated card; newer and with more memory is better. */
function gpuScore(gpu: RawGpu | null | undefined, dedicated: boolean): number {
  if (!dedicated || !gpu) return 0;
  const recent = Math.max(0, Math.min(1, ((gpu.year ?? 2014) - 2013) / 10));
  return recent * 0.6 + Math.min(1, (gpu.vramGb ?? 2) / 12) * 0.4;
}

/** An SSD, a drive of unknown type, only a hard disk, nothing declared. */
function diskScore(c: RawComputer): number {
  if (c.hasSsd) return 1;
  if (!c.storage?.length) return 0;
  return c.storage.some((d) => d.type === "unknown") ? 0.6 : 0.4;
}

/**
 * A price nobody sells that machine for: the deposit, a "consultar" typed as $ 3.000, dollars
 * read as pesos. Recommending one would put a decoy on top of every answer.
 */
export function implausiblePrice(c: RawComputer): boolean {
  const price = c.priceUsd ?? 0;
  if (price < 40) return true;
  const ratio = c.valuation?.ratio;
  if (typeof ratio === "number" && ratio < 0.45) return true;
  const modern = (c.cpu?.year ?? 0) >= 2019 || (c.gpuDedicated === true && (c.gpu?.year ?? 0) >= 2019);
  return modern && price < 100;
}

/** "Hyperx fury DDR4 16gb": loose memory filed as a desktop because its text names the PC it came from. */
function titleIsLoosePart(c: RawComputer): boolean {
  const title = c.title ?? "";
  return c.kind === "desktop" && /\b(memorias?|rams?|ddr\d|hyperx|vengeance)\b/i.test(title) && !/\b(pc|torre|compu\w*|equipo|gamer|i[3579]|ryzen|xeon)\b/i.test(title);
}

const DAY_MS = 86_400_000;
const OLD_ADVERT_DAYS = 45;

export function cautionsOf(c: RawComputer, now: number): string[] {
  const out: string[] = [];
  if (c.kind === "desktop" && /\b(kit|combo)\b/i.test(c.title ?? "")) out.push("el título dice kit o combo: puede venir sin gabinete, fuente o disco");
  if (!c.storage?.length) out.push("no declara disco");
  if (c.kind === "desktop" && !c.gpuDedicated && /\dK?F$/i.test(c.cpu?.model ?? "")) out.push("ese procesador no tiene video integrado: confirmá que traiga placa");
  if (c.detailRead === false) out.push("sólo se leyó el título: confirmá cada componente");
  const days = Math.floor((now - Date.parse(c.publishedAt ?? "")) / DAY_MS);
  if (days >= OLD_ADVERT_DAYS) out.push(`publicado hace ${days} días: preguntá si sigue en venta y negociá`);
  return out;
}

const cpuWord = (index: number) => (index >= 13 ? "muy bueno" : index >= 8 ? "bueno" : index >= 4 ? "básico" : "flojo");

function reasonsOf(c: RawComputer, cpu: number, ram: number, profile: Profile): string[] {
  return [
    `procesador ${cpuWord(cpu)}`,
    ram >= profile.ramIdeal ? `${fmt(ram)} GB de RAM, sin necesidad de ampliar` : `${fmt(ram)} GB de RAM alcanza; lo ideal para esto es ${profile.ramIdeal}`,
    c.hasSsd ? "tiene SSD" : "",
    c.opportunity?.savingsPct ? `pide ${Math.round(c.opportunity.savingsPct * 100)} % menos que su referencia` : "",
  ].filter(Boolean);
}

export interface Ranked {
  raw: RawComputer;
  score: number;
  reasons: string[];
}

/** Scores the machines that can do the job (0-100: 70 fitness, 20 unspent budget, 10 discount). */
export function rankComputers(pool: readonly RawComputer[], profile: Profile, ramMin: number, budgetUsd: number) {
  const skipped = { price: 0, unknown: 0 };
  const seen = new Set<string>();
  const ranked: Ranked[] = [];
  for (const c of pool) {
    // Sellers repost the same machine several times a week.
    const identity = [c.title?.trim().toLowerCase(), c.priceUsd, c.cpu?.label, c.ramGb].join("|");
    if (seen.has(identity)) continue;
    seen.add(identity);

    if (c.currencyInferred || implausiblePrice(c)) {
      skipped.price++;
      continue;
    }
    const ram = ramOf(c);
    const cpu = cpuIndex(c.cpu);
    if (ram === undefined || cpu === null || titleIsLoosePart(c)) {
      skipped.unknown++;
      continue;
    }
    const price = c.priceUsd ?? Infinity;
    if (c.faults?.length || price > budgetUsd || ram < ramMin || (profile.needsGpu && !c.gpuDedicated)) continue;

    const { weights } = profile;
    const fitness =
      weights.cpu * Math.min(1, cpu / profile.cpuIdeal) +
      weights.ram * Math.min(1, ram / profile.ramIdeal) +
      weights.disk * diskScore(c) +
      weights.gpu * gpuScore(c.gpu, c.gpuDedicated === true);
    const unspent = 1 - price / budgetUsd;
    const discount = Math.min(10, (c.opportunity?.savingsPct ?? 0) * 20);
    ranked.push({ raw: c, score: Math.round(fitness * 70 + unspent * 20 + discount), reasons: reasonsOf(c, cpu, ram, profile) });
  }
  ranked.sort((a, b) => b.score - a.score || (a.raw.priceUsd ?? 0) - (b.raw.priceUsd ?? 0) || a.raw.slug.localeCompare(b.raw.slug));
  return { ranked, skipped };
}

const PER_PAGE = 30;
/** Up to here a result is read whole; a bigger one is sampled from its most useful orders. */
const FULL_PAGES = 8;

async function readPool(site: SiteApi, params: Record<string, QueryValue>) {
  const get = (extra: Record<string, QueryValue>) =>
    site.get<ComputersResponse>("/api/computadoras", { ...params, ...extra }, { ttlMs: TTL.catalog });
  const first = await get({});
  assertAvailable(first.status);
  const total = first.total ?? 0;
  const pages = Math.ceil(total / (first.perPage ?? PER_PAGE));
  const rest = await Promise.all(
    pages <= FULL_PAGES
      ? Array.from({ length: Math.max(0, pages - 1) }, (_, i) => get({ pagina: i + 2 }))
      : ["precio_desc", "cpu_nuevo", "ahorro"].flatMap((orden) => [undefined, 2, 3].map((pagina) => get({ orden, pagina })))
  );
  const items = new Map([first, ...rest].flatMap((r) => r.items ?? []).map((c) => [c.slug, c]));
  return { total, items: [...items.values()], asOf: first.generatedAt?.slice(0, 10) ?? null };
}

export interface RecommendInput {
  purpose: Purpose;
  budgetUsd?: number;
  budgetUyu?: number;
  kinds?: MachineKind[];
  ramMinGb?: number;
  department?: string;
  limit?: number;
}

async function budgetInUsd(site: SiteApi, input: RecommendInput): Promise<number> {
  if (input.budgetUsd) return input.budgetUsd;
  if (!input.budgetUyu) throw new UserInputError("Falta el presupuesto: pasá budgetUsd (dólares) o budgetUyu (pesos).");
  const res = await site.get<ComputersResponse>("/api/computadoras", undefined, { ttlMs: TTL.catalog });
  const rate = res.coverage?.usdUyu;
  if (!rate) throw new UserInputError("No hay cotización para convertir los pesos: pasá budgetUsd.");
  return input.budgetUyu / rate;
}

export async function recommendUsedComputer(site: SiteApi, input: RecommendInput, now: number = Date.now()): Promise<ToolOutput> {
  const profile = PROFILES[input.purpose];
  const budget = Math.round(await budgetInUsd(site, input));
  if (budget < 40) throw new UserInputError("Con menos de US$ 40 no hay computadoras funcionando para comparar.");
  const kinds = input.kinds?.length ? [...new Set(input.kinds)] : profile.kinds;
  const ramMin = input.ramMinGb ?? profile.ramMin;
  const filters = {
    // The exact minimum is applied when ranking; the site only needs a step at or below it.
    ramMin: [32, 16, 8].find((step) => step <= ramMin),
    precioMaxUsd: budget,
    departamento: input.department,
    sinFallas: true,
    dedicada: profile.needsGpu,
  };
  const pools = await Promise.all(kinds.map((tipo) => readPool(site, { tipo, ...filters })));
  const pool = pools.flatMap((p) => p.items);
  const total = pools.reduce((sum, p) => sum + p.total, 0);
  const { ranked, skipped } = rankComputers(pool, profile, ramMin, budget);
  const items = ranked
    .slice(0, Math.max(1, Math.min(10, input.limit ?? 5)))
    .map((r) => ({ ...compactComputer(r.raw), score: r.score, reasons: r.reasons, cautions: cautionsOf(r.raw, now) }));
  const url = siteUrl(COMPUTERS_PATH, { tipo: kinds.length === 1 ? kinds[0] : undefined, ...filters });

  const leftOut = [
    skipped.price ? `${fmt(skipped.price)} con un precio no creíble o de moneda dudosa` : "",
    skipped.unknown ? `${fmt(skipped.unknown)} sin procesador o RAM claros` : "",
  ].filter(Boolean);
  const lines = [
    `Para ${profile.label}, hasta ${money(budget, "USD")}: comparé ${fmt(pool.length)} de ${fmt(total)} avisos sin fallas declaradas y con la RAM pedida.`,
    ...items.map((c, n) =>
      [`${n + 1}. ${computerLine(c)}`, `  por qué: ${c.reasons.join("; ")}`, c.cautions.length ? `  ojo: ${c.cautions.join("; ")}` : ""].filter(Boolean).join("\n")
    ),
    items.length ? "" : `Ninguna cumple. Subí el presupuesto, aceptá otro tipo de equipo o bajá la RAM mínima (${ramMin} GB).`,
    leftOut.length ? `Quedaron afuera ${leftOut.join(" y ")}.` : "",
    ...profile.tips,
    "El orden es una guía propia (gama y año del procesador, RAM, disco, placa y precio), no una prueba de rendimiento. Abrí las finalistas con get_used_computer y confirmá que sigan en venta.",
    `Ver en el sitio: ${url}`,
  ];
  return {
    text: lines.filter(Boolean).join("\n"),
    data: { purpose: input.purpose, budgetUsd: budget, total, compared: pool.length, skipped, items, asOf: pools[0]?.asOf ?? null, siteUrl: url },
  };
}
