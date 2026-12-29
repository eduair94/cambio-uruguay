// One used-computer (or loose part) advert → the compact shape every computer tool
// returns, and its line of text. Dollars are the common scale; the advert's own price
// travels next to it.

import type { RawClosed } from "../closed.js";
import { compact, fmt, isoDay, money, PUBLIC_SITE, safeImage, truncate } from "../format.js";

export interface RawCpu {
  brand?: string;
  family?: string;
  model?: string | null;
  label?: string;
  year?: number | null;
  mobile?: boolean;
}

export interface RawGpu {
  label?: string;
  vramGb?: number | null;
  /** Not in the advert: the only memory that model was sold with. */
  vramInferred?: boolean;
  integrated?: boolean;
  year?: number | null;
}

export interface RawValuedPart {
  label?: string;
  estimated?: boolean;
  newUsd?: number | null;
  usedUsd?: number | null;
}

export interface RawComputer {
  closed?: RawClosed | null;
  slug: string;
  source?: string;
  url?: string;
  title?: string;
  image?: string | null;
  kind?: string;
  price?: number;
  currency?: string;
  priceUsd?: number;
  currencyInferred?: boolean;
  department?: string | null;
  city?: string | null;
  condition?: string | null;
  cpu?: RawCpu | null;
  gpu?: RawGpu | null;
  gpuDedicated?: boolean | null;
  ramGb?: number | null;
  ramType?: string | null;
  storage?: Array<{ type?: string; gb?: number }>;
  hasSsd?: boolean | null;
  screenInches?: number | null;
  includes?: { monitor?: boolean } | null;
  faults?: string[];
  detailRead?: boolean;
  valuation?: {
    parts?: RawValuedPart[];
    newTotalUsd?: number | null;
    usedTotalUsd?: number | null;
    missingNew?: string[];
    ratio?: number | null;
    verdict?: string | null;
    sameNew?: { label?: string; medianUsd?: number; n?: number } | null;
  } | null;
  comparables?: { label?: string; medianUsd?: number; n?: number } | null;
  opportunity?: { tier?: string; referenceUsd?: number; referenceLabel?: string; savingsPct?: number } | null;
  lastSeen?: string;
  publishedAt?: string;
}

export const COMPUTERS_PATH = "/computadoras-usadas-uruguay";

const KIND_LABEL: Record<string, string> = {
  notebook: "notebook",
  desktop: "PC de escritorio",
  "all-in-one": "all-in-one",
  "mini-pc": "mini PC",
  gpu: "placa de video",
  cpu: "procesador",
  ram: "memoria RAM",
  storage: "disco",
  motherboard: "mother",
  psu: "fuente",
  combo: "combo mother + procesador",
};

const CONDITION_LABEL: Record<string, string> = {
  new: "nuevo",
  "like-new": "como nuevo",
  good: "buen estado",
  fair: "estado aceptable",
};

const FAULT_LABEL: Record<string, string> = {
  "no-enciende": "no enciende",
  "no-da-video": "no da video",
  "para-repuesto": "para repuesto",
  pantalla: "pantalla",
  teclado: "teclado",
  bateria: "batería",
  bloqueada: "bloqueada",
  "sin-disco": "sin disco",
  "sin-cargador": "sin cargador",
  falla: "detalles o fallas",
};

const VERDICT_LABEL: Record<string, string> = {
  "muy-por-debajo": "muy por debajo de su referencia",
  "por-debajo": "por debajo de su referencia",
  parejo: "parejo con su referencia",
  "por-encima": "por encima de su referencia",
};

const SOURCE_LABEL: Record<string, string> = { facebook: "Facebook Marketplace", mercadolibre: "Mercado Libre" };

export function computerSiteUrl(slug: string): string {
  return `${PUBLIC_SITE}${COMPUTERS_PATH}/aviso/${encodeURIComponent(slug)}`;
}

/**
 * RAM as a fact. "MacBook Air 128GB" is the disk: reading it as memory would put it on top
 * of every list of machines with a lot of RAM.
 */
export function ramOf(c: RawComputer): number | undefined {
  const gb = c.ramGb ?? undefined;
  return gb !== undefined && c.kind === "notebook" && gb > 64 ? undefined : gb;
}

const capacity = (gb: number) => (gb >= 1000 ? `${fmt(gb / 1000, gb % 1000 >= 100 ? 1 : 0)} TB` : `${fmt(gb)} GB`);

export function storageText(storage: RawComputer["storage"]): string | undefined {
  const drives = (storage ?? []).filter((d) => d.gb);
  if (!drives.length) return undefined;
  return drives.map((d) => `${d.type && d.type !== "unknown" ? d.type.toUpperCase() : "disco"} ${capacity(d.gb!)}`).join(" + ");
}

/** «NVIDIA RTX 2060 6 GB»; «≈» when the advert does not say the memory and the model only had one. */
function gpuText(gpu: RawGpu | null | undefined): string | undefined {
  if (!gpu?.vramGb || !gpu.label || /\d\s*gb/i.test(gpu.label)) return gpu?.label;
  return `${gpu.label} ${gpu.vramInferred ? "≈" : ""}${gpu.vramGb} GB`;
}

export function compactComputer(c: RawComputer) {
  const ram = ramOf(c);
  return compact({
    key: c.slug,
    title: truncate(c.title, 120),
    // For clients that draw cards; computerLine never prints it.
    image: safeImage(c.image),
    kind: KIND_LABEL[c.kind ?? ""] ?? c.kind,
    priceUsd: c.priceUsd,
    listedAs: c.currency === "UYU" ? money(c.price, "UYU") : undefined,
    currencyInferred: c.currencyInferred || undefined,
    cpu: c.cpu?.label ?? undefined,
    cpuYear: c.cpu?.year ?? undefined,
    ramGb: ram,
    ramType: ram !== undefined ? c.ramType?.toUpperCase() : undefined,
    storage: storageText(c.storage),
    gpu: c.gpuDedicated ? gpuText(c.gpu) : undefined,
    screenInches: c.screenInches ?? undefined,
    includesMonitor: c.includes?.monitor || undefined,
    condition: CONDITION_LABEL[c.condition ?? ""],
    declaredFaults: c.faults?.length ? c.faults.map((f) => FAULT_LABEL[f] ?? f) : undefined,
    place: [...new Set([c.city, c.department].filter(Boolean))].join(", ") || undefined,
    source: SOURCE_LABEL[c.source ?? ""] ?? c.source,
    verdict: VERDICT_LABEL[c.valuation?.verdict ?? ""],
    similarMedianUsd: c.comparables?.medianUsd,
    similarCount: c.comparables?.n,
    opportunity: c.opportunity?.savingsPct
      ? compact({
          savingsPct: Math.round(c.opportunity.savingsPct * 100),
          referenceUsd: c.opportunity.referenceUsd,
          reference: c.opportunity.referenceLabel,
          evidence: c.opportunity.tier === "solida" ? "sólida" : "exploratoria",
        })
      : undefined,
    publishedAt: isoDay(c.publishedAt),
    lastSeen: isoDay(c.lastSeen),
    listingUrl: c.url,
    siteUrl: computerSiteUrl(c.slug),
  });
}

export type CompactComputer = ReturnType<typeof compactComputer>;

/** "PC Lenovo · PC de escritorio · US$ 166 ($ 7.000) · Intel Core i7-8700 (serie 2017) · 16 GB DDR4 · …" */
export function computerLine(c: CompactComputer): string {
  const bits = [
    c.kind ?? "",
    `${money(c.priceUsd, "USD")}${c.listedAs ? ` (${c.listedAs})` : ""}${c.currencyInferred ? " (moneda deducida)" : ""}`,
    c.cpu ? `${c.cpu}${c.cpuYear ? ` (serie ${c.cpuYear})` : ""}` : "",
    c.ramGb !== undefined ? `${fmt(c.ramGb)} GB${c.ramType ? ` ${c.ramType}` : ""}` : "",
    c.storage ?? "",
    c.gpu ?? "",
    c.condition ?? "",
    c.place ?? "",
    c.source ?? "",
    c.lastSeen ? `visto ${c.lastSeen}` : "",
  ].filter(Boolean);
  const flags = [
    c.opportunity
      ? `oportunidad: ${c.opportunity.savingsPct} % menos que su referencia (${c.opportunity.reference ?? "s/d"}: ${money(c.opportunity.referenceUsd, "USD")})`
      : "",
    c.verdict && !c.opportunity ? c.verdict : "",
    c.similarMedianUsd && !c.opportunity ? `iguales: mediana ${money(c.similarMedianUsd, "USD")} (${fmt(c.similarCount ?? 0)} avisos)` : "",
    c.declaredFaults ? `⚠ declara: ${c.declaredFaults.join(", ")}` : "",
  ].filter(Boolean);
  return `${c.title} · ${bits.join(" · ")}${flags.length ? ` · ${flags.join(" · ")}` : ""}\n  ${c.listingUrl ?? ""}\n  ficha: ${c.siteUrl}`;
}
