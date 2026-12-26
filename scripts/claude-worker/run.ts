// La OMEN 15 contesta las preguntas de los jobs (docs/analytics/CLAUDE_OMEN15.md). La corre
// scripts/claude-worker/omen-run.ps1 cada 5 minutos: si no hay nada que contestar, termina en el acto.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { askClaudeCli } from "../../classes/claude_cli";
import { drain, type Account } from "../../classes/claude_work/worker";

const API = process.env.CLAUDE_WORK_API || "https://api.cambio-uruguay.com";
const home = os.homedir();
const PICKER = path.join(home, ".claude", "tools", "claude-accounts", "pick.mjs");
/** Una búsqueda con varias páginas abiertas; más que esto es una que no va a terminar. */
const ANSWER_MS = 8 * 60_000;

const token = fs.readFileSync(path.join(home, ".secrets", "cambio-claude-work.token"), "utf8").trim();
const log = (line: string): void => console.log(line);

async function post<T>(route: string, body: object): Promise<T> {
  const response = await fetch(`${API}/admin/claude-work/${route}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-work-token": token },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`${route}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/** Una respuesta ya pagada no se pierde por un corte de un minuto. */
async function deliver(id: string, outcome: object): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return void (await post("answer", { id, ...outcome }));
    } catch (error) {
      if (attempt === 5) throw error;
      await wait(attempt * 5_000);
    }
  }
}

async function pickAccount(tried: readonly string[]): Promise<Account | null> {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [PICKER, ...(tried.length ? ["--exclude", tried.join(",")] : [])]);
    const [label, dir] = stdout.trim().split("\t");
    return label && !tried.includes(label) ? { label, dir: dir === "default" ? null : dir } : null;
  } catch (error) {
    log(`cuentas: ${String((error as { stderr?: string }).stderr || (error as Error).message).trim().slice(0, 300)}`);
    return null;
  }
}

async function main(): Promise<void> {
  const answered = await drain({
    next: async () => (await post<{ question: any }>("next", {})).question,
    deliver,
    pickAccount,
    ask: ({ prompt, system, schema, model, web }, { dir }) => {
      if (dir) process.env.CLAUDE_CONFIG_DIR = dir;
      else delete process.env.CLAUDE_CONFIG_DIR;
      return askClaudeCli(prompt, { system, schema, model, web: web !== false, timeoutMs: ANSWER_MS });
    },
    wait,
    now: Date.now,
    log,
  });
  if (answered) log(`${answered} preguntas contestadas`);
}

main().catch(error => {
  log(`error: ${error.message}`);
  process.exitCode = 1;
});
