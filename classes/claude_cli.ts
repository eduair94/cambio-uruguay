// Claude por su línea de comandos (`claude -p`), con el plan de quien la tiene abierta y sin clave de API.
//
// Es para lo que corre una persona o una tarea de su máquina: tandas de contenido, evaluaciones, pruebas de un
// prompt. Los jobs del servidor usan classes/anthropic.ts, con la clave de este producto. Regla del 23/12/2026:
// una tanda de investigaciones y las pruebas de otro proyecto gastaron en tres días el crédito de API que los
// productos usan todo el mes. Por eso acá no hay respaldo: sin sesión del CLI, falla y lo dice.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseJsonText, sniffImageMime, toClaudeSchema, type ClaudeEffort } from "./anthropic";

const DEFAULT_TIMEOUT_MS = 180_000;
const PLAN_LIMIT = /hit your .{0,20}limit|usage limit|out of (?:extra )?usage/i;
const WEB_TOOLS = "WebSearch,WebFetch";

export interface CliImage {
  data: Buffer;
  label?: string;
}

export interface CliOptions {
  system: string;
  /** Un nivel (`opus`, `sonnet`, `haiku`: el más nuevo) o un id completo. */
  model: string;
  effort?: ClaudeEffort;
  /** La respuesta tiene que cumplirlo y vuelve en `value`. Sin esquema, `value` es el JSON que haya en el texto. */
  schema?: unknown;
  images?: readonly CliImage[];
  /** Le deja buscar y abrir páginas; ninguna otra herramienta. */
  web?: boolean;
  timeoutMs?: number;
}

export interface CliReply<T> {
  text: string;
  value: T | undefined;
  model: string;
  /** Las páginas que la búsqueda devolvió o que abrió: lo que cite y no esté acá, no lo vio. */
  pages: string[];
  /** Lo que hubiera costado por la API: sirve para comparar tandas, no se cobra. */
  listPriceUsd: number;
}

/** Se terminó el cupo del plan: seguir preguntando no sirve, hay que cambiar de cuenta o esperar. */
export class ClaudePlanLimit extends Error {}

/** Lo que recibe un proceso: argumentos, entorno y entrada. Devuelve su salida entera. */
export type RunCli = (call: { args: string[]; env: NodeJS.ProcessEnv; input: string; timeoutMs: number }) => Promise<string>;

/** El entorno sin las variables de la API: con una clave a la vista, el CLI le cobra a ella en vez de usar el plan. */
const planEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("ANTHROPIC_")));

/** En Windows `claude` puede ser el .cmd de npm, que no se puede lanzar sin una consola en el medio. */
function cliPath(): string {
  if (process.env.CLAUDE_CLI) return process.env.CLAUDE_CLI;
  if (process.platform !== "win32") return "claude";
  const found = execFileSync("where", ["claude"], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  const candidates = [
    ...found.filter(file => /\.exe$/i.test(file)),
    ...found.map(file => path.join(path.dirname(file), "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe")),
  ];
  return candidates.find(file => fs.existsSync(file)) ?? "claude";
}

const runCli: RunCli = ({ args, env, input, timeoutMs }) =>
  new Promise((resolve, reject) => {
    // Fuera del repositorio: el CLI no tiene que leer sus instrucciones ni sus archivos.
    const child = spawn(cliPath(), args, { cwd: os.tmpdir(), env, windowsHide: true, timeout: timeoutMs });
    let out = "";
    let err = "";
    child.stdout.on("data", chunk => (out += chunk));
    child.stderr.on("data", chunk => (err += chunk));
    child.stdin.on("error", () => undefined);
    child.on("error", reject);
    child.on("close", (code, signal) =>
      out ? resolve(out) : reject(new Error(signal ? `el CLI no contestó en ${timeoutMs / 1000} s` : `el CLI salió con ${code}: ${err.slice(0, 300)}`))
    );
    child.stdin.end(input);
  });

function argsFor(opts: CliOptions): string[] {
  const args = [
    "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--no-session-persistence",
    "--setting-sources", "", "--strict-mcp-config", "--model", opts.model, "--system-prompt", opts.system,
    "--tools", opts.web ? WEB_TOOLS : "",
  ];
  if (opts.web) args.push("--allowedTools", WEB_TOOLS);
  if (opts.effort) args.push("--effort", opts.effort);
  if (opts.schema) args.push("--json-schema", JSON.stringify(toClaudeSchema(opts.schema)));
  return args;
}

function messageFor(prompt: string, images: readonly CliImage[]): string {
  const content = images.flatMap(({ data, label }) => {
    const mime = sniffImageMime(data);
    if (!mime) throw new Error("una imagen no es JPEG, PNG, GIF ni WebP");
    return [
      ...(label ? [{ type: "text", text: label }] : []),
      { type: "image", source: { type: "base64", media_type: mime, data: data.toString("base64") } },
    ];
  });
  return `${JSON.stringify({ type: "user", message: { role: "user", content: [...content, { type: "text", text: prompt }] } })}\n`;
}

/** La salida del CLI, un evento por línea. Lo que no es JSON no es un evento. */
const eventsOf = (out: string): Record<string, any>[] =>
  out.split("\n").flatMap(line => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });

function pagesOf(events: Record<string, any>[]): string[] {
  const seen = events.flatMap(({ tool_use_result: used }) => [
    ...(Array.isArray(used?.results) ? used.results : []).flatMap((found: any) => (Array.isArray(found?.content) ? found.content : [])),
    ...(used?.code === 200 ? [used] : []),
  ]);
  return [...new Set(seen.map(page => page?.url).filter((url): url is string => typeof url === "string"))];
}

/**
 * Una pregunta. `null` si la respuesta no sirve (vacía o fuera del esquema): se puede volver a preguntar.
 * Tira `ClaudePlanLimit` si se terminó el cupo, y un error común si el CLI no anda o no tiene sesión.
 */
export async function askClaudeCli<T>(prompt: string, opts: CliOptions, run: RunCli = runCli): Promise<CliReply<T> | null> {
  const out = await run({
    args: argsFor(opts),
    env: planEnv(),
    input: messageFor(prompt, opts.images ?? []),
    timeoutMs: opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  });

  const events = eventsOf(out);
  const result = events.find(event => event.type === "result");
  const text = String(result?.result ?? "").trim();
  if (!result || result.is_error) {
    if (PLAN_LIMIT.test(text)) throw new ClaudePlanLimit(text);
    throw new Error(`el CLI de Claude falló: ${text || result?.subtype || out.slice(0, 200)}`);
  }
  const value = (opts.schema ? result.structured_output : parseJsonText(text)) as T | undefined;
  if (opts.schema ? value === undefined : !text) return null;
  // Del arranque y no del consumo: con búsqueda web, un modelo chico resume las páginas y puede escribir más.
  const model = String(events.find(event => event.subtype === "init")?.model ?? opts.model);
  return { text, value, model, pages: pagesOf(events), listPriceUsd: Number(result.total_cost_usd) || 0 };
}
