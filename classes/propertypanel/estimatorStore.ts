// Answers one question of the estimator from what `currency-property-panel` left in the APP DB. Used by
// the API (`GET /property-estimate`): it reads one zone, never the whole market.
import { appConnection } from "../appdb";
import { bedroomsKey } from "../propertyyield/observations";
import { loadSeasonalListings } from "../propertyyield/store";
import { answerWith, seasonOf, stepsOf, zoneOf, type EstimatorAnswer, type EstimatorHome, type EstimatorModel, type EstimatorQuestion, type EstimatorZone, type SeasonAnswer } from "./estimator";
import { PANEL_HOMES, PANEL_METAS } from "./store";

const MODEL_MINUTES = 10;
/** Older than this, the adverts behind it may be rented or sold: no answer instead of an old one. */
const MODEL_DAYS = 4;

let kept: { at: number; model: Promise<EstimatorModel | null> } | null = null;

/** What the job learned, read once every ten minutes. */
function loadModel(now: number): Promise<EstimatorModel | null> {
  if (kept && now - kept.at < MODEL_MINUTES * 60_000) return kept.model;
  const model = appConnection().asPromise()
    .then(connection => connection.db!.collection(PANEL_METAS).findOne({ key: "estimator" }, { projection: { _id: 0 }, maxTimeMS: 10_000 }) as unknown as Promise<EstimatorModel | null>);
  kept = { at: now, model };
  // A failed read is not kept.
  model.then(found => { if (!found) kept = null; }, () => { kept = null; });
  return model;
}

async function freshModel(): Promise<EstimatorModel | null> {
  const now = Date.now(), model = await loadModel(now);
  return model && now - Date.parse(model.generatedAt) < MODEL_DAYS * 86_400_000 ? model : null;
}

export async function estimatorZones(): Promise<{ generatedAt: string; zones: Pick<EstimatorZone, "department" | "name" | "rent" | "sale">[] } | null> {
  const model = await freshModel();
  return model && { generatedAt: model.generatedAt, zones: model.zones.map(({ department, name, rent, sale }) => ({ department, name, rent, sale })) };
}

export interface EstimatorReply {
  status: "ok" | "too_few" | "unknown_zone";
  generatedAt: string;
  usdUyu: number;
  zone: Pick<EstimatorZone, "department" | "name"> | null;
  estimate: EstimatorAnswer | null;
  season: SeasonAnswer | null;
  /** How wrong these estimates are on adverts whose price is known. */
  accuracy: EstimatorModel["accuracy"]["rent"] | null;
}

/** Null = there is nothing fresh to answer with. */
export async function estimateProperty(question: EstimatorQuestion): Promise<EstimatorReply | null> {
  const model = await freshModel();
  if (!model) return null;
  const zone = zoneOf(model, question), { generatedAt, usdUyu } = model;
  const reply = (status: EstimatorReply["status"], over: Partial<EstimatorReply> = {}): EstimatorReply =>
    ({ status, generatedAt, usdUyu, zone: zone && { department: zone.department, name: zone.name }, estimate: null, season: null, accuracy: null, ...over });
  if (!zone) return reply("unknown_zone");
  if (question.operation === "season") {
    const season = seasonOf(question, zone, await loadSeasonalListings(new Date().toISOString()));
    return season ? reply("ok", { season }) : reply("too_few");
  }
  const { operation } = question, bedrooms = bedroomsKey(question.bedrooms)!;
  for (const step of stepsOf(zone)) {
    const [scope, key] = step;
    const homes = await appConnection().db!.collection<EstimatorHome>(PANEL_HOMES).find(
      { [`home.scopes.${scope}`]: key, operation, "home.propertyType": question.propertyType, "home.bedrooms": { $gte: bedrooms - 1, $lte: bedrooms + 1 } },
      { projection: { _id: 0 }, maxTimeMS: 10_000, batchSize: 5_000 },
    ).toArray() as unknown as EstimatorHome[];
    const estimate = answerWith(model, { ...question, operation }, zone, step, homes);
    if (estimate) return reply("ok", { estimate, accuracy: model.accuracy[operation] });
  }
  return reply("too_few");
}
