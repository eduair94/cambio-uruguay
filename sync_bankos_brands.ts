// pm2 app `currency-bankos-brands` (daily). "Si no conozco el local, ¿cómo sé si me conviene el
// descuento?": para cada comercio de /descuentos-con-tarjeta-uruguay, una línea que diga QUÉ es
// (y una descripción, etiquetas, sitio, Instagram y fotos del sitio propio), preguntada a Gemini CON
// búsqueda de Google y aceptada sólo si las fuentes la sostienen (classes/bankosbrands/accept.ts).
//
// La lista de marcas sale del snapshot que ya escribe `currency-bankos` (APP DB `bankossnapshots`):
// ninguna llamada extra a Bankos. Escribe APP DB `bankosbrandinfos`, un documento por marca, apenas
// tiene cada resultado. Presupuesto BANKOS_BRANDS_MAX (400) preguntas por corrida, de 2 en 2; tres
// respuestas vacías seguidas (cuota) cortan la corrida y salen con 0.
//
// Gemini y no Claude: la búsqueda web de Claude se cobra por búsqueda (ver classes/llm.ts).
//
//   --dry-run    pregunta por 5 marcas, imprime lo que guardaría y no escribe nada
//   --limit=N    a lo sumo N preguntas (por debajo de BANKOS_BRANDS_MAX)
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { geminiConfigured } from "./classes/gemini";
import { BankosSnapshotModel } from "./classes/models/BankosSnapshot";
import { BankosBrandInfoModel } from "./classes/models/BankosBrandInfo";
import { candidatesFromSnapshot, dueCandidates, ERROR_TTL_DAYS, OK_TTL_DAYS, type StoredState } from "./classes/bankosbrands/candidates";
import { runBrands } from "./classes/bankosbrands/run";
import type { BankosBrandInfo } from "./classes/bankosbrands/types";

const DAY = 86_400_000;

function arg(name: string): string | null {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return null;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : "";
}

async function main(): Promise<void> {
  const dryRun = arg("dry-run") !== null;
  if (!appDbConfigured()) {
    console.error("[bankos-brands] APP_MONGO_URI is not set — refusing to run (the page reads the app's database).");
    process.exit(1);
  }
  if (!geminiConfigured()) {
    console.error("[bankos-brands] no Gemini key — nothing to ask with.");
    process.exit(1);
  }

  const envMax = Number(process.env.BANKOS_BRANDS_MAX);
  const budget = Number.isFinite(envMax) && envMax > 0 ? Math.floor(envMax) : 400;
  const limitArg = Number(arg("limit"));
  const max = dryRun ? 5 : Number.isFinite(limitArg) && limitArg > 0 ? Math.min(budget, Math.floor(limitArg)) : budget;

  const snapshot = await BankosSnapshotModel.findOne({ key: "latest" }).lean();
  const candidates = candidatesFromSnapshot((snapshot as any)?.data);
  if (!candidates.length) {
    console.error("[bankos-brands] the Bankos snapshot has no brands — run currency-bankos first.");
    process.exit(1);
  }

  const stored = (await BankosBrandInfoModel.find({}, { brandId: 1, status: 1, checkedAt: 1, _id: 0 }).lean()) as unknown as StoredState[];
  const storedById = new Map(stored.map((s) => [s.brandId, s]));
  const now = new Date();
  const due = dueCandidates(candidates, stored, now, max);
  console.log(`[bankos-brands] brands=${candidates.length} stored=${stored.length} due(this run)=${due.length} dryRun=${dryRun}`);

  const samples: BankosBrandInfo[] = [];
  const save = async (info: BankosBrandInfo): Promise<void> => {
    if (dryRun) {
      samples.push(info);
      return;
    }
    const previous = storedById.get(info.brandId);
    if (previous?.status === "ok" && info.status !== "ok") {
      // Una relectura que falla no borra un resumen bueno: se conserva y se reintenta en 14 días.
      await BankosBrandInfoModel.updateOne(
        { brandId: info.brandId },
        { $set: { checkedAt: new Date(now.getTime() - (OK_TTL_DAYS - ERROR_TTL_DAYS) * DAY) } }
      );
      return;
    }
    await BankosBrandInfoModel.updateOne({ brandId: info.brandId }, { $set: info }, { upsert: true });
  };

  const result = await runBrands(due, {
    concurrency: 2,
    save,
    log: (line) => console.log(line),
  });

  if (dryRun) {
    for (const info of samples) console.log(JSON.stringify(info, null, 2));
  }
  console.log(
    `[bankos-brands] asked=${result.asked} ok=${result.ok} not_found=${result.notFound} error=${result.errors} no_reply=${result.noReply}${result.stoppedEarly ? " (stopped early: quota)" : ""}`
  );
  process.exit(0);
}

main().catch((error) => {
  console.error("[bankos-brands] failed:", error?.message || error);
  process.exit(1);
});
