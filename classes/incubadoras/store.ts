import { IncubatedProjectModel } from "../models/IncubatedProject";
import { IncubatedProjectMetaModel } from "../models/IncubatedProjectMeta";
import { INCUBATORS_META_KEY, type IncubatedProject, type SourceCounts, type SourceId } from "./types";

export async function loadProjects(source: SourceId): Promise<IncubatedProject[]> {
  return IncubatedProjectModel.find({ source }).lean<IncubatedProject[]>().exec();
}

export async function saveProject(project: IncubatedProject): Promise<void> {
  await IncubatedProjectModel.updateOne({ key: project.key }, { $set: project }, { upsert: true });
}

/** Lo que la fuente sacó de su lista deja de publicarse; la evaluación queda por si vuelve. */
export async function unlistMissing(source: SourceId, urls: readonly string[]): Promise<number> {
  const result = await IncubatedProjectModel.updateMany(
    { source, listed: true, url: { $nin: [...urls] } },
    { $set: { listed: false } }
  );
  return result.modifiedCount;
}

/** Los conteos de una fuente; los de las demás quedan como estaban. */
export async function saveCounts(source: SourceId, counts: SourceCounts, checkedAt: string): Promise<void> {
  await IncubatedProjectMetaModel.updateOne(
    { key: INCUBATORS_META_KEY },
    { $set: { checkedAt, [`counts.${source}`]: counts } },
    { upsert: true }
  );
}
