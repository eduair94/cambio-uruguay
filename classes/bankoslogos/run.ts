// La corrida: qué marcas tocan hoy y en qué orden, varias a la vez y sin tope de cantidad. Cada
// marca se guarda apenas se resuelve: si el cron corta la corrida, la próxima sigue donde quedó.
//
// Dos pasadas. Primero lo barato para TODAS (sus fuentes conocidas y el sitio adivinado), con muchos
// trabajadores; recién después la búsqueda en Instagram, que atiende de a una cada ~2,6 s y es la
// que marca la duración. Así lo que se puede resolver en minutos no espera detrás de horas de cola.
import { inputsKey } from "./candidates";
import { PUBLIC_PHOTOS_BASE } from "../media/b2";
import { isPlatformCopy, isPlatformImage } from "./image";
import { BlankImage, squareLogo } from "./raster";
import { logoObjectName, resolveBySearch, resolveKnown, searchable, type ResolveDeps, type ResolveResult } from "./resolve";
import { LOGO_METHOD, type BrandLogoRecord, type LogoInput } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Un logo encontrado se relee a los 90 días (una marca cambia de logo, no de semana). */
export const LOGO_OK_DAYS = 90;
/** Una marca sin logo se vuelve a probar al mes, o antes si aparece un Instagram o un sitio. */
export const LOGO_NONE_DAYS = 30;
/** Una falla (red, la API caída) espera 1, 3 y después 14 días. */
export const LOGO_ERROR_DAYS = [1, 3, 14] as const;

/** Marcas a la vez en la primera pasada (sitios y Tengui: cada una espera a un servidor distinto). */
export const KNOWN_WORKERS = 10;
/** En la segunda, un poco más que las lecturas simultáneas de Instagram, para que nunca espere al juez. */
export const SEARCH_WORKERS = 4;

/** ¿Le toca a esta marca? Y con qué urgencia (menor = antes); null si no le toca. */
export function dueRank(record: BrandLogoRecord | undefined, input: LogoInput, now: Date, instagramReady: boolean): number | null {
  if (!record) return 0;
  if (record.inputs !== inputsKey(input)) return 1;
  // Con una búsqueda mejor, todo lo viejo se mira una vez más; una foto de Instagram no mejora.
  if ((record.method ?? 1) < LOGO_METHOD && !(record.status === "ok" && record.source === "instagram")) return record.status === "ok" ? 3 : 1;
  if (record.pendingSearch) return instagramReady ? 2 : null;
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

/** Las marcas de hoy: urgencia primero, después las de más locales (el orden de `inputs`). Sin `max`, todas. */
export function pickDue(
  inputs: LogoInput[],
  records: Map<string, BrandLogoRecord>,
  now: Date,
  instagramReady: boolean,
  max = Infinity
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
    return { ...previous, method: LOGO_METHOD, failures: previous.failures + 1, instagramSkipped: true, checkedAt: now };
  }
  // Volver a mirar con una búsqueda nueva y no encontrar nada tampoco lo borra.
  if (result.status === "none" && previous?.status === "ok" && previous.inputs === inputsKey(input)) {
    return { ...previous, method: LOGO_METHOD, failures: 0, instagramSkipped: result.instagramSkipped, checkedAt: now };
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
    method: LOGO_METHOD,
    pendingSearch: false,
    framed: true,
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
  /** Cuántas necesitaron la búsqueda por nombre. */
  searched: number;
  bySource: Record<string, number>;
}

/** Recorre `items` con `workers` a la vez. */
async function pooled<T>(items: T[], workers: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(workers, items.length) }, async () => {
      while (next < items.length) await work(items[next++]!);
    })
  );
}

/**
 * Los logos guardados antes de abrir WebP y de recortar márgenes, encuadrados desde la copia propia:
 * no se le vuelve a pedir nada a nadie. Cada uno se mira una vez; el que está vacío o
 * es el relleno de una plataforma vuelve a la cola (éste también si ya estaba encuadrado: la lista
 * de rellenos conocidos crece).
 */
export async function reframeStored(
  records: Map<string, BrandLogoRecord>,
  deps: Pick<ResolveDeps, "fetchBytes" | "put">,
  save: (record: BrandLogoRecord) => Promise<void>
): Promise<{ reviewed: number; reframed: number; blank: number; failed: number }> {
  const summary = { reviewed: 0, reframed: 0, blank: 0, failed: 0 };
  const unframed = (r: BrandLogoRecord): boolean => !r.framed && r.source !== "instagram" && /\.(webp|png)$/.test(r.url ?? "");
  const stored = [...records.values()].filter((r) => r.status === "ok" && (unframed(r) || isPlatformCopy(r.url)));
  await pooled(stored, KNOWN_WORKERS, async (record) => {
    const bytes = await deps.fetchBytes(record.url!).catch(() => null);
    // Lo que no se pudo leer o copiar queda como está y se reintenta en la próxima corrida.
    if (!bytes) return void summary.failed++;
    let next: BrandLogoRecord = { ...record, framed: true };
    try {
      if (isPlatformCopy(record.url) || isPlatformImage(record.url!, bytes)) throw new BlankImage();
      const square = await squareLogo(bytes);
      if (square) {
        const name = logoObjectName(record.brandId, square, "png");
        await deps.put(name, square, "image/png");
        next.url = `${PUBLIC_PHOTOS_BASE}${name}`;
        summary.reframed++;
      }
    } catch (error) {
      if (!(error instanceof BlankImage)) return void summary.failed++;
      // Sin huella de lo probado, `dueRank` la vuelve a buscar en esta misma corrida.
      next = { ...next, status: "none", url: null, source: null, sourceUrl: null, inputs: "" };
      summary.blank++;
    }
    await save(next);
    records.set(record.brandId, next);
    summary.reviewed++;
  });
  return summary;
}

/** Fallas inesperadas seguidas (B2 o la base caídos) que cortan la corrida en vez de quemar la cola. */
export const MAX_BROKEN_IN_A_ROW = 5;

/** Lo que dejó la primera pasada de una corrida anterior, para una marca que quedó por buscar. */
const NOTHING_KNOWN: ResolveResult = { status: "none", url: null, source: null, sourceUrl: null, instagramSkipped: false, notes: [] };

export async function runLogos(opts: {
  inputs: LogoInput[];
  records: Map<string, BrandLogoRecord>;
  deps: ResolveDeps;
  save(record: BrandLogoRecord): Promise<void>;
  maxBrands?: number;
  now?: () => Date;
  log?: (line: string) => void;
}): Promise<RunSummary> {
  const now = opts.now ?? (() => new Date());
  const due = pickDue(opts.inputs, opts.records, now(), !!opts.deps.instagram, opts.maxBrands);
  const summary: RunSummary = { due: due.length, checked: 0, ok: 0, none: 0, error: 0, searched: 0, bySource: {} };

  const finish = async (input: LogoInput, result: ResolveResult): Promise<void> => {
    const record = nextRecord(input, result, opts.records.get(input.brandId), now());
    await opts.save(record);
    opts.records.set(input.brandId, record);
    summary.checked++;
    summary[record.status]++;
    if (record.status === "ok" && record.source) summary.bySource[record.source] = (summary.bySource[record.source] ?? 0) + 1;
    if (result.status === "error") opts.log?.(`[logos] ${input.name}: ${result.notes.join("; ")}`);
    if (summary.checked % 100 === 0) opts.log?.(`[logos] ${summary.checked}/${summary.due} ok=${summary.ok} none=${summary.none} error=${summary.error}`);
  };

  // Una marca que revienta queda en error y se reintenta otro día; no se lleva puestas a las demás
  // (el 21/12/2026 una subida rechazada terminó la corrida en cinco segundos).
  let brokenInARow = 0;
  const guarded = (work: (input: LogoInput) => Promise<void>) => async (input: LogoInput): Promise<void> => {
    try {
      await work(input);
      brokenInARow = 0;
    } catch (error) {
      if (++brokenInARow >= MAX_BROKEN_IN_A_ROW) throw error;
      await finish(input, { ...NOTHING_KNOWN, status: "error", notes: [`falla inesperada: ${(error as Error)?.message || error}`] });
    }
  };

  const toSearch: Array<{ input: LogoInput; known: ResolveResult; order: number }> = [];
  const order = new Map(due.map((input, i) => [input.brandId, i]));
  const isPending = (input: LogoInput): boolean => {
    const record = opts.records.get(input.brandId);
    return !!record?.pendingSearch && record.inputs === inputsKey(input) && record.method === LOGO_METHOD;
  };
  for (const input of due.filter(isPending)) toSearch.push({ input, known: NOTHING_KNOWN, order: order.get(input.brandId)! });
  const firstPass = async (input: LogoInput): Promise<void> => {
    const known = await resolveKnown(input, opts.deps);
    // Con el Instagram conocido caído no se busca otro: se reintenta el conocido.
    const previous = opts.records.get(input.brandId);
    // Un logo viejo que sigue sirviendo no se cambia por el de una cuenta encontrada por nombre.
    if (known.status === "ok" || known.instagramSkipped || previous?.status === "ok" || !opts.deps.instagram || !searchable(input)) {
      await finish(input, known);
      return;
    }
    toSearch.push({ input, known, order: order.get(input.brandId)! });
    await opts.save({ ...nextRecord(input, known, previous, now()), failures: previous?.failures ?? 0, pendingSearch: true });
  };
  // Aparte las que empiezan por leer su Instagram: con la pila cargada ocuparían a todos los
  // trabajadores y los sitios, que contestan en un segundo, esperarían detrás.
  const fresh = due.filter((input) => !isPending(input));
  await Promise.all([
    pooled(fresh.filter((input) => !input.instagram.length), KNOWN_WORKERS, guarded(firstPass)),
    pooled(fresh.filter((input) => input.instagram.length > 0), SEARCH_WORKERS, guarded(firstPass)),
  ]);

  summary.searched = toSearch.length;
  opts.log?.(`[logos] primera pasada: ${summary.checked} resueltas (${summary.ok} con logo); ${toSearch.length} por buscar en Instagram`);
  toSearch.sort((a, b) => a.order - b.order);
  await pooled(toSearch, SEARCH_WORKERS, ({ input, known }) => guarded(async () => finish(input, await resolveBySearch(input, opts.deps, known)))(input));
  return summary;
}
