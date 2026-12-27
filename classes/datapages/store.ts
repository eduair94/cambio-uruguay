// The base side of the «páginas de datos». A run reads path + hash of its family and writes the
// difference: the cost follows what changed, not how many pages the family has.
import { DataPageFamilyModel, DataPageModel } from "../models/DataPage";
import { planDataPages, type DataPagePlan, type StoredDataPage } from "./plan";
import type { BuiltDataPage } from "./types";

const BATCH = 500;

export async function publishDataPages(
  family: string,
  built: readonly BuiltDataPage[],
  today: string
): Promise<DataPagePlan> {
  const stored = (await DataPageModel.find({ family })
    .select({ _id: 0, path: 1, contentHash: 1, live: 1 })
    .lean()) as unknown as StoredDataPage[];
  const plan = planDataPages(family, built, stored, today);
  if (plan.refused) {
    await DataPageFamilyModel.updateOne({ family }, { $set: { note: plan.refused } });
    return plan;
  }
  for (let at = 0; at < plan.write.length; at += BATCH)
    await DataPageModel.bulkWrite(
      plan.write.slice(at, at + BATCH).map((doc) => ({
        updateOne: { filter: { path: doc.path }, update: { $set: doc }, upsert: true },
      })) as any,
      { ordered: false }
    );
  if (plan.retire.length)
    await DataPageModel.updateMany({ path: { $in: plan.retire } }, { $set: { live: false, changedOn: today } });
  await DataPageFamilyModel.updateOne(
    { family },
    { $set: { builtOn: today, live: plan.live, note: null } },
    { upsert: true }
  );
  return plan;
}
