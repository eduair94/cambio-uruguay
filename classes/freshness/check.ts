import { isStale, type BcuRateTable } from "../bcurates/table";
import type { LoanRatesDoc } from "../loans/store";
import type { Watched } from "./registry";

const DAY_MS = 86_400_000;
const STAMPS = ["updatedAt", "generatedAt", "asOf"];
/** Some jobs wrap what they store. */
const WRAPPERS = ["doc", "data"];

type Doc = Record<string, unknown>;

/** The fields worth reading: several of these documents weigh megabytes. */
export const STAMP_PROJECTION = Object.fromEntries([...STAMPS, ...WRAPPERS.flatMap(wrapper => STAMPS.map(stamp => `${wrapper}.${stamp}`))].map(field => [field, 1]));

/** When the job last wrote it, by its own account. */
export function writtenAt(doc: Doc | null): number | null {
  const times = [doc, ...WRAPPERS.map(wrapper => doc?.[wrapper] as Doc | undefined)]
    .flatMap(part => STAMPS.map(stamp => part?.[stamp]))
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
        const at = writtenAt(await read(one));
        if (at === null) return `${one.what}: no hay nada guardado`;
        const days = (now.getTime() - at) / DAY_MS;
        return days > one.maxDays ? `${one.what}: ${Math.floor(days)} días sin actualizarse (límite ${one.maxDays})` : null;
      } catch (error) {
        return `${one.what}: no se pudo leer (${error instanceof Error ? error.message : error})`;
      }
    })
  );
  return lines.filter(line => line !== null);
}

/** Each lender is read once a week: three weeks without a confirmed reading means its page moved. */
const RATE_DAYS = 21;

/** What a fresh document can still hide: a lender nobody can read any more, or a BCU table already replaced. */
export function staleInside({ rates }: Pick<LoanRatesDoc, "rates">, table: Pick<BcuRateTable, "vigenteDesde"> | null, now: Date): string[] {
  const lenders = Object.entries(rates)
    .filter(([, { scrapedAt }]) => now.getTime() - Date.parse(scrapedAt) > RATE_DAYS * DAY_MS)
    .map(([id, { scrapedAt }]) => `tasa de ${id}: última lectura comprobada el ${scrapedAt.slice(0, 10)}`);
  return table && isStale(table, now) ? [...lenders, `topes de usura: rigen desde el ${table.vigenteDesde}, el BCU ya tendría que haber publicado otros`] : lenders;
}
