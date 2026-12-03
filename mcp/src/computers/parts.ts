// computer_part_prices: today's new and used price of each PC part in Uruguay, and what
// assembling a typical PC costs. One document for the whole table, filtered here.

import { compact, fmt, fold, matchesWords, money, siteUrl } from "../format.js";
import type { ToolOutput } from "../output.js";
import { TTL, type SiteApi } from "../site.js";
import { assertAvailable } from "./search.js";

interface RawPart {
  slug: string;
  label?: string;
  new?: { medianUsd?: number; n?: number; cheapest?: { title?: string; url?: string; priceUsd?: number } | null } | null;
  used?: { medianUsd?: number; minUsd?: number; n?: number } | null;
}

interface RawBuild {
  label?: string;
  parts?: Array<{ label?: string; newUsd?: number | null }>;
  totalUsd?: number | null;
}

interface PartsResponse {
  status?: string;
  generatedAt?: string;
  roles?: Array<{ role: string; parts?: RawPart[] }>;
  presets?: RawBuild[];
}

export interface PartPricesInput {
  text?: string;
  role?: string;
  limit?: number;
}

/** "16 GB" and "16gb" are the same capacity. */
const joinUnits = (s: string) => fold(s).replace(/(\d)\s+(gb|tb|w)\b/g, "$1$2");

function compactPart(p: RawPart) {
  const cheapest = p.new?.cheapest;
  return compact({
    part: p.label,
    newMedianUsd: p.new?.medianUsd,
    newOffers: p.new?.n,
    cheapestNew: cheapest ? compact({ priceUsd: cheapest.priceUsd, title: cheapest.title, url: cheapest.url }) : undefined,
    usedMedianUsd: p.used?.medianUsd,
    usedMinUsd: p.used?.minUsd,
    usedAdverts: p.used?.n,
  });
}

function partLine(p: ReturnType<typeof compactPart>): string {
  const cheapest = p.cheapestNew ? `; la más barata ${money(p.cheapestNew.priceUsd, "USD")}: ${p.cheapestNew.url}` : "";
  const fresh = p.newMedianUsd ? `nueva ${money(p.newMedianUsd, "USD")} (mediana de ${fmt(p.newOffers ?? 0)} ofertas${cheapest})` : "nueva sin precio medido";
  const used = p.usedMedianUsd
    ? `usada ${money(p.usedMedianUsd, "USD")} (mediana de ${fmt(p.usedAdverts ?? 0)} avisos, desde ${money(p.usedMinUsd, "USD")})`
    : "usada: muy pocos avisos para una mediana";
  return `• ${p.part}: ${fresh}; ${used}`;
}

export async function computerPartPrices(site: SiteApi, input: PartPricesInput): Promise<ToolOutput> {
  const res = await site.get<PartsResponse>("/api/computadoras/componentes", undefined, { ttlMs: TTL.catalog });
  assertAvailable(res.status);
  const url = siteUrl("/precios-componentes-pc-uruguay");
  const asOf = res.generatedAt?.slice(0, 10) ?? null;

  if (!input.text && !input.role) {
    const builds = (res.presets ?? []).map((p) =>
      compact({ name: p.label, totalNewUsd: p.totalUsd ?? undefined, parts: (p.parts ?? []).map((x) => `${x.label} ${money(x.newUsd, "USD")}`) })
    );
    return {
      text: [
        "Cuánto sale armar hoy una PC con piezas nuevas:",
        ...builds.map((b) => `• ${b.name}: ${money(b.totalNewUsd, "USD")} (${b.parts.join("; ")})`),
        `Todas las piezas: ${url}`,
      ].join("\n"),
      data: { builds, parts: [], asOf, siteUrl: url },
    };
  }

  const query = input.text ? joinUnits(input.text) : undefined;
  const found = (res.roles ?? [])
    .filter((r) => !input.role || r.role === input.role)
    .flatMap((r) => (r.parts ?? []).filter((p) => matchesWords(`${joinUnits(p.label ?? "")} ${p.slug}`, query)));
  const parts = found.slice(0, Math.max(1, Math.min(20, input.limit ?? 8))).map(compactPart);
  const lines = parts.map(partLine);
  if (!parts.length)
    lines.push('Esa pieza no tiene precio medido. Probá con menos palabras ("RTX 3060", "16 GB DDR4") o buscá avisos sueltos con search_used_computers.');
  lines.push(`Tabla completa: ${url}`);
  lines.push("SO-DIMM es la memoria de notebooks y mini PC; la de escritorio es DIMM. No son intercambiables, ni DDR3 con DDR4 o DDR5.");
  return { text: lines.join("\n"), data: { total: found.length, parts, asOf, siteUrl: url } };
}
