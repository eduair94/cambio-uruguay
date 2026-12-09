// The TikTok demand queue (pm2 `currency-tiktok-demand`, docs/app/TIKTOK_DEMAND.md).
//
// WHY: TikTok shows what Uruguayans ask about money weeks before it shows up in Search Console, and
// Search Console only sees queries where the site already appears. The OMEN 15 reads the curated
// accounts and posts each video (tiktok-mcp/src/collect.ts → /api/tiktok-demand/ingest); this job
// has Claude say what each new video is about, groups the topics, checks each group against the
// site's own index and writes ONE document the private /estadisticas-de-busqueda reads.
//
// WHAT IT DOES NOT DO: publish anything. Like currency-search-demand, the queue is for a person to
// read and decide; a video's transcript never goes on a page.
//
// Flags:
//   --dry-run      analyzes in memory and prints the queue, writes nothing (not even `analysis`)
//   --reanalyze    re-reads every video in the window, not only the new ones
//   --limit=N      videos analyzed this run (150 by default)
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { notifyAdmin } from "./classes/notify";
import { refreshTiktokDemand, saveTiktokDemand, tiktokQueueWouldRegress } from "./classes/tiktokdemand/refresh";

function flagValue(name: string): number | undefined {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`));
  const parsed = hit ? Number(hit.split("=")[1]) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) {
    console.error("[tiktok-demand] APP_MONGO_URI no está configurado: los videos y la cola viven en la base del app.");
    process.exit(1);
  }
  try {
    const queue = await refreshTiktokDemand({
      reanalyze: process.argv.includes("--reanalyze"),
      budget: flagValue("limit"),
      dryRun,
      log: line => console.log(`[tiktok-demand] ${line}`),
    });
    console.log(
      `[tiktok-demand] ${queue.videos} videos en ${queue.windowDays} días, ${queue.relevant} con tema, ` +
        `${queue.items.length} filas; último envío de la OMEN 15: ${queue.collectorLastRunAt?.toISOString() ?? "nunca"}`
    );

    if (dryRun) {
      for (const item of queue.items.slice(0, 15)) {
        console.log(`  ${item.verdict.padEnd(9)} ${item.score.toFixed(1).padStart(6)}  ${item.query}  (${item.channels.join(", ")})`);
      }
      console.log("[tiktok-demand] DRY RUN: no se escribió nada");
      process.exit(0);
    }

    if (await tiktokQueueWouldRegress(queue)) {
      console.warn("[tiktok-demand] la cola salió vacía y la guardada tiene filas: se conserva la anterior");
      process.exit(0);
    }
    await saveTiktokDemand(queue);

    const fresh = queue.items.filter(i => i.verdict === "nueva").slice(0, 5);
    if (fresh.length) {
      const body = fresh.map(i => `• _${i.query}_ — ${i.channels.length} cuenta(s), ${i.plays} reproducciones`).join("\n");
      await notifyAdmin(`*TikTok: temas sin página* (${queue.asOf})\n${body}`);
    }
  } catch (error) {
    console.error(`[tiktok-demand] la corrida falló, se conserva la cola anterior: ${error instanceof Error ? error.message : "error"}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch(() => {
  console.error("[tiktok-demand] sync failed");
  process.exit(1);
});
