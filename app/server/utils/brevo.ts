// Brevo's contacts API, for the promotional list only (docs/app/USUARIOS_Y_APORTES.md). Email keeps
// going out through Brevo's SMTP (utils/mailer.ts); this is the other half: the campaign list the
// owner writes to from Brevo's own screen.
//
// The key is a contacts-only key of the site's Brevo account. CI delivers it (GitHub secret
// BREVO_API_KEY → scripts/deploy-backend.sh) to `brevo_api_key` in the repo root, and it is read
// here at runtime, never compiled into the bundle (app/.env is baked into the build). Without that
// file or BREVO_API_KEY the sync does nothing. Only addresses with a GRANTED permission are ever
// sent (server/tasks/marketing/brevo-sync.ts), and a withdrawal takes the address out.
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const BASE = 'https://api.brevo.com/v3'

/** Written by CI next to app/, the app's working directory on the server. */
export const BREVO_KEY_FILE = 'brevo_api_key'
/** «Cambio Uruguay · Promociones» in the site's Brevo account (created 2026-12-11). Not a secret:
 *  without the key it opens nothing. BREVO_MARKETING_LIST_ID overrides it. */
export const BREVO_MARKETING_LIST_ID = 11
/** The contact attributes the sync fills, created on first use. */
export const BREVO_ATTRIBUTES = ['IDIOMA', 'ORIGEN', 'PERMISO'] as const

const KEY_SHAPE = /^xkeysib-[A-Za-z0-9-]{20,}$/
/** A key rotated by CI is picked up within this long, without a restart. */
const KEY_TTL_MS = 10 * 60_000
let keyCache: { value: string; at: number } | null = null
let attributesReady = false

export interface BrevoConfig {
  apiKey: string
  listId: number
}

function runtimeBrevo(): { apiKey?: string; marketingListId?: string } {
  return (
    (useRuntimeConfig() as { brevo?: { apiKey?: string; marketingListId?: string } }).brevo ?? {}
  )
}

/** The key: BREVO_API_KEY when set (development), else the file CI writes. Empty when neither. */
export async function brevoApiKey(now = Date.now()): Promise<string> {
  const fromEnv = String(runtimeBrevo().apiKey || '').trim()
  if (fromEnv) return fromEnv
  if (keyCache && now - keyCache.at < KEY_TTL_MS) return keyCache.value
  let value = ''
  try {
    value = (await readFile(resolve(process.cwd(), '..', BREVO_KEY_FILE), 'utf8')).trim()
  } catch {
    // No file: inert.
  }
  if (!KEY_SHAPE.test(value)) value = ''
  keyCache = { value, at: now }
  return value
}

/** Forget the cached key (tests). */
export function resetBrevoKeyCache(): void {
  keyCache = null
  attributesReady = false
}

export async function brevoConfig(): Promise<BrevoConfig | null> {
  const apiKey = await brevoApiKey()
  if (!apiKey) return null
  const raw = String(runtimeBrevo().marketingListId || '').trim()
  const listId = raw ? Number(raw) : BREVO_MARKETING_LIST_ID
  return Number.isInteger(listId) && listId > 0 ? { apiKey, listId } : null
}

async function call(cfg: BrevoConfig, path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'api-key': cfg.apiKey,
      accept: 'application/json',
      'content-type': 'application/json',
      ...init.headers,
    },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) {
    // Never the key: only the status and Brevo's own error code.
    const body = (await res.json().catch(() => null)) as { code?: string } | null
    throw new Error(`brevo ${path.split('?')[0]} ${res.status} ${body?.code ?? ''}`.trim())
  }
  return res
}

/** Creates the text attributes the sync fills, once per process. One that exists is not an error. */
export async function brevoEnsureAttributes(cfg: BrevoConfig): Promise<void> {
  if (attributesReady) return
  for (const name of BREVO_ATTRIBUTES) {
    try {
      await call(cfg, `/contacts/attributes/normal/${name}`, {
        method: 'POST',
        body: JSON.stringify({ type: 'text' }),
      })
    } catch (error) {
      // 400 «Attribute name must be unique»: already there.
      if (!(error instanceof Error && / 400 /.test(` ${error.message} `))) throw error
    }
  }
  attributesReady = true
}

/** Creates or updates the contact and puts it on the list. Never touches its blocklist flag. */
export async function brevoAddToList(
  cfg: BrevoConfig,
  email: string,
  attributes: Record<string, string>
): Promise<void> {
  await call(cfg, '/contacts', {
    method: 'POST',
    body: JSON.stringify({ email, listIds: [cfg.listId], updateEnabled: true, attributes }),
  })
}

/** Takes addresses off the list. An address Brevo does not know is not an error. */
export async function brevoRemoveFromList(cfg: BrevoConfig, emails: string[]): Promise<void> {
  if (!emails.length) return
  try {
    await call(cfg, `/contacts/lists/${cfg.listId}/contacts/remove`, {
      method: 'POST',
      body: JSON.stringify({ emails }),
    })
  } catch (error) {
    // 400 «Contact already removed from list and/or does not exist»: the goal is met.
    if (!(error instanceof Error && / 400 /.test(` ${error.message} `))) throw error
  }
}

/**
 * Addresses that unsubscribed through a Brevo campaign's own link (Brevo blocklists them) since
 * `since`: the site must learn it too, or a later form could look like a fresh permission.
 */
export async function brevoBlocklistedSince(cfg: BrevoConfig, since: Date): Promise<string[]> {
  const out: string[] = []
  for (let offset = 0; offset < 5000; offset += 500) {
    const res = await call(
      cfg,
      `/contacts?limit=500&offset=${offset}&modifiedSince=${encodeURIComponent(since.toISOString())}`
    )
    const body = (await res.json()) as {
      contacts?: Array<{ email?: string; emailBlacklisted?: boolean }>
    }
    const contacts = body.contacts ?? []
    for (const c of contacts) if (c.emailBlacklisted && c.email) out.push(c.email.toLowerCase())
    if (contacts.length < 500) break
  }
  return out
}
