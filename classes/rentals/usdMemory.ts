// The last dollar the rates API really answered, on this machine's disk.
//
// Fourteen jobs need a USD/UYU reference to compare prices, and most of them refused to run whenever
// the API took too long to answer (CAMBIO-URUGUAY-BACKEND-29, -22): a whole catalogue refresh lost to
// a number that moves well under one per cent a day. They all run on the same box, so a file next to
// `last_frozen_quotes.json` is enough. Only a live answer is ever written, with its own date, so the
// age limit counts from the real quote and never rolls forward by being reused.
import fs from "fs";
import path from "path";
import { previousUsdUyu } from "../autos/rateFallback";

export const USD_MEMORY_FILE = path.resolve(process.cwd(), "last_usd_uyu.json");

export function rememberUsdUyu(rate: number, now: Date = new Date(), file: string = USD_MEMORY_FILE): void {
  try {
    const partial = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(partial, JSON.stringify({ usdUyu: rate, generatedAt: now.toISOString() }));
    fs.renameSync(partial, file);
  } catch {
    // Bookkeeping: without it a job behaves as it did before this file existed.
  }
}

/** The remembered rate if it is plausible and at most 72 h old (classes/autos/rateFallback.ts). */
export function recallUsdUyu(now: Date = new Date(), file: string = USD_MEMORY_FILE): { rate: number; at: string } | null {
  try {
    return previousUsdUyu(JSON.parse(fs.readFileSync(file, "utf8")), now);
  } catch {
    return null;
  }
}

/** The live rate, remembered; without one, the last remembered; 0 when there is neither. */
export function liveOrRememberedUsdUyu(live: number, now: Date = new Date(), file: string = USD_MEMORY_FILE): number {
  if (live > 0) {
    rememberUsdUyu(live, now, file);
    return live;
  }
  const last = recallUsdUyu(now, file);
  if (!last) return 0;
  console.warn(`[usd] la API de cotizaciones no contestó; se usa la última leída: ${last.rate} (${last.at})`);
  return last.rate;
}
