// Qué decide el job `currency-apps-uy` antes de tocar Chrome: si una captura hace falta, si la que
// salió sirve y cómo cambia la salud de la ficha. Puro (sin red ni Mongo) para que lo pruebe vitest.
import { createHash } from "crypto";
import type { AppUy, AppUyHealth, AppUyShotKind } from "./types";

/** Una captura de más de 30 días se rehace aunque la web no haya cambiado de título. */
export const APPS_UY_SHOT_MAX_AGE_DAYS = 30;
/** Con más de 14 días caída, la ficha avisa, sale del sitemap y pasa a noindex (ver el app). */
export const APPS_UY_STALE_DAYS = 14;
/** Una captura real de una web pesa decenas de KB; menos de esto es una página en blanco o un error. */
export const APPS_UY_MIN_SHOT_BYTES = 8192;

// «Your browser is not supported (406)»: lo que Carpincho (superapp.uy) le sirve al Chrome headless.
const CHALLENGE_TITLE = /just a moment|attention required|access denied|un momento|checking your browser|not supported|\(406\)/i;

export const APPS_UY_VIEWPORTS: Readonly<Record<AppUyShotKind, { width: number; height: number; isMobile: boolean; deviceScaleFactor: number }>> =
  Object.freeze({
    desktop: { width: 1280, height: 800, isMobile: false, deviceScaleFactor: 1 },
    mobile: { width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 },
  });

const DAY_MS = 86_400_000;

/**
 * Qué se fotografía: la web propia y, si la app no tiene, su ficha de tienda (Google Play antes que el
 * App Store). Sin captura la ficha queda sin imagen en la lista y en su página, y Clara (sólo Android)
 * estuvo así desde que se sumó porque el job salteaba toda app sin `url`.
 */
export function captureUrl(app: Pick<AppUy, "url" | "android" | "ios">): string | null {
  if (app.url) return app.url;
  if (app.android) return `https://play.google.com/store/apps/details?id=${encodeURIComponent(app.android.id)}&hl=es&gl=UY`;
  if (app.ios) return `https://apps.apple.com/uy/app/id${app.ios.id}`;
  return null;
}

/** `--missing-shots` (lo lanza el deploy): sólo fichas a las que les falta alguna captura, sumadas en estos días. */
export const APPS_UY_MISSING_SHOTS_DAYS = 30;

/**
 * Una ficha nueva sin captura se fotografía en el deploy que la carga, no el martes siguiente. Las de
 * más de 30 días esperan al semanal: una web que siempre bloquea a Chrome no lo relanza en cada deploy.
 */
export function lacksShots(app: Pick<AppUy, "shots" | "listedAt" | "steam">, now: Date): boolean {
  if (app.steam) return false;
  const kinds = new Set((app.shots ?? []).map(s => s.kind));
  if (kinds.has("desktop") && kinds.has("mobile")) return false;
  const age = now.getTime() - Date.parse(app.listedAt);
  return Number.isFinite(age) && age <= APPS_UY_MISSING_SHOTS_DAYS * DAY_MS;
}

/**
 * Hace falta capturar: no hay captura, tiene más de 30 días o la web cambió de `<title>`. Un juego con ficha
 * en Steam nunca: su imagen es la portada y las capturas que publicó el estudio (classes/apps-uy/steam.ts).
 */
export function needsCapture(
  app: Pick<AppUy, "shots" | "steam">,
  kind: AppUyShotKind,
  siteTitle: string | null,
  now: Date,
): boolean {
  if (app.steam) return false;
  const shot = app.shots.find(s => s.kind === kind);
  if (!shot) return true;
  const age = now.getTime() - Date.parse(shot.capturedAt);
  if (!Number.isFinite(age) || age > APPS_UY_SHOT_MAX_AGE_DAYS * DAY_MS) return true;
  return siteTitle !== null && siteTitle.trim() !== "" && siteTitle.trim() !== shot.alt.trim();
}

/** La captura es un desafío anti-bot o una página vacía: no reemplaza a la anterior. */
export function isBlankCapture(bytes: number, pageTitle: string): boolean {
  return bytes < APPS_UY_MIN_SHOT_BYTES || CHALLENGE_TITLE.test(pageTitle);
}

/** `downSince` se fija en el primer fallo, se conserva en los siguientes y se limpia al primer éxito. */
export function nextHealth(prev: AppUyHealth | null | undefined, ok: boolean, status: number, now: string): AppUyHealth {
  return {
    checkedAt: now,
    ok,
    status,
    downSince: ok ? null : (prev?.downSince ?? now),
  };
}

/** Caída hace más de APPS_UY_STALE_DAYS. */
export function isStale(health: AppUyHealth | null | undefined, now: Date): boolean {
  if (!health?.downSince) return false;
  return now.getTime() - Date.parse(health.downSince) > APPS_UY_STALE_DAYS * DAY_MS;
}

/** El hash corto que va en la URL de la captura: cambia con los bytes, así la URL puede ser inmutable. */
export function shotHash(buf: Buffer): string {
  return createHash("sha1").update(buf).digest("hex").slice(0, 12);
}

/** Oculta los avisos de cookies y consentimiento más comunes antes de capturar. */
export const APPS_UY_HIDE_BANNERS_CSS = [
  '[id*="cookie" i]', '[class*="cookie" i]', '[id*="consent" i]', '[class*="consent" i]',
  '[id*="gdpr" i]', '[class*="gdpr" i]', "#onetrust-banner-sdk", ".cc-window", "#CybotCookiebotDialog",
].join(",") + "{display:none!important;visibility:hidden!important}";
