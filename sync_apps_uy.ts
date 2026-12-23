// Semanal (pm2 `currency-apps-uy`): salud y capturas de las fichas de /apps-hechas-en-uruguay.
//
// Por cada ficha publicada con web propia: un GET a su `url` (salud: `health.downSince` se fija al
// primer fallo y se limpia al primer éxito; con más de 14 días caída el app la saca del sitemap y la
// pasa a noindex) y, si hace falta (sin captura, más de 30 días o la web cambió de `<title>`), dos
// capturas webp con el Chrome del VPS (`launchChrome`, el que sí arranca en CentOS 7): escritorio
// 1280×800 y celular 390×844. Una captura en blanco o de un desafío anti-bot NO reemplaza la anterior.
// Los bytes van a `hechasenuyshots`; la ficha guarda sólo sus metadatos. Nunca toca el contenido.
//
// Antes de todo carga las fichas versionadas en `classes/apps-uy/fichas/` (ver classes/apps-uy/seed.ts):
// si una no pasa el validador no se carga ninguna. `--seed-only` hace sólo eso y es lo que corre el
// deploy del backend, para que una ficha sumada por commit esté en línea cuando el deploy termina.
//
// Una app sin web propia se fotografía en su ficha de tienda (`captureUrl`); la salud sólo se mide
// sobre la web propia. `--missing-shots` (lo lanza el deploy en segundo plano, después de
// `--seed-only`) hace sólo las fichas sin ninguna captura sumadas en los últimos 30 días: una ficha
// nueva tiene imagen cuando termina su deploy y no el martes siguiente.
//
// Un juego con ficha en Steam no se captura: portada, capturas, estado, precio de lista y reseñas salen de
// la API pública de la tienda en un solo pedido (classes/apps-uy/steam.ts), en cada corrida y también en el
// deploy. Si Steam no contesta queda lo leído la vez anterior y la corrida sigue.
//
// Un Chrome a la vez, reemplazado después de una captura fallida (classes/apps-uy/session.ts) y cerrado
// en `finally`, con tope de 15 minutos. Sale con 1 si ninguna web
// contestó (la red o el VPS, no los proyectos). `--dry-run` no escribe; `--only=<slug>` una sola.
import "./sentry_job";
import "dotenv/config";

import axios from "axios";
import { appConnection, appDbConfigured } from "./classes/appdb";
import {
  APPS_UY_HIDE_BANNERS_CSS,
  APPS_UY_VIEWPORTS,
  captureUrl,
  isBlankCapture,
  lacksShots,
  needsCapture,
  nextHealth,
  shotHash,
} from "./classes/apps-uy/capture";
import type { AppUy, AppUyShotKind, AppUyShotMeta } from "./classes/apps-uy/types";
import { CaptureSession } from "./classes/apps-uy/session";
import { planSeedWrite, readSeedFichas } from "./classes/apps-uy/seed";
import { fetchSteamItems, parseSteamItem } from "./classes/apps-uy/steam";
import { AppUyModel } from "./classes/models/AppUy";
import { AppUyShotModel } from "./classes/models/AppUyShot";
import { launchChrome, sleep, type Page } from "./classes/rentals/sources/social/chrome";

const RUN_BUDGET_MS = 15 * 60_000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 (+https://cambio-uruguay.com/apps-hechas-en-uruguay)";

/**
 * Espera a que la red se aquiete; si eso no pasa en 45 s pero la página ya cargó, sigue igual. bigu.ai en
 * celular nunca deja la red quieta (17/12/2026: escritorio 99 KB, celular «Navigation timeout of 45000 ms»).
 * Una página que no llegó a cargar sigue siendo una falla, y una en blanco la descarta `isBlankCapture`.
 */
async function gotoForCapture(page: Page, url: string): Promise<void> {
  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45_000 });
  } catch (error) {
    const ready = await page.evaluate(() => document.readyState).catch(() => "loading");
    if (ready === "loading") throw error;
    console.warn(`[apps-uy] ${url}: la red no se aquietó en 45 s, se captura la página ya cargada (${ready})`);
  }
}

async function checkSite(url: string): Promise<{ ok: boolean; status: number; title: string | null }> {
  try {
    const res = await axios.get<string>(url, {
      timeout: 20_000,
      maxRedirects: 5,
      responseType: "text",
      validateStatus: () => true,
      headers: { "user-agent": UA, "accept-language": "es-UY,es;q=0.9" },
    });
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(String(res.data ?? ""))?.[1]?.trim() || null;
    // Un 403 de un WAF a nuestra UA no es "caída": el sitio contesta. Caída = sin respuesta o 5xx/404/410.
    const ok = res.status < 400 || res.status === 403 || res.status === 429;
    return { ok, status: res.status, title };
  } catch {
    return { ok: false, status: 0, title: null };
  }
}

/** Las fichas del repo a la base. false = alguna no pasa el validador y no se cargó ninguna. */
async function applySeed(dryRun: boolean): Promise<boolean> {
  const files = readSeedFichas();
  const bad = files.filter(f => f.errors.length);
  for (const f of bad) console.error(`[apps-uy] ${f.file}: ${f.errors.join("; ")}`);
  if (bad.length) {
    console.error(`[apps-uy] ${bad.length} ficha(s) del repo con errores: no se carga ninguna.`);
    return false;
  }
  const now = new Date().toISOString();
  for (const { input } of files) {
    if (!input) continue;
    const existing = await AppUyModel.findOne({ slug: input.slug }, { _id: 0 }).lean<AppUy>();
    const write = planSeedWrite(existing, input, now);
    if (!write) continue;
    if (!dryRun) {
      const applied = write.kind === "replace"
        ? (await AppUyModel.replaceOne(write.filter, write.doc)).matchedCount
        : (await AppUyModel.updateOne(write.filter, { $setOnInsert: write.doc }, { upsert: true })).upsertedCount;
      if (!applied) continue;
    }
    console.log(`[apps-uy] ficha del repo ${input.slug}: ${write.changed.join(", ")}${dryRun ? " (dry-run)" : ""}`);
  }
  return true;
}

/** Portada, capturas, estado, precio de lista y reseñas de los juegos con ficha en Steam. Nunca corta la corrida. */
async function refreshSteam(dryRun: boolean, only?: string): Promise<void> {
  const filter: Record<string, unknown> = { status: "published", steam: { $ne: null } };
  if (only) filter.slug = only;
  try {
    const games = await AppUyModel.find(filter, { _id: 0, slug: 1, steam: 1 }).lean<Pick<AppUy, "slug" | "steam">[]>();
    if (!games.length) return;
    const items = await fetchSteamItems(games.map(game => game.steam!.id));
    const now = new Date().toISOString();
    const writes = games.flatMap(game => {
      const steamInfo = parseSteamItem(items.get(game.steam!.id), now);
      if (!steamInfo) console.warn(`[apps-uy] ${game.slug}: Steam no devolvió el juego ${game.steam!.id}, queda lo anterior`);
      return steamInfo ? [{ updateOne: { filter: { slug: game.slug }, update: { $set: { steamInfo } } } }] : [];
    });
    if (writes.length && !dryRun) await AppUyModel.bulkWrite(writes);
    console.log(`[apps-uy] Steam: ${writes.length} de ${games.length} juego(s) leídos${dryRun ? " (dry-run)" : ""}`);
  } catch (error) {
    console.warn(`[apps-uy] Steam no contestó, queda lo anterior: ${(error as Error).message}`);
  }
}

async function main(): Promise<number> {
  const dryRun = process.argv.includes("--dry-run");
  const only = process.argv.find(a => a.startsWith("--only="))?.slice("--only=".length);
  if (!appDbConfigured()) {
    console.error("[apps-uy] APP_MONGO_URI no está: las fichas viven en la base del app.");
    return 1;
  }
  const seeded = await applySeed(dryRun);
  const missingOnly = process.argv.includes("--missing-shots");
  if (!missingOnly) await refreshSteam(dryRun, only);
  if (process.argv.includes("--seed-only")) return seeded ? 0 : 1;
  const started = Date.now();
  const filter: Record<string, unknown> = { status: "published" };
  if (only) filter.slug = only;
  const all = await AppUyModel.find(filter, { history: 0 }).lean<AppUy[]>();
  const apps = missingOnly ? all.filter(app => lacksShots(app, new Date())) : all;
  console.log(`[apps-uy] ${apps.length} ficha(s)${missingOnly ? " sin captura" : ""}${dryRun ? " (dry-run)" : ""}`);
  if (!apps.length) return 0;

  let answered = 0;
  let checked = 0;
  const toShoot: { app: AppUy; kinds: AppUyShotKind[] }[] = [];

  for (const app of apps) {
    const target = captureUrl(app);
    // Sin web propia, de un juego de Steam no queda nada que mirar acá.
    if (!target || (app.steam && !app.url)) continue;
    checked++;
    const now = new Date();
    const site = await checkSite(target);
    if (site.status > 0) answered++;
    if (app.url) {
      // La salud es la de la web propia: una ficha de tienda caída no dice nada del proyecto.
      const health = nextHealth(app.health, site.ok, site.status, now.toISOString());
      console.log(`[apps-uy] ${app.slug}: ${site.status || "sin respuesta"}${health.downSince ? ` (caída desde ${health.downSince.slice(0, 10)})` : ""}`);
      if (!dryRun) await AppUyModel.updateOne({ slug: app.slug }, { $set: { health } });
    } else {
      console.log(`[apps-uy] ${app.slug}: ficha de tienda ${site.status || "sin respuesta"}`);
    }
    if (!site.ok) continue;
    const kinds = (["desktop", "mobile"] as AppUyShotKind[]).filter(kind => needsCapture(app, kind, site.title, now));
    if (kinds.length) toShoot.push({ app: { ...app, url: target }, kinds });
  }

  if (toShoot.length) {
    const session = new CaptureSession(() => launchChrome(null, "apps-uy"));
    try {
      shooting: for (const { app, kinds } of toShoot) {
        for (const kind of kinds) {
          if (Date.now() - started > RUN_BUDGET_MS) {
            console.warn("[apps-uy] tope de 15 minutos: el resto queda para la próxima.");
            break shooting;
          }
          const page = await session.page();
          if (!page) {
            console.warn("[apps-uy] sin Chrome: el resto queda sin captura esta corrida.");
            break shooting;
          }
          const vp = APPS_UY_VIEWPORTS[kind];
          try {
            await page.setViewport(vp);
            await gotoForCapture(page, app.url!);
            await page.addStyleTag({ content: APPS_UY_HIDE_BANNERS_CSS }).catch(() => undefined);
            await sleep(2000);
            const title = (await page.title()).trim();
            const webp = Buffer.from(await page.screenshot({ type: "webp", quality: 70 }));
            if (isBlankCapture(webp.length, title)) {
              console.warn(`[apps-uy] ${app.slug} ${kind}: captura descartada (${webp.length} B, «${title}»)`);
              continue;
            }
            const meta: AppUyShotMeta = {
              kind,
              hash: shotHash(webp),
              w: vp.width * vp.deviceScaleFactor,
              h: vp.height * vp.deviceScaleFactor,
              capturedAt: new Date().toISOString(),
              alt: title || app.name,
            };
            console.log(`[apps-uy] ${app.slug} ${kind}: ${Math.round(webp.length / 1024)} KB`);
            if (dryRun) continue;
            await AppUyShotModel.replaceOne(
              { slug: app.slug, kind },
              { slug: app.slug, kind, hash: meta.hash, webp, w: meta.w, h: meta.h, capturedAt: meta.capturedAt },
              { upsert: true },
            );
            const shots = [...(app.shots ?? []).filter(s => s.kind !== kind), meta];
            app.shots = shots;
            await AppUyModel.updateOne({ slug: app.slug }, { $set: { shots } });
          } catch (error) {
            console.warn(`[apps-uy] ${app.slug} ${kind}: ${(error as Error).message}`);
            // Una web que cuelga la pestaña no puede dejar sin captura a las que siguen.
            await session.discard();
          }
        }
      }
    } finally {
      await session.discard();
    }
  }

  if (checked > 0 && answered === 0) {
    console.error("[apps-uy] ninguna web contestó: el problema es la red, no los proyectos.");
    return 1;
  }
  return 0;
}

main()
  .then(async code => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(code);
  })
  .catch(error => {
    console.error(error);
    process.exit(1);
  });
