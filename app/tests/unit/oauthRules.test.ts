import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { frameGuarded } from '../../utils/frameGuard'
import {
  OAUTH_API_RESOURCE,
  OAUTH_CONSENT_PATH,
  OAUTH_MCP_RESOURCE,
  OAUTH_ROUTES,
  oauthClientName,
  oauthDestination,
  oauthRedirectAllowed,
  oauthRedirectMatches,
  oauthRedirectTo,
  oauthResourceOf,
  oauthRouteScope,
  oauthScopesOf,
} from '../../utils/oauth'

describe('where an application may be sent back', () => {
  it('takes sites, this computer and known or reverse-domain links', () => {
    for (const uri of [
      'https://claude.ai/api/mcp/auth_callback',
      'https://chatgpt.com/connector/oauth/abc',
      'http://localhost:3118/callback',
      'http://127.0.0.1/callback',
      'http://[::1]:9/cb',
      'cursor://anysphere.cursor-mcp/oauth/callback',
      'com.example.app:/callback',
    ])
      expect(oauthRedirectAllowed(uri), uri).toBe(true)
  })

  it('refuses everything that could run or leak', () => {
    for (const uri of [
      'javascript:alert(1)',
      'data:text/html,x',
      'file:///etc/passwd',
      'vbscript:x',
      'http://example.com/cb',
      'http://localhost.example.com/cb',
      'https://user:pw@example.com/cb',
      'https://example.com/cb#x',
      'https://example.com\\@evil.com/',
      ' https://example.com',
      'myapp://cb',
      '',
      null,
      ['https://example.com'],
    ])
      expect(oauthRedirectAllowed(uri), String(uri)).toBe(false)
  })

  it('matches the registered address, with any port only on this computer', () => {
    expect(oauthRedirectMatches(['http://localhost:1/cb'], 'http://localhost:52/cb')).toBe(true)
    expect(oauthRedirectMatches(['http://localhost/cb'], 'http://127.0.0.1/cb')).toBe(false)
    expect(oauthRedirectMatches(['http://localhost/cb'], 'http://localhost/other')).toBe(false)
    expect(oauthRedirectMatches(['https://a.com/cb'], 'https://a.com:8443/cb')).toBe(false)
    expect(oauthRedirectMatches(['https://a.com/cb'], 'https://a.com/cb?x=1')).toBe(false)
  })

  it('keeps the query of the address and signs the answer with the issuer', () => {
    const url = new URL(oauthRedirectTo('https://a.com/cb?x=1', { code: 'c&d', state: undefined }))
    expect(Object.fromEntries(url.searchParams)).toEqual({
      x: '1',
      code: 'c&d',
      iss: 'https://cambio-uruguay.com',
    })
  })

  it('names the company only for its own host', () => {
    expect(oauthDestination('https://claude.ai/api/mcp/auth_callback').known).toBe('Claude')
    expect(oauthDestination('https://claude.ai.evil.com/x')).toEqual({
      kind: 'web',
      label: 'claude.ai.evil.com',
      known: null,
    })
    expect(oauthDestination('cursor://x/y')).toEqual({ kind: 'app', label: 'cursor', known: null })
  })

  it('shows the name as plain text', () => {
    expect(oauthClientName('Cla\u202Eude\n\u0000 x')).toBe('Cla ude x')
    expect(oauthClientName(undefined)).toBe('Aplicación sin nombre')
    expect(oauthClientName('x'.repeat(500))).toHaveLength(60)
  })
})

describe('scopes and resources', () => {
  it('reads what was asked and ignores what does not exist here', () => {
    expect(oauthScopesOf(undefined)).toEqual(['account:read', 'account:write'])
    expect(oauthScopesOf('account:read offline_access')).toEqual(['account:read'])
    expect(oauthScopesOf('account:write')).toEqual(['account:read', 'account:write'])
    expect(oauthScopesOf('admin')).toEqual([])
  })

  it('knows its two resources and no other', () => {
    expect(oauthResourceOf(undefined)).toBe(OAUTH_MCP_RESOURCE)
    expect(oauthResourceOf('https://mcp.cambio-uruguay.com/mcp/cuenta/')).toBe(OAUTH_MCP_RESOURCE)
    expect(oauthResourceOf('https://mcp.cambio-uruguay.com')).toBe(OAUTH_MCP_RESOURCE)
    expect(oauthResourceOf('https://cambio-uruguay.com/api/me')).toBe(OAUTH_API_RESOURCE)
    for (const other of ['https://cambio-uruguay.com/', 'https://evil.com/mcp/cuenta', 'x', 3])
      expect(oauthResourceOf(other), String(other)).toBeNull()
  })
})

describe('what a token opens', () => {
  it('opens the listed routes with their scope, and nothing else', () => {
    expect(oauthRouteScope('GET', '/api/me/panel?operation=rent')).toBe('account:read')
    expect(oauthRouteScope('DELETE', '/api/me/alerts/65a')).toBe('account:write')
    for (const [method, path] of [
      ['PUT', '/api/me/panel'],
      ['GET', '/api/me/ad-free'],
      ['POST', '/api/me/ad-free/checkout'],
      ['GET', '/api/me/api-keys'],
      ['GET', '/api/me/chats'],
      ['GET', '/api/me/connected-apps'],
      ['DELETE', '/api/me/connected-apps/1'],
      ['POST', '/api/oauth/decision'],
      ['GET', '/api/property-leads'],
      ['GET', '/api/me/alerts/'],
      ['GET', '/api/me//panel'],
      ['DELETE', '/api/me/alerts/..%2fapi-keys'],
      ['DELETE', '/api/me/alerts/../x'],
      ['GET', '/api/ME/panel'],
      ['GET', ''],
    ])
      expect(oauthRouteScope(method!, path!), `${method} ${path}`).toBeNull()
  })

  it('lists routes that exist', () => {
    const root = resolve(__dirname, '../../server/api')
    const files = readdirSync(root, { recursive: true }).map(file =>
      `/api/${String(file).replace(/\\/g, '/')}`
        .replace(/\.ts$/, '')
        .replace(/\/index(?=\.)/, '')
        .replace(/\[\w+\]/, ':id')
    )
    for (const [method, path] of OAUTH_ROUTES)
      expect(files, `${method} ${path}`).toContain(`${path}.${method.toLowerCase()}`)
  })

  it('never opens the page of permission inside a frame', () => {
    expect(frameGuarded(OAUTH_CONSENT_PATH)).toBe(true)
    expect(frameGuarded(`/fr${OAUTH_CONSENT_PATH}?client_id=x`)).toBe(true)
  })
})
