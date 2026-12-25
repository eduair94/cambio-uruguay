// The month's estimated AI spend, one file per month: `.anthropic-usage/<YYYY-MM>.jsonl`, one line
// per call (`{"t":…,"k":<label>,"m":<model>,"usd":…}`), appended by every cron process and by the API.
// `k` is the Claude key's label, or "gemini". Never a key. classes/anthropic.ts and classes/gemini.ts
// both write here and read their own monthly cap from it; the folder keeps its first name because the
// history is in it.
import fs from "fs";
import path from "path";

const LEDGER_REFRESH_MS = 5 * 60_000;

export const usageDir = (): string => process.env.ANTHROPIC_USAGE_DIR || path.join(process.cwd(), ".anthropic-usage");
const monthOf = (t: number): string => new Date(t).toISOString().slice(0, 7);

let ledger: { month: string; byLabel: Map<string, number>; loadedAt: number } | null = null;
let writeWarned = false;

/** This month's spend per label, from the file every process appends to; re-read every 5 minutes. */
export function monthSpend(now: number): Map<string, number> {
  const month = monthOf(now);
  if (!ledger || ledger.month !== month || now - ledger.loadedAt > LEDGER_REFRESH_MS) {
    const byLabel = new Map<string, number>();
    try {
      for (const line of fs.readFileSync(path.join(usageDir(), `${month}.jsonl`), "utf8").split("\n")) {
        if (!line.trim()) continue;
        try {
          const row = JSON.parse(line);
          if (typeof row?.k === "string" && Number.isFinite(row?.usd)) byLabel.set(row.k, (byLabel.get(row.k) ?? 0) + row.usd);
        } catch {
          /* a torn line from a concurrent writer costs one entry, not the ledger */
        }
      }
    } catch {
      /* no file yet this month */
    }
    ledger = { month, byLabel, loadedAt: now };
  }
  return ledger.byLabel;
}

/** Append one call. A ledger that cannot be written warns once and never breaks the answer. */
export function recordSpend(now: number, label: string, model: string, usd: number): void {
  const spend = monthSpend(now);
  spend.set(label, (spend.get(label) ?? 0) + usd);
  try {
    fs.mkdirSync(usageDir(), { recursive: true });
    const line = JSON.stringify({ t: new Date(now).toISOString(), k: label, m: model, usd: Math.round(usd * 1e6) / 1e6 });
    fs.appendFileSync(path.join(usageDir(), `${monthOf(now)}.jsonl`), `${line}\n`);
  } catch (e: any) {
    if (!writeWarned) console.warn(`[ai-spend] no pude anotar el gasto en ${usageDir()}: ${e?.message || e}`);
    writeWarned = true;
  }
}

/** Test seam: forget what was read, as a fresh process would. */
export function __resetSpendForTests(): void {
  ledger = null;
  writeWarned = false;
}
