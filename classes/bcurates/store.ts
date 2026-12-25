// One Mongo document (`bcu_rates_data`), the last table the BCU published and, some days a month, the one still in force.
// Small, always read whole, always written whole by the daily job.
import { MongooseServer, Schema } from "../database";
import { montevideoDay } from "../apikeys/window";
import { inForce, type BcuRateTable } from "./table";

const KEY = "bcu_rates_data";
const schema = new Schema({ key: String, doc: Schema.Types.Mixed }, { strict: false });
const server = () => MongooseServer.getInstance("bcu_rates_data", schema);

/** The table in force today. */
export async function loadBcuRates(): Promise<BcuRateTable | null> {
  const rows = await server().aggregate([{ $match: { key: KEY } }, { $limit: 1 }]);
  const stored = rows[0]?.doc as BcuRateTable | undefined;
  return stored ? inForce(stored, montevideoDay(new Date())) : null;
}

export async function saveBcuRates(doc: BcuRateTable): Promise<void> {
  // `updateOne` upserts and implicitly wraps the remaining fields in `$set` (see
  // classes/database.ts). `updateOneRaw` does not exist — do not call it.
  await server().updateOne({ key: KEY }, { key: KEY, doc });
}
