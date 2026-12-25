// Weekly fact refresh behind /mejores-prestamos-uruguay (pm2 app `currency-loan-tiers`).
//
// Walks the lender catalogue one at a time asking the private Claude endpoint to re-read each
// lender's own pages, verifies every citation itself, and writes ONE snapshot row to the NUXT APP
// database. The page's tier order is computed from those facts, so this job is what keeps the
// ranking honest without anybody re-grading it by hand.
//
// It is deliberately hard to make this job do damage:
//   - it stands down entirely when the endpoint has no budget left for the human whose
//     subscription it is (classes/claude.ts `claudeHasBudget`);
//   - a lender it cannot verify keeps last week's facts (classes/loantiers/merge.ts carryForward),
//     and a run that verified few of them does not move the date of the board;
//   - a run that claims most of the catalogue changed at once is refused and the previous one stands.
// The page therefore degrades to "stale but correct", never to blank or wrong.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appDbConfigured } from "./classes/appdb";
import { loadCapEditions } from "./classes/bcurates/store";
import { legalCaps } from "./classes/bcurates/table";
import { claudeConfigured } from "./classes/claude";
import { workEnabled } from "./classes/claude_work/queue";
import { MongooseServer, withTimeout } from "./classes/database";
import { LOAN_TIER_LENDERS } from "./classes/loantiers/catalog";
import { emptyBook, noteConditions } from "./classes/loantiers/conditions";
import { carryForward, evaluateRun, verifiedOn, withoutLegalCaps } from "./classes/loantiers/merge";
import { researchAllLenders } from "./classes/loantiers/research";
import { loadLoanTierSnapshot, saveLoanTierSnapshot } from "./classes/loantiers/store";
import { LOAN_TIER_SNAPSHOT_KEY } from "./classes/loantiers/types";

async function main(): Promise<void> {
  // The app's own env names this MONGO_URI. The root bridge requires APP_MONGO_URI so it cannot
  // accidentally write to cambio-uy; map it explicitly for this job, exactly as the chair-tier
  // job does.
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;

  if (!appDbConfigured()) {
    console.error("[loan-tiers] falta APP_MONGO_URI/MONGO_URI — no se escribe en la base equivocada");
    process.exit(1);
  }
  // `claudeConfigured()` already warns with the variable's name. Not naming it here is not
  // cosmetic: tests/claude_endpoint_ownership.test.ts greps the tree for that literal and fails if
  // any file other than classes/claude.ts mentions it, so that the quota rules keep having exactly
  // one owner.
  if (!workEnabled() && !claudeConfigured()) {
    console.warn("[loan-tiers] el endpoint de Claude no está configurado — se conserva el snapshot anterior");
    process.exit(0);
  }

  await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  const caps = (await loadCapEditions()).map(legalCaps);
  const stored = await loadLoanTierSnapshot();
  const previous = stored && { ...stored, patches: withoutLegalCaps(stored.patches, caps) };
  const { patches: found, attempted } = await researchAllLenders(LOAN_TIER_LENDERS);
  const patches = withoutLegalCaps(found, caps);
  const decision = evaluateRun(previous, patches, LOAN_TIER_LENDERS);

  if (!decision.accept) {
    console.warn(`[loan-tiers] no se publica: ${decision.reason}`);
    process.exit(0);
  }

  const merged = carryForward(previous?.patches ?? [], patches);
  const now = new Date().toISOString();
  const book = previous?.conditions ?? noteConditions(emptyBook(), previous?.patches ?? [], LOAN_TIER_LENDERS, "");
  await saveLoanTierSnapshot({
    key: LOAN_TIER_SNAPSHOT_KEY,
    asOf: verifiedOn(merged, LOAN_TIER_LENDERS.length) ?? now,
    model: "claude",
    patches: merged,
    changes: decision.changes,
    verified: patches.length,
    total: LOAN_TIER_LENDERS.length,
    conditions: noteConditions(book, patches, LOAN_TIER_LENDERS, now.slice(0, 10)),
  });

  console.log(
    `[loan-tiers] ${patches.length}/${attempted} prestamistas reverificados (catálogo: ${LOAN_TIER_LENDERS.length}), ` +
      `${decision.changes.length} cambios · ${merged.length} fichas con datos`
  );
  for (const change of decision.changes) console.log(`[loan-tiers]   ${change.name}: ${change.text}`);
  process.exit(0);
}

main().catch((error) => {
  console.error("[loan-tiers] sync failed", error);
  process.exit(1);
});
