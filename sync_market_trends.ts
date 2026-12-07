// Termómetro del mercado (pm2 `currency-market-trends`, 13:33 UTC, media hora después de
// `currency-market-series`): ¿sube, baja o no hay tendencia clara? por cohorte de alquiler, vivienda
// en venta y auto usado, y por cotización. Lee `marketseries` (APP DB) y las cotizaciones (base del
// backend) y escribe en la APP DB `markettrends`, `markettrendmetas` y, una vez por mes,
// `markettrendreports`. Diseño: docs/superpowers/specs/2026-11-29-termometro-del-mercado-design.md.
// Operación: docs/app/MARKET_TRENDS.md.
//
//   --dry-run              lee y calcula, imprime resumen, 10 veredictos y titulares; no escribe nada.
//   --report=AAAA-MM       arma SÓLO el informe de ese mes con los datos a su último día (no pisa uno
//                          existente; con --dry-run sólo lo imprime).
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appConnection, appDbConfigured } from "./classes/appdb";
import { MongooseServer, withTimeout } from "./classes/database";
import { primaryOf } from "./classes/markettrends/report";
import { refreshMarketTrends } from "./classes/markettrends/refresh";
import { TREND_VERTICALS, type MarketTrendDoc } from "./classes/markettrends/types";

const TAG = "[market-trends]";

function sampleLine(doc: MarketTrendDoc): string {
  const w = primaryOf(doc);
  const rate = w ? `${(w.ratePerMonth * 100).toFixed(2)} %/mes` : "-";
  const q = w?.q === null || w?.q === undefined ? "-" : w.q.toPrecision(2);
  const pending = doc.published?.pending ? ` (pendiente ${doc.published.pending.verdict} ×${doc.published.pending.count})` : "";
  return `${doc.key} · ${doc.label} · ${w?.days ?? "-"} d · ${w?.verdict ?? "-"} → publicado ${doc.published?.verdict ?? "-"}${pending} · ${rate} · q=${q} · n=${doc.latest.n} · ${doc.basis}`;
}

/** Ten samples: the biggest cohorts with a clear verdict first, then the biggest without one. */
function samples(docs: readonly MarketTrendDoc[]): MarketTrendDoc[] {
  const eligible = docs.filter((d) => primaryOf(d)?.eligible);
  const byN = (a: MarketTrendDoc, b: MarketTrendDoc): number => b.latest.n - a.latest.n;
  const clear = eligible.filter((d) => primaryOf(d)!.verdict !== "sin-tendencia").sort(byN);
  const flat = eligible.filter((d) => primaryOf(d)!.verdict === "sin-tendencia").sort(byN);
  return [...clear.slice(0, 6), ...flat].slice(0, 10);
}

async function main(): Promise<void> {
  const started = Date.now();
  const dryRun = process.argv.includes("--dry-run");
  const reportFlag = process.argv.find((a) => a.startsWith("--report="));
  const reportMonth = reportFlag ? reportFlag.slice("--report=".length) : undefined;

  // Las cotizaciones se leen por cambioInfo.ts, atado a la conexión mongoose por defecto (base del
  // backend), distinta de la del app: sin abrirla, fetchRecentSeries esperaría 10 s y devolvería []
  // en silencio (mismo motivo que sync_predictions.ts).
  try {
    await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  } catch (e: any) {
    console.error(`${TAG} no se llega a la base del backend (cotizaciones):`, e?.message || e);
    process.exit(1);
  }
  // El app llama MONGO_URI a su propia base; el puente de la raíz exige APP_MONGO_URI.
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  if (!appDbConfigured()) {
    console.error(`${TAG} APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong DB`);
    process.exit(1);
  }
  await appConnection().asPromise();

  const r = await refreshMarketTrends({ dryRun, reportMonth });

  console.log(`${TAG} series=${r.series} con-veredicto=${r.withVerdict} conservadas=${r.kept} podadas=${r.pruned}`);
  console.log(`${TAG} cotizaciones leídas: ${Object.entries(r.fxPoints).map(([c, n]) => `${c}=${n}`).join(" ")}`);
  if (r.summary) {
    for (const v of TREND_VERTICALS) {
      const c = r.summary.markets[v];
      const total = r.docs.filter((d) => d.vertical === v).length;
      console.log(`${TAG} ${v}: series=${total} con-veredicto=${c.eligible} sube=${c.sube} baja=${c.baja} sin-tendencia=${c.sinTendencia}`);
    }
    for (const doc of samples(r.docs)) console.log(`${TAG}   ${sampleLine(doc)}`);
  }
  if (r.report) {
    // A due report left unwritten (too few series) is a warning: it reaches Sentry Logs.
    if (r.reportNote && !r.reportWritten) console.warn(`${TAG} informe ${r.reportBuilt} sin escribir: ${r.reportNote}`);
    console.log(`${TAG} informe ${r.reportBuilt} (datos al ${r.report.dataAsOf})${r.reportWritten ? " ESCRITO" : ""}${r.reportNote ? ` — ${r.reportNote}` : ""}:`);
    for (const h of r.report.headlines) console.log(`${TAG}   · ${h.text}${h.n > 1 ? ` (n=${h.n})` : ""}`);
  }
  if (r.skipped) console.error(`${TAG} SALTEADO: ${r.skipped}`);
  if (dryRun) console.log(`${TAG} --dry-run: no se escribió nada`);
  console.log(`${TAG} ${((Date.now() - started) / 1000).toFixed(1)} s`);

  await appConnection()
    .close()
    .catch(() => undefined);
  process.exit(r.skipped ? 1 : 0);
}

main().catch((error) => {
  console.error(`${TAG} fatal`, error);
  process.exit(1);
});
