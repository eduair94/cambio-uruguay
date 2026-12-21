import "./sentry_job";
import "dotenv/config";

import { writeFileSync } from "fs";
import { appDbConfigured } from "./classes/appdb";
import { buildKinguiSync, storeKinguiSnapshot } from "./classes/kingui/sync";

function arg(name: string): string | null {
  const hit = process.argv.find(
    (value) => value === `--${name}` || value.startsWith(`--${name}=`),
  );
  if (!hit) return null;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : "";
}

async function main(): Promise<void> {
  const dryRun = arg("dry-run") !== null;
  const jsonPath = arg("json");
  if (!dryRun && !appDbConfigured()) {
    console.error(
      "[kingui] APP_MONGO_URI is not set — refusing to write the crossed snapshot in the wrong database.",
    );
    process.exit(1);
  }
  const snapshot = await buildKinguiSync({ official: arg("no-official") === null });
  if (jsonPath) writeFileSync(jsonPath, JSON.stringify(snapshot));
  if (dryRun) {
    console.log("[kingui] dry-run: no se escribió MongoDB");
    return;
  }
  await storeKinguiSnapshot(snapshot);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[kingui] failed:", error?.message || error);
    process.exit(1);
  });
