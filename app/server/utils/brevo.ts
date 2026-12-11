// Brevo's contacts API, for the promotional list only (docs/app/USUARIOS_Y_APORTES.md). Email keeps
// going out through Brevo's SMTP (utils/mailer.ts); this is the other half: the campaign list the
// owner writes to from Brevo's own screen.
//
// INERT until both values exist in app/.env: BREVO_API_KEY (a key with contacts permission) and
// BREVO_MARKETING_LIST_ID. Only addresses with a GRANTED permission are ever sent
// (server/tasks/marketing/brevo-sync.ts), and a withdrawal takes the address out.
const BASE = 'https://api.brevo.com/v3'

export interface BrevoConfig {
  apiKey: string
  listId: number
}

export function brevoConfig(): BrevoConfig | null {
  const cfg = (useRuntimeConfig() as { brevo?: { apiKey?: string; marketingListId?: string } })
    .brevo
  const apiKey = String(cfg?.apiKey || '').trim()
  const listId = Number(cfg?.marketingListId)
  return apiKey && Number.isInteger(listId) && listId > 0 ? { apiKey, listId } : null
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
