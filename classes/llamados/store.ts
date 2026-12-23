import { PublicCallModel } from "../models/PublicCall";
import { PublicCallMetaModel } from "../models/PublicCallMeta";
import { CALLS_META_KEY, type PublicCall, type PublicCallMeta } from "./types";

/** Un llamado cerrado hace más que esto no lo pide nadie y no vuelve: se borra. */
const KEEP_CLOSED_DAYS = 60;

export async function loadCalls(): Promise<PublicCall[]> {
  return PublicCallModel.find({}).lean<PublicCall[]>().exec();
}

export async function saveCall(call: PublicCall): Promise<void> {
  await PublicCallModel.updateOne({ callId: call.callId }, { $set: call }, { upsert: true });
}

/** Lo que el portal sacó de su lista (cerró, se anuló) deja de publicarse. */
export async function unlistMissing(callIds: readonly string[]): Promise<number> {
  const result = await PublicCallModel.updateMany(
    { listed: true, callId: { $nin: [...callIds] } },
    { $set: { listed: false } }
  );
  return result.modifiedCount;
}

export async function pruneClosed(now: Date): Promise<number> {
  const limit = new Date(now.getTime() - KEEP_CLOSED_DAYS * 86_400_000).toISOString().slice(0, 10);
  const result = await PublicCallModel.deleteMany({ listed: false, closesOn: { $lt: limit } });
  return result.deletedCount;
}

export async function saveMeta(meta: Omit<PublicCallMeta, "key">): Promise<void> {
  await PublicCallMetaModel.updateOne({ key: CALLS_META_KEY }, { $set: meta }, { upsert: true });
}
