import { isStale, type BcuRateTable } from "../bcurates/table";
import { LOAN_LENDERS, REFINANCING } from "../loans/catalog";
import type { LoanRatesDoc } from "../loans/store";
import type { ListCheck } from "../negocios/dentalCheck";
import type { Watched } from "./registry";

const DAY_MS = 86_400_000;
/** Some jobs wrap what they store. */
const STAMPS = ["", "doc.", "data."].flatMap(wrapper => ["updatedAt", "generatedAt", "asOf"].map(stamp => wrapper + stamp));

type Doc = Record<string, unknown>;

const stampsOf = ({ stamp }: Pick<Watched, "stamp">) => (stamp ? [stamp] : STAMPS);

/** The fields worth reading: several of these documents weigh megabytes. */
export const stampProjection = (watched: Pick<Watched, "stamp">): Record<string, 1> => Object.fromEntries(stampsOf(watched).map(path => [path, 1]));

const at = (doc: Doc | null, path: string): unknown => path.split(".").reduce<unknown>((part, field) => (part as Doc | null | undefined)?.[field], doc);

/** When the job last wrote it, by its own account. */
export function writtenAt(doc: Doc | null, watched: Pick<Watched, "stamp"> = {}): number | null {
  const times = stampsOf(watched)
    .map(path => at(doc, path))
    .filter(value => !!value)
    .map(value => new Date(value as string | Date).getTime())
    .filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

export type ReadDoc = (watched: Watched) => Promise<Doc | null>;

/** One line per document past its limit. A document that cannot be read is reported too. */
export async function staleDocuments(watched: readonly Watched[], read: ReadDoc, now: Date): Promise<string[]> {
  const lines = await Promise.all(
    watched.map(async one => {
      try {
        const doc = await read(one);
        if (!doc && one.filling) return null;
        const written = writtenAt(doc, one);
        if (written === null) return `${one.what}: no hay nada guardado`;
        const days = (now.getTime() - written) / DAY_MS;
        return days > one.maxDays ? `${one.what}: ${Math.floor(days)} días sin actualizarse (límite ${one.maxDays})` : null;
      } catch (error) {
        return `${one.what}: no se pudo leer (${error instanceof Error ? error.message : error})`;
      }
    })
  );
  return lines.filter(line => line !== null);
}

/** Each lender is read once a week: a month without a confirmed reading means its page moved. It ends when classes/loans/refresh.ts withdraws the rate. */
const RATE_DAYS = 30;

/** What a fresh document can still hide: a lender nobody can read any more, or a BCU table already replaced. */
export function staleInside({ rates }: Pick<LoanRatesDoc, "rates">, table: Pick<BcuRateTable, "vigenteDesde"> | null, now: Date): string[] {
  const lenders = [...LOAN_LENDERS, ...REFINANCING].flatMap(({ id }) => {
    const { scrapedAt } = rates[id] ?? {};
    return scrapedAt && now.getTime() - Date.parse(scrapedAt) > RATE_DAYS * DAY_MS
      ? [`tasa de ${id}: última lectura comprobada el ${scrapedAt.slice(0, 10)}`]
      : [];
  });
  return table && isStale(table, now)
    ? [...lenders, `topes de usura: rigen desde el ${table.vigenteDesde}, el BCU ya tendría que haber publicado otros`]
    : lenders;
}

/** The official page is read every week: a month without finding any list there means it moved. */
const LIST_DAYS = 40;
/**
 * A yearly list ends on 31 December and the next one takes weeks: the Faculty uploaded the one of 2026 on 20
 * January. Meanwhile the page says that it ended, and a newer edition is reported the week it appears.
 */
const NEXT_EDITION_DAYS = 60;

/** The official price lists of the dentist guide are typed by hand: say when there is a newer one or ours ended. */
export function staleLists(lists: readonly ListCheck[], now: Date): string[] {
  return lists.flatMap(({ label, newer, validTo, seenAt }) => {
    if (newer) return [`${label}: hay una edición más nueva, ${newer}`];
    if (validTo && now.getTime() - Date.parse(validTo) > NEXT_EDITION_DAYS * DAY_MS) return [`${label}: la que usamos regía hasta el ${validTo}`];
    return seenAt && now.getTime() - Date.parse(seenAt) <= LIST_DAYS * DAY_MS ? [] : [`${label}: ya no la encontramos en su página oficial`];
  });
}
