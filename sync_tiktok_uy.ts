// Los videos de TikTok vinculados a Uruguay (pm2 `currency-tiktok-uy`, cada seis horas).
//
// Lee las cuentas que tocan, y Claude, con el plan del dueño, decide qué clip entra a /videos-de-tiktok-uruguay y en qué
// sección. Las cuentas salen de una lista inicial (classes/tiktokuy/seeds.ts), de las búsquedas que hace la OMEN 15 y de
// las menciones en los clips aceptados. Ver docs/app/TIKTOK_URUGUAY.md.
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { askWork } from "./classes/claude_work/queue";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { readChannel } from "./classes/tiktok/creator";
import { refreshTiktokUy } from "./classes/tiktokuy/refresh";
import { TIKTOK_UY_SEEDS } from "./classes/tiktokuy/seeds";
import { tiktokUyStore } from "./classes/tiktokuy/store";
import { lazyRelate } from "./classes/videos/related";
import { mirrorCoverTo } from "./classes/videos/tiktok";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI no está configurado: los clips viven en la base del app");
  const b2 = fbPhotosB2Config();
  const bucket = b2 ? new B2Bucket(b2) : null;
  const log = (line: string): void => console.log(`[tiktok-uy] ${line}`);
  if (!bucket) log("sin FB_PHOTOS_B2_*: los clips salen sin portada");

  const added = await tiktokUyStore.addAccounts(TIKTOK_UY_SEEDS.map(handle => ({ handle, origin: "lista" as const, found: "" })), new Date());
  if (added) log(`${added} cuentas nuevas de la lista`);
  const summary = await refreshTiktokUy({
    store: tiktokUyStore,
    read: handle => readChannel(handle),
    ask: async question => (await askWork({ ...question, model: "sonnet", web: false }))?.value ?? null,
    mirrorCover: (videoId, cover) => (bucket ? mirrorCoverTo(bucket, videoId, cover) : Promise.resolve(null)),
    relate: lazyRelate(),
    sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
    now: () => new Date(),
    log,
  });
  log(JSON.stringify(summary));
  if (summary.tiktokDown) throw new Error("TikTok no contestó ninguna de las diez primeras cuentas");
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[tiktok-uy]", error?.message || error);
    process.exit(1);
  });
