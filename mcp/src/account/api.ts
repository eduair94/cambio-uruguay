// The account of whoever connected, through the site's own account API (/api/me/*). One client per
// request, never cached and never shared: two people must not see each other's answer. The token was
// issued by the site for this server and goes back only to the site, which checks it again on every
// call. Nothing here logs a token or an answer.

import { createHash } from "node:crypto";
import { toQuery, type QueryValue } from "../format.js";
import { DEFAULT_SITE_BASE_URL, SiteError, siteErrorMessage, VERSION } from "../site.js";

export type AccountScope = "account:read" | "account:write";

export interface AccountApi {
  readonly scopes: readonly string[];
  request<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, options?: { query?: Record<string, QueryValue>; body?: unknown }): Promise<T>;
}

/** What the site says no with, in words a person understands. */
const REASONS: Record<string, string> = {
  auth_required: "El acceso a tu cuenta venció o se quitó. Volvé a conectar Cambio Uruguay en tu asistente.",
  insufficient_scope: "Esta conexión sólo puede leer tu cuenta. Para hacer cambios, conectala de nuevo y dejá marcado el permiso.",
  limit_reached: "Llegaste al máximo de avisos guardados. Borrá uno que ya no uses.",
  too_many_requests: "Creaste demasiados avisos seguidos. Probá más tarde.",
  donation_required: "Ese aviso es parte del plan Completo.",
  invalid_alert: "Los datos del aviso no son válidos.",
  account_required: "Para los avisos hace falta una cuenta con correo o con Google, no una sesión de invitado.",
  email_unavailable: "El correo de avisos no está funcionando ahora. Probá más tarde.",
  email_unverified: "El correo de tu cuenta no está verificado. Verificalo en cambio-uruguay.com/cuenta.",
  push_unavailable: "Las notificaciones no están funcionando ahora. Probá con el correo.",
  push_not_registered: "No activaste las notificaciones en ningún dispositivo. Se activan en cambio-uruguay.com/cuenta.",
  temporarily_unavailable: "No se pudo guardar ahora. Reintentá en un momento.",
  not_found: "No lo encontramos en tu cuenta.",
  "no-channel": "El aviso necesita al menos un canal: correo, notificación o Telegram.",
};

interface Refusal {
  statusMessage?: unknown;
  data?: { code?: unknown };
}

function refusalText(status: number, body: Refusal | null): string {
  const code = typeof body?.data?.code === "string" ? body.data.code : "";
  const said = typeof body?.statusMessage === "string" ? body.statusMessage : "";
  const known = REASONS[code] ?? REASONS[said];
  if (known) return known;
  if (status === 401) return REASONS.auth_required!;
  // The panel explains itself in Spanish; a short English status is not for the person.
  if ((status === 400 || status === 403 || status === 404 || status === 409) && /[áéíóúñ¿]|\.$/.test(said)) return said.slice(0, 300);
  return siteErrorMessage(status);
}

interface Deps {
  fetch?: typeof fetch;
}

const headersOf = (token: string) => ({
  accept: "application/json",
  authorization: `Bearer ${token}`,
  "user-agent": `cambio-uruguay-mcp/${VERSION} (+https://mcp.cambio-uruguay.com)`,
});

export function httpAccountApi(token: string, scopes: readonly string[], baseUrl = DEFAULT_SITE_BASE_URL, deps: Deps = {}): AccountApi {
  const base = baseUrl.replace(/\/$/, "");
  const doFetch = deps.fetch ?? fetch;
  return {
    scopes,
    async request<T>(method: string, path: string, { query, body }: { query?: Record<string, QueryValue>; body?: unknown } = {}): Promise<T> {
      let res: Response;
      try {
        res = await doFetch(`${base}${path}${toQuery(query)}`, {
          method,
          headers: { ...headersOf(token), ...(body === undefined ? {} : { "content-type": "application/json" }) },
          body: body === undefined ? undefined : JSON.stringify(body),
          redirect: "error",
          signal: AbortSignal.timeout(25_000),
        });
      } catch {
        throw new SiteError(503, "No se pudo conectar con cambio-uruguay.com; reintentá en unos minutos.");
      }
      const answer = (await res.json().catch(() => null)) as unknown;
      if (!res.ok) throw new SiteError(res.status, refusalText(res.status, answer as Refusal | null));
      if (answer === null) throw new SiteError(502, "cambio-uruguay.com devolvió una respuesta ilegible.");
      return answer as T;
    },
  };
}

export type TokenCheck = { ok: true; scopes: string[] } | { ok: false; status: 401 | 503 };

/** The site checks the token on every account call too: this memory only saves the extra question. */
const CHECK_TTL_MS = 30_000;

/** Asks the site whether a token is good for this server (`resource`), and for what. */
export function tokenChecker(resource: string, baseUrl = DEFAULT_SITE_BASE_URL, deps: Deps & { now?: () => number } = {}) {
  const doFetch = deps.fetch ?? fetch;
  const now = deps.now ?? Date.now;
  const good = new Map<string, { until: number; scopes: string[] }>();
  return async (token: string): Promise<TokenCheck> => {
    if (!/^cuat_[\w-]{20,100}$/.test(token)) return { ok: false, status: 401 };
    const id = createHash("sha256").update(token).digest("hex");
    const hit = good.get(id);
    if (hit && hit.until > now()) return { ok: true, scopes: hit.scopes };
    good.delete(id);
    try {
      const res = await doFetch(`${baseUrl.replace(/\/$/, "")}/api/oauth/session`, {
        headers: headersOf(token),
        redirect: "error",
        signal: AbortSignal.timeout(8_000),
      });
      if (res.status === 401) return { ok: false, status: 401 };
      if (!res.ok) return { ok: false, status: 503 };
      const session = (await res.json()) as { resource?: unknown; scopes?: unknown; expiresAt?: unknown };
      // A token for another door of the site is not for this one.
      if (session.resource !== resource || !Array.isArray(session.scopes)) return { ok: false, status: 401 };
      const scopes = session.scopes.map(String);
      const expires = Date.parse(String(session.expiresAt)) || 0;
      if (good.size >= 5_000) good.clear();
      good.set(id, { until: Math.min(now() + CHECK_TTL_MS, expires), scopes });
      return { ok: true, scopes };
    } catch {
      return { ok: false, status: 503 };
    }
  };
}
