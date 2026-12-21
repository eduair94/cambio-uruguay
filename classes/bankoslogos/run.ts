// La corrida: qué marcas tocan hoy y en qué orden, con topes. Cada marca se guarda apenas se
// resuelve, así un corte a mitad de camino no pierde lo hecho.
import { inputsKey } from "./candidates";
import { resolveLogo, type ResolveDeps, type ResolveResult } from "./resolve";
import type { BrandLogoRecord, LogoInput } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Un logo encontrado se relee a los 90 días (una marca cambia de logo, no de semana). */
export const LOGO_OK_DAYS = 90;
/** Una marca sin logo se vuelve a probar al mes, o antes si aparece un Instagram o un sitio. */
export const LOGO_NONE_DAYS = 30;
/** Una falla (red, la API caída) espera 1, 3 y después 14 días. */
export const LOGO_ERROR_DAYS = [1, 3, 14] as const;

export interface RunCaps {
  /** Marcas por corrida. */
  maxBrands: number;
  /** Llamadas a la API de Instagram por corrida (la pila de cuentas la comparten otros proyectos). */
  instagramCalls: number;
  /** Búsquedas por nombre por corrida (cada una, hasta 1 + 3 llamadas). */
  searches: number;
  /** Reloj de pared, en ms. */
  timeLimitMs: number;
}

export const DEFAULT_CAPS: RunCaps = {
  maxBrands: 300,
  instagramCalls: 250,
  searches: 40,
  timeLimitMs: 25 * 60 * 1000,
};

/** ¿Le toca a esta marca? Y con qué urgencia (menor = antes); null si no le toca. */
export function dueRank(record: BrandLogoRecord | undefined, input: LogoInput, now: Date, instagramReady: boolean): number | null {
  if (!record) return 0;
  if (record.inputs !== inputsKey(input)) return 1;
  const age = now.getTime() - new Date(record.checkedAt).getTime();
  const instagramPending =
    instagramReady && record.instagramSkipped && record.source !== "instagram" && (input.instagram.length > 0 || record.status !== "ok");
  if (record.status === "error") {
    const wait = LOGO_ERROR_DAYS[Math.min(Math.max(record.failures, 1), LOGO_ERROR_DAYS.length) - 1]!;
    return age >= wait * DAY_MS ? 2 : null;
  }
  if (instagramPending) return 2;
  const days = record.status === "ok" ? LOGO_OK_DAYS : LOGO_NONE_DAYS;
  return age >= days * DAY_MS ? 3 : null;
}

/** Las marcas de hoy: urgencia primero, después las de más locales (el orden de `inputs`). */
export function pickDue(
  inputs: LogoInput[],
  records: Map<string, BrandLogoRecord>,
  now: Date,
  instagramReady: boolean,
  max: number
): LogoInput[] {
  const ranked: Array<{ input: LogoInput; rank: number; order: number }> = [];
  inputs.forEach((input, order) => {
    const rank = dueRank(records.get(input.brandId), input, now, instagramReady);
    if (rank !== null) ranked.push({ input, rank, order });
  });
  return ranked
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, max)
    .map((r) => r.input);
}

/** El documento que se guarda para el resultado de una marca. */
export function nextRecord(input: LogoInput, result: ResolveResult, previous: BrandLogoRecord | undefined, now: Date): BrandLogoRecord {
  // Una falla no borra un logo bueno: se conserva y se reintenta.
  if (result.status === "error" && previous?.status === "ok") {
    return { ...previous, failures: previous.failures + 1, instagramSkipped: true, checkedAt: now };
  }
  return {
    brandId: input.brandId,
    name: input.name,
    status: result.status,
    url: result.url,
    source: result.source,
    sourceUrl: result.sourceUrl,
    inputs: inputsKey(input),
    instagramSkipped: result.instagramSkipped,
    failures: result.status === "error" ? (previous?.failures ?? 0) + 1 : 0,
    checkedAt: now,
  };
}

export interface RunSummary {
  due: number;
  checked: number;
  ok: number;
  none: number;
  error: number;
  bySource: Record<string, number>;
  instagramCalls: number;
  searches: number;
  stoppedBy: "done" | "time";
}

export async function runLogos(opts: {
  inputs: LogoInput[];
  records: Map<string, BrandLogoRecord>;
  deps: Omit<ResolveDeps, "instagramBudget" | "allowSearch">;
  save(record: BrandLogoRecord): Promise<void>;
  caps?: Partial<RunCaps>;
  now?: () => Date;
  log?: (line: string) => void;
}): Promise<RunSummary> {
  const caps = { ...DEFAULT_CAPS, ...opts.caps };
  const now = opts.now ?? (() => new Date());
  const started = now().getTime();
  const due = pickDue(opts.inputs, opts.records, now(), !!opts.deps.instagram, caps.maxBrands);
  const budget = { left: caps.instagramCalls };
  let searches = 0;
  const summary: RunSummary = {
    due: due.length,
    checked: 0,
    ok: 0,
    none: 0,
    error: 0,
    bySource: {},
    instagramCalls: 0,
    searches: 0,
    stoppedBy: "done",
  };
  for (const input of due) {
    if (now().getTime() - started > caps.timeLimitMs) {
      summary.stoppedBy = "time";
      break;
    }
    // Buscar por nombre sólo a quien tiene locales en el mapa (lo que se ve) y con cupo de sobra.
    const allowSearch = searches < caps.searches && input.locations > 0 && budget.left >= 4;
    const result = await resolveLogo(input, { ...opts.deps, instagramBudget: budget, allowSearch });
    if (result.searched) searches++;
    const previous = opts.records.get(input.brandId);
    const record = nextRecord(input, result, previous, now());
    await opts.save(record);
    opts.records.set(input.brandId, record);
    summary.checked++;
    summary[record.status]++;
    if (record.status === "ok" && record.source) summary.bySource[record.source] = (summary.bySource[record.source] ?? 0) + 1;
    if (result.notes.length && result.status !== "ok") opts.log?.(`[logos] ${input.name}: ${result.notes.join("; ")}`);
  }
  summary.instagramCalls = caps.instagramCalls - budget.left;
  summary.searches = searches;
  return summary;
}
