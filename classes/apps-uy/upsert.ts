// Cómo una carga del script se convierte en el documento que se guarda: qué cambió, qué se conserva
// (alta, capturas, salud) y la línea de historial. Puro, para que lo pruebe vitest sin Mongo.
import { APPS_UY_EMPTY_HEALTH, type AppUy, type AppUyInput } from "./types";

export const APPS_UY_HISTORY_MAX = 20;

const CONTENT_KEYS: (keyof AppUyInput)[] = [
  "status", "name", "url", "urlLabel", "docs", "platforms", "android", "ios", "steam", "category", "genre", "summary", "tagline",
  "howItWorks", "features", "audience", "price", "priceKind", "publisher", "uruguayBy", "origin", "originSource",
  "note", "faq", "sources", "verifiedAt",
];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** El documento a guardar y los campos de contenido que cambiaron; `changed` vacío = no escribir. */
export function planUpsert(existing: AppUy | null, input: AppUyInput, now: string, by: string): { doc: AppUy; changed: string[] } {
  const changed = existing ? CONTENT_KEYS.filter(key => !same(existing[key], input[key])) : ["alta"];
  const history = existing?.history ?? [];
  const doc: AppUy = {
    ...input,
    listedAt: existing?.listedAt ?? now,
    updatedAt: changed.length > 0 ? now : (existing?.updatedAt ?? now),
    shots: existing?.shots ?? [],
    health: existing?.health ?? { ...APPS_UY_EMPTY_HEALTH },
    // Lo leído de Steam es del juego que la ficha enlaza: si cambia el id, se lee de nuevo.
    steamInfo: existing?.steam?.id === input.steam?.id ? (existing?.steamInfo ?? null) : null,
    history:
      changed.length > 0
        ? [...history, { at: now, by, fields: changed.map(String) }].slice(-APPS_UY_HISTORY_MAX)
        : history,
  };
  return { doc, changed: changed.map(String) };
}
