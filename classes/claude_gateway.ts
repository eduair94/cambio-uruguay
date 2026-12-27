// The ONE client of the owner's Claude gateway (claude-api.checkleaked.com): the Messages API served
// from his Claude plan. It is a third thing, apart from classes/anthropic.ts (prepaid API credit) and
// classes/claude.ts (the agent service on the deploy box).
//
// Its key belongs to this project alone: CLAUDE_CLI_API_KEY in the environment or the gitignored
// `claude_cli_api_key` the backend deploy writes from the GitHub secret. Without it the module is inert.
//
// The plan is shared with the owner's own sessions, so there is no retry here: a failure is `null` and
// the caller tries again on its next run. It never throws and never logs the key.
//
// Three users: the suggestion box (askGateway), classes/llm.ts, which sends a web search here when the
// prepaid credit cannot pay for it (askGatewayGrounded, with a daily cap), and the business directory,
// which reads each shop's website into a fixed schema (askGatewayJSON; its cap is in classes/negocios/).
import axios from "axios";
import fs from "fs";
import path from "path";
import { usageDir } from "./aiSpend";
import { groundedReplyOf, parseJsonText, pinnedToGemini, toClaudeSchema, webSearchToolFor } from "./anthropic";
import type { GroundedReply } from "./gemini";

const BASE_URL = "https://claude-api.checkleaked.com";
const KEY_FILE = "claude_cli_api_key";
/** The `*_20260209` web tools answer `too_many_requests` from the plan accounts; the classic one works. */
const WEB_SEARCH_TOOL = "web_search_20250305";

export type ClaudeLine = "haiku" | "sonnet" | "opus";

export interface GatewayRequest {
  system: string;
  prompt: string;
  line: ClaudeLine;
  maxTokens: number;
  timeoutMs?: number;
  /** Web search, limited to these domains and their subdomains. */
  search?: { domains: readonly string[]; maxUses: number };
}

export interface GatewayReply {
  text: string;
  model: string;
}

export function gatewayKey(): string | null {
  const fromEnv = (process.env.CLAUDE_CLI_API_KEY || "").trim();
  if (fromEnv) return fromEnv;
  try {
    return fs.readFileSync(path.join(process.cwd(), KEY_FILE), "utf8").trim() || null;
  } catch {
    return null;
  }
}

interface ListedModel {
  id: string;
  line?: string;
  created_at?: string;
}

/** The newest model of a line: the gateway knows no aliases, and an id written here would go stale. */
export function newestModel(models: readonly ListedModel[], line: ClaudeLine): string | null {
  const ofLine = models.filter(model => model.line === line);
  ofLine.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return ofLine[0]?.id ?? null;
}

const why = (error: unknown): string => {
  const { response, code, message } = error as { response?: { status: number }; code?: string; message?: string };
  return response ? `HTTP ${response.status}` : code || message || "error";
};

let models: Promise<ListedModel[]> | null = null;

/** One Messages API call on the newest model of a line. Throws: each caller decides what a failure means. */
async function postMessage(line: ClaudeLine, body: object, timeout: number): Promise<{ data: any; model: string }> {
  const headers = { "x-api-key": gatewayKey(), "anthropic-version": "2023-06-01" };
  try {
    models ??= axios
      .get<{ data: ListedModel[] }>(`${BASE_URL}/v1/models`, { headers, timeout: 15_000 })
      .then(response => response.data.data);
    const model = newestModel(await models, line);
    if (!model) throw new Error(`no ${line} model`);
    const { data } = await axios.post(`${BASE_URL}/v1/messages`, { model, ...body }, { headers, timeout });
    return { data, model };
  } catch (error) {
    models = null;
    throw error;
  }
}

export async function askGateway(request: GatewayRequest): Promise<GatewayReply | null> {
  if (!gatewayKey()) return null;
  try {
    const { data, model } = await postMessage(
      request.line,
      {
        max_tokens: request.maxTokens,
        system: request.system,
        messages: [{ role: "user", content: request.prompt }],
        ...(request.search && {
          tools: [
            {
              type: WEB_SEARCH_TOOL,
              name: "web_search",
              max_uses: request.search.maxUses,
              allowed_domains: request.search.domains,
            },
          ],
        }),
      },
      request.timeoutMs ?? 90_000
    );
    if (data.stop_reason !== "end_turn") throw new Error(`stop_reason ${data.stop_reason}`);
    const blocks: Array<{ type: string; text?: string }> = data.content ?? [];
    const text = blocks.map(block => (block.type === "text" ? block.text : "")).join("");
    return text.trim() ? { text: text.trim(), model } : null;
  } catch (error) {
    console.warn(`[claude-gateway] no answer: ${why(error)}`);
    return null;
  }
}

export type GatewayJsonRequest = Omit<GatewayRequest, "search"> & { schema: unknown };

/**
 * An answer that follows `schema`. `null` if the gateway did not answer; `unusable` if it did and the answer is
 * cut, refused or not JSON: the same question would end the same way.
 */
export async function askGatewayJSON<T>(request: GatewayJsonRequest): Promise<{ value: T; model: string } | "unusable" | null> {
  if (!gatewayKey()) return null;
  const unusable = (reason: string): "unusable" => {
    console.warn(`[claude-gateway] unusable JSON: ${reason}`);
    return "unusable";
  };
  try {
    const { data, model } = await postMessage(
      request.line,
      {
        max_tokens: request.maxTokens,
        system: [{ type: "text", text: request.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: request.prompt }],
        output_config: { effort: "low", format: { type: "json_schema", schema: toClaudeSchema(request.schema) } },
      },
      request.timeoutMs ?? 90_000
    );
    if (data.stop_reason !== "end_turn") return unusable(`stop_reason ${data.stop_reason}`);
    const blocks: Array<{ type: string; text?: string }> = data.content ?? [];
    const value = parseJsonText(blocks.map(block => (block.type === "text" ? block.text : "")).join(""));
    return value === undefined ? unusable("not JSON") : { value: value as T, model };
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 400) return unusable(why(error));
    console.warn(`[claude-gateway] no JSON: ${why(error)}`);
    return null;
  }
}

// ── Web search for the scheduled jobs ───────────────────────────────────────────────────────────

/** Questions a day for every job together: they asked ~30 a day in December 2026. */
const DEFAULT_SEARCHES_PER_DAY = 40;
/** A service that fails twice in a row is left alone for the rest of the run. */
const MAX_FAILURES = 2;

let failures = 0;
let capWarned = false;

function searchesPerDay(): number {
  const raw = (process.env.CLAUDE_PLAN_SEARCHES_PER_DAY ?? "").trim();
  const value = Number(raw);
  return raw && Number.isFinite(value) && value >= 0 ? value : DEFAULT_SEARCHES_PER_DAY;
}

const day = (): string => new Date().toISOString().slice(0, 10);
/** One dated line per question, shared by every cron process, next to the credit ledger. */
const searchLedger = (): string => path.join(usageDir(), `plan-searches-${day().slice(0, 7)}.log`);

function searchesToday(): number {
  const today = day();
  try {
    return fs.readFileSync(searchLedger(), "utf8").split("\n").filter(line => line.startsWith(today)).length;
  } catch {
    return 0;
  }
}

/** Same switches as the paid search (ANTHROPIC_GROUNDED, AI_LLM_PROVIDER), plus this project's gateway key. */
export function gatewaySearchEnabled(): boolean {
  return !pinnedToGemini() && process.env.ANTHROPIC_GROUNDED === "1" && searchesPerDay() > 0 && gatewayKey() !== null;
}

let lastSearch: Promise<unknown> = Promise.resolve();

/**
 * A web search on the owner's plan, in the shape of `askGrounded`. `null` when it is off, the day's cap
 * is spent, the service failed or the answer cites no page: the caller goes on to Gemini.
 *
 * One at a time: the loans job asks for 21 lenders at once, and that burst would land on the plan the
 * owner's own sessions are using.
 */
export function askGatewayGrounded(prompt: string): Promise<GroundedReply | null> {
  const search = lastSearch.then(() => searchOnPlan(prompt));
  lastSearch = search;
  return search;
}

/** Never throws. */
async function searchOnPlan(prompt: string): Promise<GroundedReply | null> {
  if (!gatewaySearchEnabled() || failures >= MAX_FAILURES) return null;
  if (searchesToday() >= searchesPerDay()) {
    if (!capWarned) console.warn(`[claude-gateway] daily cap of ${searchesPerDay()} searches reached`);
    capWarned = true;
    return null;
  }
  try {
    // Counted before asking, and a count that cannot be written spends nothing: the plan is shared with
    // the owner's own sessions, so the cap must hold.
    fs.mkdirSync(usageDir(), { recursive: true });
    fs.appendFileSync(searchLedger(), `${new Date().toISOString()}\n`);
    const { data } = await postMessage(
      "haiku",
      { max_tokens: 8_000, messages: [{ role: "user", content: prompt }], tools: [webSearchToolFor("claude-haiku")] },
      120_000
    );
    const reply = groundedReplyOf(data);
    if (!reply?.sourceUris.length) {
      // A search the service refuses comes inside a 200, as an error in place of the results.
      const refused = (data.content ?? []).find((block: any) => block.content?.error_code);
      throw new Error(refused?.content.error_code ?? "no sources");
    }
    failures = 0;
    return reply;
  } catch (error) {
    failures++;
    console.warn(`[claude-gateway] no search: ${why(error)}`);
    return null;
  }
}

export function __resetGatewayForTests(): void {
  models = null;
  failures = 0;
  capWarned = false;
  lastSearch = Promise.resolve();
}

/** The last JSON object of an answer: a model that searched the web writes prose before it. */
export function lastJson<T>(text: string): T | null {
  const end = text.lastIndexOf("}");
  for (let start = text.indexOf("{"); start >= 0 && start < end; start = text.indexOf("{", start + 1)) {
    try {
      return JSON.parse(text.slice(start, end + 1)) as T;
    } catch {
      // Not the start of the object: try the next brace.
    }
  }
  return null;
}
