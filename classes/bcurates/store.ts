// Two Mongo documents in one collection: `bcu_rates_data`, the last table the BCU published (and, some days a month,
// the one still in force), and `bcu_rates_history`, every table read since the job started keeping them.
import { MongooseServer, Schema } from "../database";
import { montevideoDay } from "../apikeys/window";
import { editionOf, mergeEditions, type CapEdition } from "./history";
import { inForce, type BcuRateTable } from "./table";

const KEY = "bcu_rates_data";
const HISTORY_KEY = "bcu_rates_history";
const schema = new Schema({ key: String, doc: Schema.Types.Mixed }, { strict: false });
const server = () => MongooseServer.getInstance("bcu_rates_data", schema);

async function read<T>(key: string): Promise<T | undefined> {
  const rows = await server().aggregate([{ $match: { key } }, { $limit: 1 }]);
  return rows[0]?.doc as T | undefined;
}

/** The table in force today. */
export async function loadBcuRates(): Promise<BcuRateTable | null> {
  const stored = await read<BcuRateTable>(KEY);
  return stored ? inForce(stored, montevideoDay(new Date())) : null;
}

/** Every edition of the caps, oldest first, with the one already published for next month. */
export async function loadCapEditions(): Promise<CapEdition[]> {
  return mergeEditions((await read<CapEdition[]>(HISTORY_KEY)) ?? []);
}

/** Writes the table and keeps its edition, and next month's if it came with it. */
export async function saveBcuRates(doc: BcuRateTable): Promise<void> {
  // `updateOne` upserts and implicitly wraps the remaining fields in `$set` (see
  // classes/database.ts). `updateOneRaw` does not exist — do not call it.
  await server().updateOne({ key: KEY }, { key: KEY, doc });
  const editions = [doc, doc.upcoming].map(table => (table ? editionOf(table) : null)).filter(edition => !!edition);
  const others = ((await read<CapEdition[]>(HISTORY_KEY)) ?? []).filter(({ vigenteDesde }) => !editions.some(edition => edition.vigenteDesde === vigenteDesde));
  await server().updateOne({ key: HISTORY_KEY }, { key: HISTORY_KEY, doc: [...others, ...editions] });
}
