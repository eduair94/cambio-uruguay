// pm2 app `currency-bankos-brands` (daily). "Si no conozco el local, ¿cómo sé si me conviene el
// descuento?": para cada comercio de /descuentos-con-tarjeta-uruguay, una línea que diga QUÉ es
// (y una descripción, etiquetas, sitio, Instagram y fotos del sitio propio), preguntada a Gemini CON
// búsqueda de Google y aceptada sólo si las fuentes la sostienen (classes/bankosbrands/accept.ts).
//
// La lista de marcas sale del snapshot que ya escribe `currency-bankos` (APP DB `bankossnapshots`):
// ninguna llamada extra a Bankos. Detrás van las marcas que sólo publica Tengui (`kinguisnapshots`,
// job `currency-kingui`), con lo que sobre del presupuesto; si ese snapshot falta, no se lee o
// tiene más de 14 días, la corrida sigue con Bankos solo. Escribe APP DB `bankosbrandinfos`, un documento por marca, apenas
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
import { geminiCapped, geminiConfigured } from "./classes/gemini";
import { BankosSnapshotModel } from "./classes/models/BankosSnapshot";
import { BankosBrandInfoModel } from "./classes/models/BankosBrandInfo";
import { KinguiSnapshotModel } from "./classes/models/KinguiSnapshot";
import {
  candidatesFromKingui,
  candidatesFromSnapshot,
  dueAcrossSources,
  ERROR_TTL_DAYS,
  kinguiSnapshotUsable,
  montevideoDay,
  OK_TTL_DAYS,
  type KinguiBrandInput,
  type StoredState,
} from "./classes/bankosbrands/candidates";
import type { BrandCandidate } from "./classes/bankosbrands/types";
import { runBrands } from "./classes/bankosbrands/run";
import { BRAND_TEXT_VERSION } from "./classes/bankosbrands/accept";
import type { BankosBrandInfo } from "./classes/bankosbrands/types";

const DAY = 86_400_000;

function arg(name: string): string | null {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return null;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : "";
}

/**
 * Las marcas que sólo trae Tengui. Nunca corta la corrida: la segunda fuente es un agregado, y si
 * no está, las marcas de Bankos se preguntan igual.
 */
async function kinguiOnlyCandidates(bankosBrandIds: ReadonlySet<string>, now: Date): Promise<BrandCandidate[]> {
  try {
    // Sólo lo que hace falta: el documento entero lleva la copia cruda de cada registro de origen.
    const doc = (await KinguiSnapshotModel.findOne(
      { key: "latest" },
      {
        _id: 0,
        generatedAt: 1,
        "data.brands.id": 1,
        "data.brands.name": 1,
        "data.brands.category": 1,
        "data.brands.subcategory": 1,
        "data.brands.subcategories": 1,
        "data.brands.instagram": 1,
        "data.brands.bankosBrandId": 1,
        "data.brands.points.latitude": 1,
        "data.brands.points.longitude": 1,
        "data.brands.offers.endsAt": 1,
      }
    ).lean()) as { generatedAt?: Date | string; data?: { brands?: KinguiBrandInput[] } } | null;
    if (!doc?.data?.brands?.length) {
      console.log("[bankos-brands] no Tengui snapshot — asking about Bankos brands only.");
      return [];
    }
    if (!kinguiSnapshotUsable(doc.generatedAt, now)) {
      console.warn(`[bankos-brands] the Tengui snapshot is too old (${String(doc.generatedAt)}) — asking about Bankos brands only.`);
      return [];
    }
    return candidatesFromKingui(doc.data.brands, bankosBrandIds, montevideoDay(now));
  } catch (error) {
    console.warn("[bankos-brands] could not read the Tengui snapshot — asking about Bankos brands only:", (error as Error)?.message || error);
    return [];
  }
}

async function main(): Promise<void> {
  const dryRun = arg("dry-run") !== null;
  if (!appDbConfigured()) {
    console.error("[bankos-brands] APP_MONGO_URI is not set — refusing to run (the page reads the app's database).");
    process.exit(1);
  }
  if (geminiCapped()) {
    console.log("[bankos-brands] Gemini's monthly cap is reached — nothing asked until next month.");
    process.exit(0);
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

  const stored = (await BankosBrandInfoModel.find({}, { brandId: 1, name: 1, status: 1, checkedAt: 1, description: 1, textVersion: 1, _id: 0 }).lean()) as unknown as StoredState[];
  const storedById = new Map(stored.map((s) => [s.brandId, s]));
  const now = new Date();
  const kinguiOnly = await kinguiOnlyCandidates(new Set(candidates.map((c) => c.brandId)), now);
  const due = dueAcrossSources(candidates, kinguiOnly, stored, now, max);
  console.log(
    `[bankos-brands] brands=${candidates.length} tengui_only=${kinguiOnly.length} stored=${stored.length} due(this run)=${due.length} dryRun=${dryRun}`
  );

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
        // La versión también: si no, un resumen viejo con dirección se volvería a pedir cada noche.
        { $set: { checkedAt: new Date(now.getTime() - (OK_TTL_DAYS - ERROR_TTL_DAYS) * DAY), textVersion: BRAND_TEXT_VERSION } }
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
