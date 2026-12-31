// The rules of the site's OAuth server, without a database: what an application may ask for, where the
// answer may go and which routes its token opens. Server side in server/utils/oauth*.ts, the consent
// page in pages/cuenta/autorizar.vue. See docs/api/OAUTH.md.

export const OAUTH_ISSUER = 'https://cambio-uruguay.com'
export const OAUTH_CONSENT_PATH = '/cuenta/autorizar'
/** What a token is for: the MCP server with an account, or the account API called directly. */
export const OAUTH_MCP_RESOURCE = 'https://mcp.cambio-uruguay.com/mcp/cuenta'
export const OAUTH_API_RESOURCE = `${OAUTH_ISSUER}/api/me`

export const OAUTH_SCOPES = ['account:read', 'account:write'] as const
export type OAuthScope = (typeof OAUTH_SCOPES)[number]

export const OAUTH_ACCESS_PREFIX = 'cuat_'
export const OAUTH_REFRESH_PREFIX = 'curt_'

/** The scopes asked for that exist here. Nothing asked = both, and the reader decides on the page. */
export function oauthScopesOf(raw: unknown): OAuthScope[] {
  const asked = typeof raw === 'string' ? raw.split(/\s+/).filter(Boolean) : []
  if (!asked.length) return [...OAUTH_SCOPES]
  // Writing without reading makes no sense: a tool reads what it changes.
  if (asked.includes('account:write')) return [...OAUTH_SCOPES]
  return asked.includes('account:read') ? ['account:read'] : []
}

/** The resource a token is for, or null for one that is not ours. */
export function oauthResourceOf(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return OAUTH_MCP_RESOURCE
  if (typeof raw !== 'string' || raw.length > 500) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.hash || url.username || url.password) return null
  const path = url.pathname.replace(/\/+$/, '')
  if (url.origin === new URL(OAUTH_MCP_RESOURCE).origin)
    return ['', '/mcp', '/mcp/cuenta'].includes(path) ? OAUTH_MCP_RESOURCE : null
  return `${url.origin}${path}` === OAUTH_API_RESOURCE ? OAUTH_API_RESOURCE : null
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])
/** Editors that come back through their own link. Any other needs a reverse-domain name (a dot). */
const APP_SCHEMES = new Set(['cursor:', 'vscode:', 'vscode-insiders:', 'windsurf:', 'claude:'])

function parsedRedirect(raw: unknown): URL | null {
  if (typeof raw !== 'string' || !raw || raw.length > 500 || /[\s\\]/.test(raw)) return null
  try {
    return new URL(raw)
  } catch {
    return null
  }
}

/** Where an application may ask to be sent back to. */
export function oauthRedirectAllowed(raw: unknown): raw is string {
  const url = parsedRedirect(raw)
  if (!url || url.hash || url.username || url.password) return false
  if (url.protocol === 'https:') return Boolean(url.hostname)
  if (url.protocol === 'http:') return LOOPBACK.has(url.hostname)
  return APP_SCHEMES.has(url.protocol) || /^[a-z][a-z\d+-]*(?:\.[a-z\d+-]+)+:$/.test(url.protocol)
}

/** An application on the reader's computer opens a different port each time (RFC 8252, 7.3). */
export function oauthRedirectShape(raw: string): string {
  const url = parsedRedirect(raw)
  if (!url || url.protocol !== 'http:' || !LOOPBACK.has(url.hostname)) return raw
  url.port = ''
  return url.href
}

export const oauthRedirectMatches = (registered: readonly string[], asked: unknown): boolean =>
  oauthRedirectAllowed(asked) &&
  registered.some(uri => oauthRedirectShape(uri) === oauthRedirectShape(asked))

export interface OAuthDestination {
  /** `web`: a site; `device`: a program on this computer; `app`: an installed application. */
  kind: 'web' | 'device' | 'app'
  /** What the page shows: the site's host or the application's scheme. */
  label: string
  /** The company behind a host we know. The name an application gives itself proves nothing. */
  known: string | null
}

const KNOWN_HOSTS: Readonly<Record<string, string>> = Object.freeze({
  'claude.ai': 'Claude',
  'claude.com': 'Claude',
  'chatgpt.com': 'ChatGPT',
})

export function oauthDestination(uri: string): OAuthDestination {
  const url = new URL(uri)
  if (url.protocol === 'https:')
    return { kind: 'web', label: url.host, known: KNOWN_HOSTS[url.host] ?? null }
  if (url.protocol === 'http:') return { kind: 'device', label: url.hostname, known: null }
  return { kind: 'app', label: url.protocol.slice(0, -1), known: null }
}

/** The name an application gives itself, as plain text. */
export function oauthClientName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : ''
  const clean = text
    .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .trim()
  return clean || 'Aplicación sin nombre'
}

export const oauthChallengeValid = (raw: unknown): raw is string =>
  typeof raw === 'string' && /^[\w-]{43}$/.test(raw)
export const oauthVerifierValid = (raw: unknown): raw is string =>
  typeof raw === 'string' && /^[\w.~-]{43,128}$/.test(raw)

/** Adds the answer to the address the application gave, keeping the query it already had. */
export function oauthRedirectTo(
  uri: string,
  answer: Readonly<Record<string, string | undefined>>
): string {
  const url = new URL(uri)
  for (const [name, value] of Object.entries(answer))
    if (value !== undefined) url.searchParams.set(name, value)
  url.searchParams.set('iss', OAUTH_ISSUER)
  return url.href
}

/**
 * Every route an application's token opens, and the scope it needs. Anything else answers 403, so a new
 * account route is closed until somebody adds it here. Left out on purpose: payments and donations,
 * API keys, the assistant's conversations, Telegram, devices, contacts and the owner's pages.
 */
export const OAUTH_ROUTES: readonly (readonly [method: string, path: string, scope: OAuthScope])[] =
  Object.freeze([
    ['GET', '/api/oauth/session', 'account:read'],
    ['GET', '/api/me/profile', 'account:read'],
    ['GET', '/api/me/panel', 'account:read'],
    ['POST', '/api/me/panel/seguir', 'account:write'],
    ['POST', '/api/me/panel/dejar', 'account:write'],
    ['GET', '/api/me/alerts', 'account:read'],
    ['POST', '/api/me/alerts', 'account:write'],
    ['PATCH', '/api/me/alerts/:id', 'account:write'],
    ['DELETE', '/api/me/alerts/:id', 'account:write'],
    ['GET', '/api/me/rental-alerts', 'account:read'],
    ['POST', '/api/me/rental-alerts', 'account:write'],
    ['PATCH', '/api/me/rental-alerts/:id', 'account:write'],
    ['DELETE', '/api/me/rental-alerts/:id', 'account:write'],
    ['GET', '/api/me/favorites', 'account:read'],
    ['POST', '/api/me/favorites', 'account:write'],
    ['DELETE', '/api/me/favorites/:id', 'account:write'],
    ['GET', '/api/me/saved', 'account:read'],
    ['GET', '/api/me/lists', 'account:read'],
    ['GET', '/api/me/watchlist', 'account:read'],
    ['GET', '/api/me/bankos-cards', 'account:read'],
    ['PUT', '/api/me/bankos-cards', 'account:write'],
    ['GET', '/api/me/bankos-favorites', 'account:read'],
    ['GET', '/api/me/bankos-alerts', 'account:read'],
    ['GET', '/api/me/cart', 'account:read'],
    ['GET', '/api/me/monitor', 'account:read'],
  ] as const)

/** The scope this request needs, or null when no application may make it. */
export function oauthRouteScope(method: string, rawPath: string): OAuthScope | null {
  const path = rawPath.split(/[?#]/)[0] ?? ''
  if (/%2f|%5c|\\|\/\/|\/\.{1,2}(?:\/|$)/i.test(path)) return null
  const parts = path.split('/')
  const route = OAUTH_ROUTES.find(([verb, pattern]) => {
    const wanted = pattern.split('/')
    return (
      verb === method.toUpperCase() &&
      wanted.length === parts.length &&
      wanted.every((part, i) => (part === ':id' ? Boolean(parts[i]) : part === parts[i]))
    )
  })
  return route?.[2] ?? null
}

/** What the consent page asks the server about a request. */
export interface OAuthRequestView {
  client: string
  destination: OAuthDestination
  scopes: OAuthScope[]
}

/** A request with a fault of the application: where the error goes, and whether the page leaves alone. */
export interface OAuthRequestFault {
  destination: OAuthDestination
  leaves: boolean
  redirectTo: string
}

/** An application with access, as `/cuenta` lists it. */
export interface OAuthConnectedApp {
  id: string
  name: string
  destination: OAuthDestination
  scopes: OAuthScope[]
  createdAt: string
  lastUsedAt: string
}
