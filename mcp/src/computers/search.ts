// Directory, opportunities and one advert of cambio-uruguay.com's used computers. Names the
// person says ("RTX 3060", "i7-8700") become the site's identities here.

import { closedNotice } from "../closed.js";
import { compact, fmt, fold, money, sellerText, siteUrl, slugify, type QueryValue } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { SiteError, TTL, type SiteApi } from "../site.js";
import { findGames, needsLine } from "./games.js";
import { compactComputer, computerLine, COMPUTERS_PATH, type RawComputer } from "./compact.js";

export interface ComputersResponse {
  status?: string;
  generatedAt?: string;
  total?: number;
  page?: number;
  perPage?: number;
  items?: RawComputer[];
  coverage?: { usdUyu?: number } | null;
}

/** The site only accepts these steps; any other value is silently ignored there. */
export const STEPS = {
  ramMinGb: [4, 6, 8, 12, 16, 24, 32, 48, 64],
  cpuYearMin: [2015, 2018, 2020, 2022, 2024],
  diskMinGb: [256, 512, 1000],
  vramMinGb: [4, 6, 8, 12],
  sinceDays: [1, 3, 7, 30],
} as const;

/** A minimum goes down to the step below, so nothing that qualifies is hidden. */
export function stepDown(value: number | undefined, steps: readonly number[]): number | undefined {
  return value === undefined ? undefined : steps.filter((s) => s <= value).at(-1);
}

/** "Last N days" goes up, for the same reason. */
export function stepUp(value: number | undefined, steps: readonly number[]): number | undefined {
  return value === undefined ? undefined : steps.find((s) => s >= value);
}

/** "NVIDIA RTX 3060 Ti" → "gpu:rtx-3060-ti"; "Intel Core i7-8700" → "cpu:i7-8700". */
export function pieceSlug(role: "cpu" | "gpu", name: string | undefined): string | undefined {
  if (!name) return undefined;
  const bare = fold(name)
    .replace(/^(cpu|gpu):/, "")
    .replace(/\b(nvidia|geforce|radeon|amd|intel|core)\b/g, " ");
  const slug = slugify(bare);
  return slug ? `${role}:${slug}` : undefined;
}

/** The site reads "380.5" as 3805: amounts travel as whole dollars. */
export const wholeUsd = (n: number | undefined) => (n === undefined ? undefined : Math.max(1, Math.round(n)));

/** The site answers 200 with an empty list when its database is down: that is not "there are none". */
export function assertAvailable(status: string | undefined): void {
  if (status === "unavailable") throw new SiteError(503, "El directorio de computadoras no está disponible ahora; reintentá en unos minutos.");
}

const clamp = (value: number | undefined, fallback: number, max: number) => Math.max(1, Math.min(max, value ?? fallback));

export interface ComputerSearchInput {
  text?: string;
  kind?: string;
  brand?: string;
  cpuBrand?: string;
  cpuFamily?: string;
  cpu?: string;
  gpu?: string;
  dedicatedGpu?: boolean;
  vramMinGb?: number;
  ramMinGb?: number;
  ramType?: string;
  ssd?: boolean;
  diskMinGb?: number;
  cpuYearMin?: number;
  priceMinUsd?: number;
  priceMaxUsd?: number;
  department?: string;
  source?: string;
  /** Site slugs of the games it has to run, already resolved (`games.ts`). */
  gameSlugs?: string[];
  gamesRecommended?: boolean;
  noDeclaredFaults?: boolean;
  onlyOpportunities?: boolean;
  sinceDays?: number;
  sort?: string;
  page?: number;
  limit?: number;
}

export const COMPUTER_SORTS: Record<string, { value: string; label: string }> = {
  recent: { value: "recientes", label: "más recientes" },
  opportunity: { value: "oportunidad", label: "mejor oportunidad" },
  price_asc: { value: "precio_asc", label: "más baratas" },
  price_desc: { value: "precio_desc", label: "más caras" },
  best_value: { value: "relacion", label: "mejor precio contra su referencia" },
  savings: { value: "ahorro", label: "mayor ahorro" },
  ram: { value: "ram", label: "más RAM" },
  newest_cpu: { value: "cpu_nuevo", label: "procesador más nuevo" },
  disk: { value: "disco", label: "más disco" },
};

export function computerSearchParams(input: ComputerSearchInput): Record<string, QueryValue> {
  return {
    q: input.text,
    tipo: input.kind,
    marcaEquipo: input.brand,
    marca: input.cpuBrand,
    familia: input.cpuFamily ? slugify(input.cpuFamily) : undefined,
    procesador: pieceSlug("cpu", input.cpu),
    placa: pieceSlug("gpu", input.gpu),
    dedicada: input.dedicatedGpu,
    vramMin: stepDown(input.vramMinGb, STEPS.vramMinGb),
    ramMin: stepDown(input.ramMinGb, STEPS.ramMinGb),
    ramTipo: input.ramType,
    ssd: input.ssd,
    discoMin: stepDown(input.diskMinGb, STEPS.diskMinGb),
    cpuAnio: stepDown(input.cpuYearMin, STEPS.cpuYearMin),
    precioMinUsd: wholeUsd(input.priceMinUsd),
    precioMaxUsd: wholeUsd(input.priceMaxUsd),
    departamento: input.department,
    fuente: input.source,
    juego: input.gameSlugs?.length ? input.gameSlugs.join(",") : undefined,
    juegoNivel: input.gameSlugs?.length && input.gamesRecommended ? "rec" : undefined,
    sinFallas: input.noDeclaredFaults,
    oportunidad: input.onlyOpportunities,
    dias: stepUp(input.sinceDays, STEPS.sinceDays),
    // The directory opens with the best opportunities: this tool's own default always travels.
    orden: COMPUTER_SORTS[input.sort ?? "recent"]?.value,
    pagina: input.page && input.page > 1 ? input.page : undefined,
  };
}

/** "asked → used" for every value the site's steps changed, so the total is not read as theirs. */
function adjustments(input: ComputerSearchInput, params: Record<string, QueryValue>): string[] {
  const pairs: Array<[string, number | undefined, QueryValue]> = [
    ["RAM mínima (GB)", input.ramMinGb, params.ramMin],
    ["disco mínimo (GB)", input.diskMinGb, params.discoMin],
    ["memoria de video mínima (GB)", input.vramMinGb, params.vramMin],
    ["año mínimo del procesador", input.cpuYearMin, params.cpuAnio],
    ["días", input.sinceDays, params.dias],
  ];
  return pairs
    .filter(([, asked, used]) => asked !== undefined && asked !== used)
    .map(([label, asked, used]) => `${label}: ${asked} → ${used ?? "sin filtro"}`);
}

export async function searchUsedComputers(site: SiteApi, { games: names, ...asked }: ComputerSearchInput & { games?: string[] }): Promise<ToolOutput> {
  const games = names?.length ? await findGames(site, names) : [];
  const input: ComputerSearchInput = games.length ? { ...asked, gameSlugs: games.map((game) => game.slug) } : asked;
  const params = computerSearchParams(input);
  const res = await site.get<ComputersResponse>("/api/computadoras", params, { ttlMs: TTL.search });
  assertAvailable(res.status);
  const items = (res.items ?? []).slice(0, clamp(input.limit, 10, 30)).map(compactComputer);
  const url = siteUrl(COMPUTERS_PATH, params);
  const changes = adjustments(input, params);
  const lines = [
    `${fmt(res.total ?? 0)} avisos coinciden (orden: ${COMPUTER_SORTS[input.sort ?? "recent"]?.label ?? input.sort}).`,
    ...items.map((c, n) => `${n + 1}. ${computerLine(c)}`),
  ];
  if (games.length)
    lines.push(`Juegos: ${games.map(needsLine).join(" | ")}. Sólo entran los avisos que declaran piezas que llegan a lo ${input.gamesRecommended ? "recomendado" : "mínimo"}.`);
  const onlyMin = input.gamesRecommended ? games.filter((game) => !game.rec).map((game) => game.name) : [];
  if (onlyMin.length) lines.push(`No publican requisitos recomendados y se miraron con los mínimos: ${onlyMin.join(", ")}.`);
  if (changes.length) lines.push(`Ajustado a los escalones del directorio: ${changes.join("; ")}.`);
  if (!items.length) lines.push("Sin resultados: sacá el modelo exacto, bajá la RAM mínima o subí el presupuesto.");
  lines.push(`Ver en el sitio: ${url}`);
  lines.push("Un filtro sólo encuentra avisos que declaran ese dato. Son precios pedidos: confirmá disponibilidad y componentes con el vendedor.");
  return {
    text: lines.join("\n"),
    data: { total: res.total ?? 0, page: res.page ?? 1, items, asOf: res.generatedAt?.slice(0, 10) ?? null, siteUrl: url },
  };
}

export interface ComputerDealsInput {
  kind?: string;
  evidence?: string;
  brand?: string;
  priceMaxUsd?: number;
  source?: string;
  sort?: "savings" | "price_asc" | "recent";
  page?: number;
  limit?: number;
}

const DEAL_SORT = { savings: undefined, price_asc: "precio", recent: "recientes" } as const;

export async function findComputerOpportunities(site: SiteApi, input: ComputerDealsInput): Promise<ToolOutput> {
  const params: Record<string, QueryValue> = {
    tipo: input.kind,
    evidencia: input.evidence,
    marcaEquipo: input.brand,
    precioMaxUsd: wholeUsd(input.priceMaxUsd),
    fuente: input.source,
    orden: DEAL_SORT[input.sort ?? "savings"],
    pagina: input.page && input.page > 1 ? input.page : undefined,
  };
  const res = await site.get<ComputersResponse>("/api/computadoras/oportunidades", params, { ttlMs: TTL.search });
  assertAvailable(res.status);
  const items = (res.items ?? []).slice(0, clamp(input.limit, 8, 24)).map(compactComputer);
  const url = siteUrl("/oportunidades-computadoras-usadas-uruguay", params);
  return {
    text: [
      `${fmt(res.total ?? 0)} avisos piden entre 15 % y 55 % menos que su referencia (sus piezas usadas, máquinas iguales o la misma pieza).`,
      ...items.map((c, n) => `${n + 1}. ${computerLine(c)}`),
      `Ver en el sitio: ${url}`,
      "No es una tasación: un precio bajo puede esconder una falla que el aviso no dice. Probala antes de pagar.",
    ].join("\n"),
    data: { total: res.total ?? 0, page: res.page ?? 1, items, asOf: res.generatedAt?.slice(0, 10) ?? null, siteUrl: url },
  };
}

interface ComputerDetailResponse {
  computer: RawComputer;
  description?: string | null;
  facebook?: unknown;
  similar?: RawComputer[];
  generatedAt?: string;
}

/** `fb-123`, `ml-MLU123` or the URL of the advert's page on the site. */
export function computerKey(raw: string): string {
  const key = raw.trim().replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() ?? "";
  if (!/^(fb|ml)-[A-Za-z0-9-]{3,60}$/.test(key))
    throw new UserInputError('Pasá la key que devuelven las otras tools ("fb-123…", "ml-MLU123…") o la URL de la ficha en cambio-uruguay.com.');
  return key;
}

export async function getUsedComputer(site: SiteApi, input: { key: string }): Promise<ToolOutput> {
  const res = await site.get<ComputerDetailResponse>(`/api/computadoras/aviso/${computerKey(input.key)}`, undefined, { ttlMs: TTL.search });
  const raw = res.computer;
  const computer = compactComputer(raw);
  const similar = (res.similar ?? []).slice(0, 6).map(compactComputer);
  const value = raw.valuation;
  const parts = (value?.parts ?? []).map((p) =>
    compact({ part: p.label, assumed: p.estimated || undefined, newUsd: p.newUsd ?? undefined, usedUsd: p.usedUsd ?? undefined })
  );
  const closed = closedNotice(raw.closed);
  const lines = [...(closed ? [closed.line] : []), computerLine(computer)];
  if (parts.length) {
    lines.push("Pieza por pieza, precio de hoy en Uruguay (nueva / usada):");
    lines.push(...parts.map((p) => `• ${p.part}${p.assumed && !/supuest/i.test(p.part ?? "") ? " (supuesta, el aviso no la dice)" : ""}: ${money(p.newUsd, "USD")} / ${money(p.usedUsd, "USD")}`));
    if (value?.newTotalUsd) lines.push(`Armarla nueva: ${money(value.newTotalUsd, "USD")}.`);
    else if (value?.missingNew?.length) lines.push(`Sin total nuevo: falta el precio de ${value.missingNew.join(", ")}.`);
    if (value?.usedTotalUsd) lines.push(`Juntar las mismas piezas usadas: ${money(value.usedTotalUsd, "USD")}.`);
  }
  if (raw.comparables?.medianUsd)
    lines.push(`${raw.comparables.label}: mediana ${money(raw.comparables.medianUsd, "USD")} en ${fmt(raw.comparables.n ?? 0)} avisos.`);
  if (value?.sameNew?.medianUsd) lines.push(`Nueva (${value.sameNew.label}): ${money(value.sameNew.medianUsd, "USD")}, ${fmt(value.sameNew.n ?? 0)} ofertas.`);
  const description = sellerText(res);
  if (description) lines.push(`Lo que escribió el vendedor: ${description}`);
  else if (raw.detailRead === false && !closed) lines.push("De este aviso sólo se leyó el título: abrilo para ver la descripción.");
  if (similar.length) lines.push("Parecidas:", ...similar.map((c, n) => `${n + 1}. ${computerLine(c)}`));
  if (!closed) lines.push("Son los datos que declara el aviso: pedí una foto de la pantalla con procesador, RAM y disco antes de ir.");
  return {
    text: lines.join("\n"),
    data: {
      computer,
      description,
      closed: closed?.data ?? null,
      parts,
      buildNewUsd: value?.newTotalUsd ?? null,
      buildUsedUsd: value?.usedTotalUsd ?? null,
      similar,
      asOf: res.generatedAt?.slice(0, 10) ?? null,
      siteUrl: computer.siteUrl,
    },
  };
}
