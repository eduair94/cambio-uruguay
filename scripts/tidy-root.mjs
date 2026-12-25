#!/usr/bin/env node
// Moves the scratch that agent sessions leave in the repo root (screenshots, logs, dumped pages,
// one-off probes, `.sdd-*` work folders) into `.scratch/<kind>/`, which is gitignored.
//
// Only entries git IGNORES are touched: a tracked file, or an untracked one that is not ignored
// (someone's work in progress), never moves. Files the backend reads from the root at runtime
// (secrets, sessions, job bookkeeping) are on KEEP and stay where the code looks for them.
//
//   npm run tidy-root            move
//   npm run tidy-root -- --dry   only list what would move
//
// New scratch should go to `.scratch/` (or the session's own scratchpad) from the start: see
// AGENTS.md, "Archivos de trabajo".
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  statSync,
} from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SCRATCH = ".scratch";
const dry = process.argv.includes("--dry");

// Read at runtime from the root, or tooling/state folders other programs expect right here.
const KEEP = new Set([
  ".git",
  SCRATCH,
  "node_modules",
  "dist",
  "_wt",
  ".agents",
  ".claude",
  ".serena",
  ".superpowers",
  ".impeccable",
  ".artifacts",
  ".anthropic-usage",
  ".codex-attachments",
  ".codex-remote-attachments",
  ".playwright-mcp",
  "package-lock.json",
  "sheet_key.json",
  "serviceAccount.json",
  "ga4_key.json",
  "proxy.txt",
  "proxy_scrape.json",
  "prex_session.txt",
  "prex_login_attempt.txt",
  "oca_session.json",
  "santander_session.json",
  "scotiabank_session.json",
  "dolarahora_session.json",
  "dolarahora_refresh_token",
  "brevo_api_key",
  "feedback_reply_copy",
  "dataforseo_auth",
  "igapi_key",
  "claude_cli_api_key",
  "gemini_api_key",
  "creator_report.json",
  "ml-cookies.json",
  "infocasas-cookies.json",
  "last_sync.txt",
  "rate_rejections.json",
  "last_frozen_quotes.json",
  "last_usd_uyu.json",
]);
const keep = (name) =>
  KEEP.has(name) ||
  name === ".env" ||
  name.startsWith(".env.") ||
  // Extra Mercado Libre accounts for the phone reveals (classes/autos/contacts/mlAccounts.ts).
  /^ml-cookies-\d{1,2}\.json$/.test(name) ||
  // Google service-account keys (`<project>-<12 hex>.json`), referenced by path from .env files.
  /-[0-9a-f]{12}\.json$/.test(name);

const KIND_BY_EXT = {
  ".png": "screenshots",
  ".jpg": "screenshots",
  ".jpeg": "screenshots",
  ".webp": "screenshots",
  ".gif": "screenshots",
  ".mp4": "screenshots",
  ".b64": "screenshots",
  ".log": "logs",
  ".stackdump": "logs",
  ".html": "pages",
  ".yml": "pages",
  ".txt": "pages",
  ".json": "data",
  ".csv": "data",
};
function kindOf(name) {
  if (name.startsWith(".sdd-")) return "sdd";
  if (statSync(join(ROOT, name)).isDirectory()) return "misc";
  return KIND_BY_EXT[extname(name).toLowerCase()] ?? "misc";
}

function ignoredNames(names) {
  if (!names.length) return new Set();
  // --stdin with -z: names like `&9` or `nul` pass through untouched. Exit 1 = none ignored.
  let out = "";
  try {
    out = execFileSync("git", ["check-ignore", "--stdin", "-z"], {
      cwd: ROOT,
      input: names.join("\0") + "\0",
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    if (error.status !== 1) throw error;
  }
  return new Set(out.split("\0").filter(Boolean));
}

function freeTarget(dir, name) {
  let target = join(dir, name);
  for (let i = 2; existsSync(target); i++) target = join(dir, `${i}-${name}`);
  return target;
}

// A file touched in the last hour may belong to a session that is still running: leave it.
const RECENT_MS = 60 * 60 * 1000;
const recent = (name) =>
  Date.now() - statSync(join(ROOT, name)).mtimeMs < RECENT_MS;

const candidates = readdirSync(ROOT).filter(
  (name) => !keep(name) && !recent(name),
);
const ignored = ignoredNames(candidates);
const moves = candidates.filter((name) => ignored.has(name));

const counts = {};
for (const name of moves) {
  const kind = kindOf(name);
  counts[kind] = (counts[kind] ?? 0) + 1;
  const dir = join(ROOT, SCRATCH, kind);
  if (dry) {
    console.log(`${kind}\t${name}`);
    continue;
  }
  mkdirSync(dir, { recursive: true });
  renameSync(join(ROOT, name), freeTarget(dir, name));
}

const summary = Object.entries(counts)
  .map(([kind, n]) => `${kind} ${n}`)
  .join(", ");
console.log(
  moves.length
    ? `${dry ? "Would move" : "Moved"} ${moves.length} entries to ${SCRATCH}/ (${summary}).`
    : "Root is tidy: nothing ignored to move.",
);
