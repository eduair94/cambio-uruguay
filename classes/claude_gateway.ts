// The ONE client of the owner's Claude gateway (claude-api.checkleaked.com): the Messages API served
// from his Claude plan. It is a third thing, apart from classes/anthropic.ts (prepaid API credit) and
// classes/claude.ts (the agent service on the deploy box).
//
// Its key belongs to this project alone: CLAUDE_CLI_API_KEY in the environment or the gitignored
// `claude_cli_api_key` the backend deploy writes from the GitHub secret. Without it the module is inert.
//
// The plan is shared with the owner's own sessions, so there is no retry here: a failure is `null` and
// the caller tries again on its next run. It never throws and never logs the key.
import axios from "axios";
import fs from "fs";
import path from "path";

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

export async function askGateway(request: GatewayRequest): Promise<GatewayReply | null> {
  const key = gatewayKey();
  if (!key) return null;
  const headers = { "x-api-key": key, "anthropic-version": "2023-06-01" };
  try {
    models ??= axios
      .get<{ data: ListedModel[] }>(`${BASE_URL}/v1/models`, { headers, timeout: 15_000 })
      .then(response => response.data.data);
    const model = newestModel(await models, request.line);
    if (!model) throw new Error(`no ${request.line} model`);
    const { data } = await axios.post(
      `${BASE_URL}/v1/messages`,
      {
        model,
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
      { headers, timeout: request.timeoutMs ?? 90_000 }
    );
    if (data.stop_reason !== "end_turn") throw new Error(`stop_reason ${data.stop_reason}`);
    const blocks: Array<{ type: string; text?: string }> = data.content ?? [];
    const text = blocks.map(block => (block.type === "text" ? block.text : "")).join("");
    return text.trim() ? { text: text.trim(), model } : null;
  } catch (error) {
    models = null;
    console.warn(`[claude-gateway] no answer: ${why(error)}`);
    return null;
  }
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
