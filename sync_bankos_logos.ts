// pm2 app `currency-bankos-logos` (daily). El logo de cada comercio de
// /descuentos-con-tarjeta-uruguay: la lista no tenía ninguno y sin él una fila de texto no se
// distingue de la de al lado. Ver docs/app/DESCUENTOS_LOGOS.md.
//
// Orden (classes/bankoslogos/resolve.ts): el Instagram que una fuente ya le atribuyó → su sitio
// oficial → el logo de Tengui → el sitio que se adivina por el nombre → una cuenta de Instagram
// encontrada buscando que diga Uruguay. Las dos últimas las reconoce un juez (judge.ts, Claude con
// Gemini de respaldo). Lo elegido se copia al bucket de fotos (fotos.cambio-uruguay.com/logos/…).
//
// Sin tope de marcas ni de reloj (lo sacó el dueño el 21/12/2026): varias a la vez, cada una guardada
// apenas se resuelve, así que si el cron de mañana corta la corrida la próxima sigue donde quedó.
//
// Lee sólo lo que ya escribieron otros jobs: `bankossnapshots` (currency-bankos), `bankosbrandinfos`
// (currency-bankos-brands) y `kinguisnapshots` (currency-kingui). Escribe APP DB `bankosbrandlogos`,
// un documento por marca, apenas lo resuelve.
//
// Instagram con la API propia (`igapi_key` en la raíz, la escribe el deploy; o `IGAPI_KEY`). Sin
// clave corre igual con el sitio y Tengui, y anota la marca para volver cuando la haya.
//
//   --dry-run    resuelve 8 marcas, no copia ni escribe nada, imprime lo que guardaría
//   --limit=N    a lo sumo N marcas (también con --dry-run)
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { BankosSnapshotModel } from "./classes/models/BankosSnapshot";
import { BankosBrandInfoModel } from "./classes/models/BankosBrandInfo";
import { BankosBrandLogoModel } from "./classes/models/BankosBrandLogo";
import { KinguiSnapshotModel } from "./classes/models/KinguiSnapshot";
import { kinguiSnapshotUsable } from "./classes/bankosbrands/candidates";
import { readOfficialSite } from "./classes/bankosbrands/site";
import { buildLogoInputs, type KinguiBrandRow } from "./classes/bankoslogos/candidates";
import { createInstagramClient, gatedInstagram, instagramKey } from "./classes/bankoslogos/instagram";
import { askJudge } from "./classes/bankoslogos/judge";
import { fetchImageBytes } from "./classes/bankoslogos/resolve";
import { reframeStored, runLogos } from "./classes/bankoslogos/run";
import type { ResolveDeps } from "./classes/bankoslogos/resolve";
import type { BrandLogoRecord } from "./classes/bankoslogos/types";
import { llmConfigured } from "./classes/llm";

function arg(name: string): string | null {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return null;
  return hit.includes("=") ? hit.slice(hit.indexOf("=") + 1) : "";
}

async function kinguiBrands(now: Date): Promise<KinguiBrandRow[]> {
  try {
    const doc = (await KinguiSnapshotModel.findOne(
      { key: "latest" },
      {
        _id: 0,
        generatedAt: 1,
        "data.brands.id": 1,
        "data.brands.bankosBrandId": 1,
        "data.brands.name": 1,
        "data.brands.logoUrl": 1,
        "data.brands.website": 1,
        "data.brands.instagram": 1,
        "data.brands.category": 1,
        "data.brands.subcategory": 1,
        "data.brands.points.address": 1,
      }
    ).lean()) as { generatedAt?: Date | string; data?: { brands?: KinguiBrandRow[] } } | null;
    if (!doc?.data?.brands?.length || !kinguiSnapshotUsable(doc.generatedAt, now)) {
      console.log("[bankos-logos] no usable Tengui snapshot — Bankos brands and their sites only.");
      return [];
    }
    return doc.data.brands;
  } catch (error) {
    console.warn("[bankos-logos] could not read the Tengui snapshot:", (error as Error)?.message || error);
    return [];
  }
}

async function main(): Promise<void> {
  const dryRun = arg("dry-run") !== null;
  if (!appDbConfigured()) {
    console.error("[bankos-logos] APP_MONGO_URI is not set — refusing to run (the page reads the app's database).");
    process.exit(1);
  }
  const b2 = fbPhotosB2Config();
  if (!b2 && !dryRun) {
    console.error("[bankos-logos] no FB_PHOTOS_B2_* credentials — nowhere to copy the logos to.");
    process.exit(1);
  }
  const bucket = b2 ? new B2Bucket(b2) : null;
  const key = instagramKey();
  const instagram = key ? gatedInstagram(createInstagramClient(key)) : null;
  if (!instagram) console.log("[bankos-logos] no Instagram API key (igapi_key / IGAPI_KEY) — sites and Tengui only.");

  const now = new Date();
  const snapshot = (await BankosSnapshotModel.findOne({ key: "latest" }, { _id: 0, "data.brands": 1, "data.brandLocations": 1 }).lean()) as any;
  const infos = await BankosBrandInfoModel.find({ status: "ok" }, { _id: 0, brandId: 1, instagram: 1, website: 1, summary: 1 }).lean();
  const inputs = buildLogoInputs({
    bankosBrands: snapshot?.data?.brands ?? {},
    brandLocations: snapshot?.data?.brandLocations ?? {},
    brandInfos: infos as any[],
    kinguiBrands: await kinguiBrands(now),
  });
  if (!inputs.length) {
    console.error("[bankos-logos] no brands in the Bankos or Tengui snapshots — run currency-bankos first.");
    process.exit(1);
  }

  const stored = (await BankosBrandLogoModel.find({}, { _id: 0, createdAt: 0, updatedAt: 0, __v: 0 }).lean()) as unknown as BrandLogoRecord[];
  const records = new Map(stored.map((r) => [r.brandId, r]));
  const limitArg = Number(arg("limit"));
  const maxBrands = Number.isFinite(limitArg) && limitArg > 0 ? Math.floor(limitArg) : dryRun ? 8 : undefined;
  console.log(`[bankos-logos] brands=${inputs.length} stored=${stored.length} instagram=${instagram ? "yes" : "no"} dryRun=${dryRun}`);

  const samples: BrandLogoRecord[] = [];
  const deps: ResolveDeps = {
    instagram,
    judge: llmConfigured() ? askJudge : null,
    fetchBytes: (url) => fetchImageBytes(url),
    readSite: (website, name, domainMatches) => readOfficialSite(website, name, domainMatches),
    put: async (name, bytes, type) => {
      if (dryRun || !bucket) return;
      await bucket.put(name, bytes, type);
    },
  };
  const save = async (record: BrandLogoRecord): Promise<void> => {
    if (dryRun) {
      samples.push(record);
      return;
    }
    await BankosBrandLogoModel.updateOne({ brandId: record.brandId }, { $set: record }, { upsert: true });
  };
  if (!dryRun) {
    const reframed = await reframeStored(records, deps, save);
    if (reframed.reviewed || reframed.failed) console.log(`[bankos-logos] stored logos reframed ${JSON.stringify(reframed)}`);
  }
  const summary = await runLogos({ inputs, records, deps, save, maxBrands, log: (line) => console.log(line) });

  if (dryRun) for (const s of samples) console.log(`[bankos-logos] would save ${s.brandId}: ${s.status} ${s.source ?? ""} ${s.sourceUrl ?? ""}`);
  console.log(`[bankos-logos] done ${JSON.stringify({ ...summary, instagramCalls: instagram?.calls() ?? 0 })}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[bankos-logos] failed:", error);
    process.exit(1);
  });
