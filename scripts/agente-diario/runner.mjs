#!/usr/bin/env node
// Ejecutor diario de mejoras de cambio-uruguay. Corre en el mini PC (Windows), por el Programador de
// tareas. Diseño, instalación y permisos: docs/seo/daily-improvement-agent.md.
//
//   node runner.mjs --modo=mejora            una corrida completa
//   node runner.mjs --modo=pagina
//   node runner.mjs --solo-drenar            sólo termina lo que quedó abierto de corridas anteriores
//   node runner.mjs --modo=mejora --dry-run  prepara el contexto y muestra el comando, sin Claude ni PR
//
// Reparto: el AGENTE elige, edita, prueba y commitea en local; ESTE script empuja, abre el PR (nunca
// en borrador), espera el merge y el deploy, y si algo queda en rojo se lo devuelve al agente. Claude
// no recibe el token de GitHub en su entorno. Un PR propio termina siempre mergeado o cerrado: por
// eso no se acumulan.
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { BRANCH_PREFIX, branchFor, decide, failingChecks, isTransientNetwork, isUsageLimit, parsePr, protectedTouched } from "./logic.mjs";

const run = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(HERE, "..", "..");
const HOME = process.env.AGENTE_HOME || "C:/Servidor/Agentes";
const CONTEXT = path.join(HOME, "contexto");
const LOGS = path.join(HOME, "logs");
const LOCK = path.join(HOME, "runner.lock");
const REPO = "eduair94/cambio-uruguay";
const SITE = "https://cambio-uruguay.com";
const MAX_FIXES = 2;
const HOUR = 3600_000;
const CLAUDE_TIMEOUT_MS = 3 * HOUR;
const SETTLE_TIMEOUT_MS = 3 * HOUR;
const DEPLOY_TIMEOUT_MS = HOUR;
const MIN_FREE_GB = 3;
const ROOM_TIMEOUT_MS = 3 * HOUR;

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const DRY = process.argv.includes("--dry-run");
const DRAIN_ONLY = process.argv.includes("--solo-drenar");
const MODE = arg("modo") || "mejora";
const DAY = new Date().toLocaleDateString("en-CA", { timeZone: "America/Montevideo" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readIf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");

/** Credenciales del ejecutor, fuera del repo y legibles sólo por su usuario. */
const secrets = Object.fromEntries(
  readIf(path.join(HOME, "agente.env"))
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.+)$/.exec(line.trim()))
    .filter(Boolean)
    .map((m) => [m[1], m[2]])
);
const scrub = (text) => Object.values(secrets).reduce((out, value) => (value.length > 8 ? out.split(value).join("***") : out), String(text));

fs.mkdirSync(LOGS, { recursive: true });
const logFile = path.join(LOGS, `${DAY}-${DRAIN_ONLY ? "drenar" : MODE}.log`);
function log(message) {
  const line = `${new Date().toISOString()} ${scrub(message)}`;
  console.log(line);
  fs.appendFileSync(logFile, `${line}\n`);
}

const HISTORY = path.join(HOME, "corridas.jsonl");
const record = (entry) => fs.appendFileSync(HISTORY, `${JSON.stringify({ day: DAY, mode: MODE, at: new Date().toISOString(), ...entry })}\n`);

async function notify(message) {
  log(`AVISO: ${message}`);
  if (DRY || !secrets.TELEGRAM_BOT_TOKEN || !secrets.TELEGRAM_CHAT_ID) return;
  await fetch(`https://api.telegram.org/bot${secrets.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: secrets.TELEGRAM_CHAT_ID, text: `Ejecutor diario: ${scrub(message)}`.slice(0, 3500) }),
  }).catch(() => log("Telegram no respondió"));
}

const git = async (...args) => (await run("git", args, { cwd: REPO_DIR, maxBuffer: 1e8 })).stdout.trim();
const ghEnv = { ...process.env, GH_TOKEN: secrets.GH_TOKEN ?? "" };
/** La red de casa corta a veces contra GitHub; una corrida de horas no se pierde por un handshake. */
async function withNetwork(call) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (attempt >= 5 || !isTransientNetwork(error.stderr || error.message)) throw error;
      await sleep(attempt * 20_000);
    }
  }
}
const gh = async (...args) => (await withNetwork(() => run("gh", args, { cwd: REPO_DIR, env: ghEnv, maxBuffer: 1e8 }))).stdout.trim();
const ghJson = async (...args) => JSON.parse(await gh(...args));

// El token viaja por el helper de gh: nunca queda en la URL del remoto ni en la configuración. El
// primer `credential.helper=` vacío descarta los del sistema, que abrirían una ventana.
const push = (branch) =>
  withNetwork(() =>
    run("git", ["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential", "push", "origin", `HEAD:refs/heads/${branch}`], {
      cwd: REPO_DIR,
      env: { ...ghEnv, GIT_TERMINAL_PROMPT: "0" },
    })
  );

/** npm es un .cmd en Windows y necesita shell: sólo líneas fijas, nunca texto que venga del agente. */
const shell = (command, cwd = REPO_DIR) => run(command, { cwd, shell: true, maxBuffer: 1e8, timeout: HOUR });

async function syncTo(ref) {
  await withNetwork(() => git("fetch", "--prune", "origin"));
  // Fallan cuando no hay nada que abortar, que es lo normal.
  for (const operation of ["merge", "rebase", "cherry-pick"]) await git(operation, "--abort").catch(() => {});
  await git("checkout", "-f", "--detach", ref);
  await git("clean", "-fd");
}

async function installIfNeeded() {
  const stamp = path.join(HOME, "deps.sha");
  const manifests = ["package.json", "app/package.json", "app/package-lock.json"];
  const want = (await Promise.all(manifests.map((file) => git("rev-parse", `HEAD:${file}`)))).join(" ");
  const present = ["node_modules", "app/node_modules"].every((dir) => fs.existsSync(path.join(REPO_DIR, dir)));
  if (present && readIf(stamp) === want) return;
  log("instalando dependencias");
  await shell("npm install --no-audit --no-fund");
  await shell("npm install --force --no-audit --no-fund", path.join(REPO_DIR, "app"));
  // npm reescribe el lockfile del app: sin esto el agente arranca con un cambio que no es suyo.
  await git("checkout", "--", ".");
  fs.writeFileSync(stamp, want);
}

/** El plan privado, por una clave SSH cuyo comando forzado sólo sabe imprimir este informe. */
async function privatePlan() {
  const key = path.join(HOME, "plan_ed25519");
  if (!fs.existsSync(key) || !secrets.PLAN_SSH_TARGET) return "NO DISPONIBLE: falta la clave de lectura del plan.";
  const options = ["-i", key, "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "-p", secrets.PLAN_SSH_PORT || "22"];
  // El ssh de Git y no el de Windows: aquél se cuelga leyendo la salida de un comando forzado.
  return run("C:/Program Files/Git/usr/bin/ssh.exe", [...options, secrets.PLAN_SSH_TARGET], { timeout: 180_000, maxBuffer: 1e8 }).then(
    (r) => r.stdout,
    (e) => `NO DISPONIBLE: ${scrub(e.message).slice(0, 200)}`
  );
}

/** Lo que el agente en la nube no veía. Vive FUERA del repo, que es público. */
async function buildContext() {
  fs.rmSync(CONTEXT, { recursive: true, force: true });
  fs.mkdirSync(CONTEXT, { recursive: true });
  const write = (name, text) => fs.writeFileSync(path.join(CONTEXT, name), text);

  const plan = await privatePlan();
  if (plan.startsWith("NO DISPONIBLE")) log(`plan: ${plan}`);
  write("plan.md", plan);
  write(
    "deuda-seo.txt",
    await shell("npm run -s seo_debt").then(
      (r) => r.stdout,
      (e) => `NO DISPONIBLE: ${e.message.slice(0, 300)}`
    )
  );
  const open = secrets.GH_TOKEN ? await ghJson("pr", "list", "--repo", REPO, "--state", "open", "--limit", "60", "--json", "number,title,isDraft,files") : [];
  const describe = (pr) => `- #${pr.number} ${pr.isDraft ? "(borrador) " : ""}${pr.title}\n  ${pr.files.slice(0, 25).map((f) => f.path).join(", ")}`;
  write("prs-abiertos.md", open.map(describe).join("\n") || "Ninguno.");
  write("corridas-anteriores.jsonl", readIf(HISTORY).split("\n").slice(-40).join("\n"));
}

/** Sólo lo que Claude Code necesita para arrancar: ni el token de GitHub ni el de Telegram. */
function claudeEnv() {
  const keep = ["PATH", "PATHEXT", "SYSTEMROOT", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "APPDATA", "LOCALAPPDATA", "PROGRAMFILES", "PROGRAMFILES(X86)", "PROGRAMDATA", "USERNAME", "NUMBER_OF_PROCESSORS", "OS"];
  return {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => keep.includes(name.toUpperCase()))),
    CLAUDE_CODE_OAUTH_TOKEN: secrets.CLAUDE_CODE_OAUTH_TOKEN ?? "",
    CLAUDE_CODE_GIT_BASH_PATH: "C:\\Program Files\\Git\\bin\\bash.exe",
    BASH_MAX_TIMEOUT_MS: String(HOUR / 2),
  };
}

const CLAUDE_BIN = path.join(HOME, "cli/node_modules/@anthropic-ai/claude-code/bin/claude.exe");
// `dontAsk`: lo que no está en la lista se niega sin esperar a nadie. El navegador es uno propio,
// sin cabeza y sin sesiones (mcp.json), nunca el Chrome del dueño.
const CLAUDE_ARGS = [
  ["-p", "--output-format", "json"],
  ["--model", "claude-opus-5-5"],
  ["--permission-mode", "dontAsk"],
  ["--allowedTools", "Bash,Read,Edit,Write,Glob,Grep,WebSearch,WebFetch,TodoWrite,mcp__navegador"],
  ["--add-dir", CONTEXT],
  ["--strict-mcp-config", "--mcp-config", path.join(HERE, "mcp.json")],
].flat();

function parseResult(out) {
  try {
    return JSON.parse(out.slice(out.indexOf("{")));
  } catch {
    return {}; // sin JSON no hay resultado: el texto crudo va igual al log
  }
}

function claude(promptText, sessionId) {
  const args = [...CLAUDE_ARGS, ...(sessionId ? ["--resume", sessionId] : [])];
  if (DRY) {
    log(`dry-run: ${CLAUDE_BIN} ${args.join(" ")}  (prompt de ${promptText.length} caracteres)`);
    return Promise.resolve({ text: "", sessionId: "", ok: true });
  }
  return new Promise((resolve) => {
    const child = spawn(CLAUDE_BIN, args, { cwd: REPO_DIR, env: claudeEnv(), windowsHide: true });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    const timer = setTimeout(() => execFile("taskkill", ["/PID", String(child.pid), "/T", "/F"], () => {}), CLAUDE_TIMEOUT_MS);
    child.on("error", (e) => (err += e.message));
    child.on("close", (code) => {
      clearTimeout(timer);
      const result = parseResult(out);
      const text = String(result.result ?? `${out}\n${err}`).trim();
      log(`claude terminó (código ${code}, ${result.num_turns ?? "?"} turnos):\n${text.slice(-4000)}`);
      resolve({ text, sessionId: result.session_id ?? sessionId ?? "", ok: code === 0 && result.is_error !== true });
    });
    child.stdin.on("error", () => {}); // el proceso pudo morir antes de leer el prompt
    child.stdin.end(promptText);
  });
}

function promptFrom(file, values = {}) {
  const all = { CONTEXTO: CONTEXT.split("\\").join("/"), HOY: DAY, MODO: MODE, ...values };
  return Object.entries(all).reduce((text, [name, value]) => text.split(`{{${name}}}`).join(value), readIf(path.join(HERE, file)));
}

/** ¿Hay algo commiteado para empujar? Tira si lo que quedó no se puede publicar. */
async function publishable() {
  if (await git("status", "--porcelain")) throw new Error("el agente dejó cambios sin commitear");
  if (!Number(await git("rev-list", "--count", "origin/main..HEAD"))) return false;
  const files = (await git("diff", "--name-only", "origin/main...HEAD")).split("\n").filter(Boolean);
  const touched = protectedTouched(files);
  if (touched.length) throw new Error(`tocó rutas protegidas: ${touched.join(", ")}`);
  return true;
}

const viewPr = (number) => ghJson("pr", "view", String(number), "--repo", REPO, "--json", "number,title,state,isDraft,mergeable,createdAt,headRefName,headRefOid,statusCheckRollup");

async function failureDetail(pr) {
  if (!failingChecks(pr.statusCheckRollup).length) return "(sin checks en rojo)";
  const runs = await ghJson("run", "list", "--repo", REPO, "--commit", pr.headRefOid, "--status", "failure", "--limit", "5", "--json", "databaseId,name");
  const sections = [];
  for (const { databaseId, name } of runs) {
    const failed = await gh("run", "view", String(databaseId), "--repo", REPO, "--log-failed").catch(() => "sin log");
    sections.push(`## ${name}\n${failed.split("\n").slice(-150).join("\n")}`);
  }
  return sections.join("\n\n") || "(sin log)";
}

async function repair(pr, reason, sessionId) {
  const detail = await failureDetail(pr);
  await syncTo(`origin/${pr.headRefName}`);
  await installIfNeeded();
  const before = await git("rev-parse", "HEAD");
  const result = await claude(promptFrom("prompt-arreglo.md", { PR: `#${pr.number} ${pr.title}`, MOTIVO: reason, DETALLE: detail }), sessionId);
  if ((await git("rev-parse", "HEAD")) !== before && (await publishable())) await push(pr.headRefName);
  return result;
}

/** Lleva un PR propio hasta un final: mergeado, o cerrado con el motivo. */
async function settle(number, sessionId) {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS;
  let session = sessionId;
  let fixes = 0;
  let retriggered = false;
  let why = "no se mergeó en tres horas";
  while (Date.now() < deadline) {
    const pr = await viewPr(number);
    const { action, reason } = decide(pr);
    if (action === "merged" || action === "closed") return pr;
    if (action === "ready") await gh("pr", "ready", String(number), "--repo", REPO);
    if (action === "retrigger" && !retriggered) {
      retriggered = true;
      await gh("pr", "close", String(number), "--repo", REPO);
      await gh("pr", "reopen", String(number), "--repo", REPO);
    }
    if (action === "fix") {
      if (fixes >= MAX_FIXES) {
        why = reason;
        break;
      }
      fixes += 1;
      log(`#${number}: ${reason}; arreglo ${fixes} de ${MAX_FIXES}`);
      const result = await repair(pr, reason, session);
      session = result.sessionId;
      if (isUsageLimit(result.text)) return { ...pr, paused: true };
    }
    await sleep(90_000);
  }
  await gh("pr", "close", String(number), "--repo", REPO, "--delete-branch", "--comment", `Cerrado por el ejecutor diario: ${why}. Las rutas quedan libres para otra corrida.`);
  return { ...(await viewPr(number)), why };
}

/** Después del merge: que el deploy termine y que cada ruta declarada conteste. */
async function productionProblems(routes, since) {
  const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
  let deploy;
  while (!deploy && Date.now() < deadline) {
    await sleep(60_000);
    const runs = await ghJson("run", "list", "--repo", REPO, "--workflow", "deploy.yml", "--branch", "main", "--limit", "10", "--json", "databaseId,status,conclusion,createdAt");
    deploy = runs.find((r) => Date.parse(r.createdAt) >= since && r.status === "completed" && r.conclusion !== "cancelled");
  }
  const problems = [];
  if (!deploy) problems.push("el deploy no terminó en una hora");
  else if (deploy.conclusion !== "success") problems.push(`el deploy ${deploy.databaseId} terminó en ${deploy.conclusion}`);
  for (const route of routes.slice(0, 12)) {
    const status = await fetch(`${SITE}${route}`, { headers: { "user-agent": "CambioUruguayBot/1.0" }, signal: AbortSignal.timeout(30_000) }).then(
      (r) => r.status,
      () => 0
    );
    if (status !== 200) problems.push(`${route} contesta ${status || "nada"}`);
  }
  return problems;
}

async function finishPr(number, routes, sessionId = "") {
  const pr = await settle(number, sessionId);
  if (pr.paused) {
    record({ pr: number, result: "sin-cupo" });
    return notify(`#${number} espera: el plan de Claude no tiene cupo para arreglarlo. La próxima corrida lo retoma.`);
  }
  if (pr.state !== "MERGED") {
    const why = pr.why ?? "lo cerró otra persona";
    record({ pr: number, title: pr.title, result: "cerrado", why });
    return notify(`#${number} «${pr.title}» se cerró sin mergear: ${why}.`);
  }
  const problems = await productionProblems(routes, Date.now() - 5 * 60_000);
  record({ pr: number, title: pr.title, routes, result: problems.length ? "mergeado-con-problemas" : "mergeado", problems });
  return notify(problems.length ? `#${number} mergeado, pero: ${problems.join("; ")}` : `#${number} en producción: ${pr.title}`);
}

/** Antes de empezar algo nuevo, lo que quedó abierto: un PR a medias reserva sus rutas. */
async function drain() {
  const open = (await ghJson("pr", "list", "--repo", REPO, "--state", "open", "--limit", "100", "--json", "number,headRefName")).filter((pr) => pr.headRefName.startsWith(BRANCH_PREFIX));
  log(`PRs propios abiertos: ${open.map((pr) => `#${pr.number}`).join(" ") || "ninguno"}`);
  for (const { number } of open) await finishPr(number, []);
}

async function daily() {
  const branch = branchFor(MODE, DAY);
  await syncTo("origin/main");
  if (!DRY && (await ghJson("pr", "list", "--repo", REPO, "--head", branch, "--state", "all", "--json", "number")).length) return log(`${branch} ya tuvo su PR`);
  await installIfNeeded();
  await buildContext();
  await git("checkout", "-B", branch, "origin/main");

  const result = await claude(promptFrom("prompt.md"));
  if (DRY) return undefined;
  if (isUsageLimit(result.text)) {
    record({ result: "sin-cupo" });
    return notify("el plan de Claude no tiene cupo; se reintenta en el próximo horario.");
  }
  if (!result.ok) throw new Error(`Claude no terminó bien: ${result.text.slice(0, 300)}`);
  if (!(await publishable())) {
    record({ result: "sin-cambios", why: result.text.slice(0, 1500) });
    return log("el agente decidió no abrir PR");
  }
  const pr = parsePr(readIf(path.join(CONTEXT, "pr.json")));
  const bodyFile = path.join(CONTEXT, "cuerpo.md");
  fs.writeFileSync(bodyFile, pr.body);
  await push(branch);
  await gh("pr", "create", "--repo", REPO, "--base", "main", "--head", branch, "--title", pr.title, "--body-file", bodyFile).catch((error) => {
    // Un corte puede llegar DESPUÉS de que GitHub lo creó: el reintento contesta que ya existe.
    if (!/already exists/i.test(error.stderr ?? "")) throw error;
  });
  const [{ number }] = await ghJson("pr", "list", "--repo", REPO, "--head", branch, "--state", "open", "--json", "number");
  log(`abierto #${number}`);
  return finishPr(number, pr.routes, result.sessionId);
}

/** El mini PC lo comparten las sesiones del dueño: sin memoria libre la suite falla por tiempo. */
async function waitForRoom() {
  const deadline = Date.now() + ROOM_TIMEOUT_MS;
  const freeGb = () => os.freemem() / 2 ** 30;
  while (freeGb() < MIN_FREE_GB) {
    if (Date.now() > deadline) throw new Error(`el mini PC siguió con menos de ${MIN_FREE_GB} GB libres durante tres horas`);
    log(`esperando lugar: ${freeGb().toFixed(1)} GB libres`);
    await sleep(10 * 60_000);
  }
}

/** Dos horarios y una corrida que puede durar horas: la segunda cede, no compite por el checkout. */
function acquireLock() {
  const pid = Number(readIf(LOCK));
  if (pid) {
    try {
      process.kill(pid, 0);
      return false;
    } catch {
      // el dueño del candado ya no existe
    }
  }
  fs.writeFileSync(LOCK, String(process.pid));
  return true;
}

if (!acquireLock()) {
  log("otra corrida sigue en curso; ésta se saltea");
  process.exit(0);
}
try {
  const missing = ["GH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN"].filter((name) => !secrets[name]);
  if (!DRY && missing.length) throw new Error(`faltan credenciales en agente.env: ${missing.join(", ")}`);
  await waitForRoom();
  if (!DRY) await drain();
  if (!DRAIN_ONLY) await daily();
} catch (error) {
  record({ result: "error", why: scrub(error.message).slice(0, 600) });
  await notify(`la corrida «${MODE}» falló: ${scrub(error.message).slice(0, 600)}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(LOCK, { force: true });
}
