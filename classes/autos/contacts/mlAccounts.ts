// Varias cuentas de Mercado Libre para el gesto "Ver teléfono" (classes/autos/contacts/mlSession.ts).
//
// Medido del 9 al 12/12/2026 con la cuenta del dueño: cada cuenta revela UN número por ventana
// RODANTE de 24 h (la corrida que llega antes de que se cumplan las 24 h de la última revelación
// sólo cobra «límite de contactos diarios»). Con dos jobs diarios en horarios fijos, viviendas
// (09:37) se quedaba siempre con el cupo y autos (09:17) llegaba 20 minutos antes de que se liberara:
// autos no reveló nada desde el 9/12. Por eso:
//   * una cuenta es un archivo de cookies: `ml-cookies.json` (la principal) y `ml-cookies-<N>.json`;
//   * cada cuenta guarda cuándo reveló y cuándo cobró el límite, y no se abre Chrome con ella hasta
//     que su ventana se libera (`accountFreeAt`);
//   * un solo job corre seguido y le da cada revelación al vertical que hace más que no recibe una
//     (`pickVertical`), así ninguno se queda sin nada.
//
// Nada de acá registra cookies ni datos de la cuenta: sólo la etiqueta ("principal", "2"…).
import fs from "node:fs";
import path from "node:path";
import { ML_CONTACTS_COOKIES, loadSessionCookies, type SessionCookie } from "./mlSession";

/** La ventana de ML es de 24 h; cinco minutos de margen para no cobrar el límite por segundos. */
export const ML_ACCOUNT_WINDOW_MS = 24 * 3_600_000 + 5 * 60_000;
/** Un límite sin revelación nuestra que lo explique (la cuenta se usó a mano): se vuelve a probar en 2 h. */
export const ML_LIMIT_RETRY_MS = 2 * 3_600_000;

export type MlVertical = "cars" | "properties";

export interface MlAccount {
  label: string;
  file: string;
  /** Cuándo se escribió el archivo: cookies nuevas reabren una cuenta con la sesión caída. */
  changedAt: number;
  cookies: SessionCookie[];
}

export interface MlAccountState {
  /** La primera revelación de la última corrida que reveló algo: desde ahí corre la ventana. */
  revealAt: string | null;
  limitAt: string | null;
  sessionInvalidAt: string | null;
  lastAttemptAt: string | null;
}

export interface MlAccountsState {
  accounts: Record<string, MlAccountState>;
  verticals: Record<MlVertical, { lastOkAt: string | null }>;
}

export const emptyAccountState = (): MlAccountState => ({
  revealAt: null,
  limitAt: null,
  sessionInvalidAt: null,
  lastAttemptAt: null,
});

export const emptyAccountsState = (): MlAccountsState => ({
  accounts: {},
  verticals: { cars: { lastOkAt: null }, properties: { lastOkAt: null } },
});

const ms = (iso: string | null): number | null => {
  if (!iso) return null;
  const value = Date.parse(iso);
  return Number.isFinite(value) ? value : null;
};

/**
 * Desde cuándo se puede usar la cuenta: `0` = ya, `Infinity` = hasta que lleguen cookies nuevas.
 * Una cuenta que no cobró el límite después de su última revelación está libre; una que lo cobró
 * espera a que se cumpla la ventana de esa revelación y, como mínimo, 2 h desde el límite.
 */
export function accountFreeAt(state: MlAccountState, changedAt: number, now: number): number {
  const invalid = ms(state.sessionInvalidAt);
  if (invalid !== null && invalid >= changedAt) return Infinity;
  const limit = ms(state.limitAt);
  const reveal = ms(state.revealAt);
  if (limit === null || (reveal !== null && reveal > limit)) return 0;
  const free = Math.max(limit + ML_LIMIT_RETRY_MS, reveal !== null ? reveal + ML_ACCOUNT_WINDOW_MS : 0);
  return free > now ? free : 0;
}

/** El vertical que hace más que no recibe un número, entre los que tienen avisos esperando. */
export function pickVertical(
  verticals: MlAccountsState["verticals"],
  available: Record<MlVertical, boolean>,
): MlVertical | null {
  const order: MlVertical[] = ["cars", "properties"];
  const open = order.filter(vertical => available[vertical]);
  if (!open.length) return null;
  return open.reduce((best, vertical) =>
    (ms(verticals[vertical]?.lastOkAt ?? null) ?? -Infinity) < (ms(verticals[best]?.lastOkAt ?? null) ?? -Infinity)
      ? vertical
      : best,
  );
}

/** `ml-cookies-2.json` → "2". La principal no entra acá. */
export function extraAccountLabel(name: string): string | null {
  return /^ml-cookies-(\d{1,2})\.json$/.exec(name)?.[1] ?? null;
}

/** La principal (`ML_CONTACTS_COOKIES` o `ml-cookies.json`) y las `ml-cookies-<N>.json` de la raíz. */
export function loadSessionAccounts(dir = process.cwd(), principal = ML_CONTACTS_COOKIES): MlAccount[] {
  const files: Array<{ label: string; file: string }> = [{ label: "principal", file: principal }];
  let names: string[] = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    names = [];
  }
  for (const name of names.sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) {
    const label = extraAccountLabel(name);
    if (label) files.push({ label, file: path.join(dir, name) });
  }
  const accounts: MlAccount[] = [];
  for (const { label, file } of files) {
    const cookies = loadSessionCookies(file);
    if (!cookies.length) continue;
    let changedAt = 0;
    try {
      changedAt = fs.statSync(file).mtimeMs;
    } catch {
      changedAt = 0;
    }
    accounts.push({ label, file, changedAt, cookies });
  }
  return accounts;
}
