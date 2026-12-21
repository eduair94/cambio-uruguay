/**
 * The newest Claude model of a tier, so that no caller pins a version: ask for
 * `opus`, `sonnet` or `haiku` and the Models API says which model that is now.
 *
 * - A full id (say, an env override with `claude-opus-5-5`) is used as given.
 * - The list is read at most every 6 hours per process. While it can't be read,
 *   the tier's model in TESTED_CLAUDE_MODELS is used.
 * - A new model can refuse what the previous one accepted (Sonnet 5.6 refuses
 *   `thinking: between_tools`). When a model newer than the tested one answers
 *   400 or 404, the request is sent once more to the tested one. The warning in
 *   the log means: adapt the request, then update TESTED_CLAUDE_MODELS.
 */
export type ClaudeTier = "opus" | "sonnet" | "haiku";

/** The newest model of each tier that this code has been run against. */
export const TESTED_CLAUDE_MODELS: Readonly<Record<ClaudeTier, string>> = {
  opus: "claude-opus-5-6",
  sonnet: "claude-sonnet-5-6",
  haiku: "claude-haiku-5-5",
};

/** The slice of the SDK client used here. A client without it gets the tested models. */
export interface ClaudeModelsClient {
  models?: {
    list(query: { limit: number }, options: { timeout: number; maxRetries: number }): AsyncIterable<{ id: string }>;
  };
}

const LIST_TTL_MS = 6 * 60 * 60_000;
const LIST_RETRY_MS = 10 * 60_000;
const LIST_TIMEOUT_MS = 5_000;

/** Undated ids only (`claude-opus-5-6`, `claude-opus-6`): snapshots and variants are not candidates. */
function parseModel(id: string): { tier: ClaudeTier; version: number } | undefined {
  const m = /^claude-(opus|sonnet|haiku)-(\d{1,2})(?:-(\d{1,2}))?$/.exec(id);
  return m ? { tier: m[1] as ClaudeTier, version: Number(m[2]) * 100 + Number(m[3] || 0) } : undefined;
}

/** Pure: the highest version of `tier` among `ids`. */
export function newestClaudeModel(ids: string[], tier: ClaudeTier): string | undefined {
  let newest: { id: string; version: number } | undefined;
  for (const id of ids) {
    const model = parseModel(id);
    if (model?.tier === tier && (!newest || model.version > newest.version)) newest = { id, version: model.version };
  }
  return newest?.id;
}

/** Pure: the tested model of the same tier when `model` is newer than it, else undefined. */
export function testedClaudeModelBehind(model: string): string | undefined {
  const asked = parseModel(model);
  if (!asked) return undefined;
  const tested = TESTED_CLAUDE_MODELS[asked.tier];
  return asked.version > (parseModel(tested)?.version ?? 0) ? tested : undefined;
}

let listed: string[] = [];
let readAgainAt = 0;
let reading: Promise<void> | undefined;

async function readModels(models: NonNullable<ClaudeModelsClient["models"]>): Promise<void> {
  try {
    const ids: string[] = [];
    for await (const model of models.list({ limit: 100 }, { timeout: LIST_TIMEOUT_MS, maxRetries: 0 })) ids.push(model.id);
    listed = ids;
    readAgainAt = Date.now() + LIST_TTL_MS;
  } catch (error: any) {
    readAgainAt = Date.now() + LIST_RETRY_MS;
    console.warn("[claudeModels] could not list the models:", String(error?.message || error).slice(0, 200));
  }
}

/**
 * What a tier means right now by the last list read (the tested model before the
 * first read), without a request: for labels, and for clients that aren't ours.
 */
export function currentClaudeModel(model: string): string {
  const tested = TESTED_CLAUDE_MODELS[model as ClaudeTier];
  return tested ? (newestClaudeModel(listed, model as ClaudeTier) ?? tested) : model;
}

/** `opus` | `sonnet` | `haiku` as the id to send now; any other string comes back unchanged. */
export async function resolveClaudeModel(client: ClaudeModelsClient, model: string): Promise<string> {
  if (!TESTED_CLAUDE_MODELS[model as ClaudeTier]) return model;
  if (client.models && Date.now() >= readAgainAt) {
    reading ??= readModels(client.models).finally(() => {
      reading = undefined;
    });
    await reading;
  }
  return currentClaudeModel(model);
}

/** A 400/404 about the request or the model, not about the account's credit. */
function rejectedRequest(error: any): boolean {
  return (error?.status === 400 || error?.status === 404) && !/credit balance|usage limits/i.test(String(error?.message));
}

/** Runs `call` with the model to send, and once more with the tested one if a newer model rejects the request. */
export async function withClaudeModel<T>(
  client: ClaudeModelsClient,
  model: string,
  call: (model: string) => Promise<T>,
): Promise<T> {
  const id = await resolveClaudeModel(client, model);
  try {
    return await call(id);
  } catch (error: any) {
    const tested = id === model ? undefined : testedClaudeModelBehind(id);
    if (!tested || !rejectedRequest(error)) throw error;
    console.warn(`[claudeModels] ${id} rejected the request, using ${tested}:`, String(error?.message).slice(0, 200));
    return call(tested);
  }
}

/** Tests only: forgets the list. */
export function resetClaudeModels(): void {
  listed = [];
  readAgainAt = 0;
  reading = undefined;
}
