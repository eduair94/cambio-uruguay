import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { memoryModel } from './helpers/memoryModel'
import { installNitroGlobals } from './helpers/nitro'

const { readBody, getQuery } = installNitroGlobals()
vi.stubGlobal('setResponseHeader', vi.fn())
vi.stubGlobal('setResponseStatus', vi.fn())
const db = vi.hoisted(() => ({
  models: {} as Record<string, any>,
  getUser: vi.fn(),
  verify: vi.fn(),
}))
vi.mock('../../server/models/OAuth', async () => {
  const { memoryModel: make } = await import('./helpers/memoryModel')
  for (const name of ['OAuthClientModel', 'OAuthCodeModel', 'OAuthGrantModel', 'OAuthTokenModel'])
    db.models[name] = make()
  return db.models
})
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn().mockResolvedValue(undefined) }))
vi.mock('../../server/utils/firebaseAdmin', () => ({
  adminAuth: () => ({ getUser: db.getUser, verifyIdToken: db.verify }),
}))

const store = await import('../../server/utils/oauthStore')
const { requireUser } = await import('../../server/utils/auth')
const { requireAdmin } = await import('../../server/utils/requireAdmin')
const { default: request } = await import('../../server/api/oauth/request.get')
const { default: decision } = await import('../../server/api/oauth/decision.post')

const VERIFIER = 'v'.repeat(50)
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url')
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback'
const models = () => db.models as Record<string, ReturnType<typeof memoryModel>>
let uid = ''
let people = 0

async function register() {
  return (await store.registerClient({ client_name: 'Claude', redirect_uris: [REDIRECT] }))._id
}
const query = (clientId: string, over: Record<string, unknown> = {}) => ({
  client_id: clientId,
  redirect_uri: REDIRECT,
  response_type: 'code',
  code_challenge: CHALLENGE,
  code_challenge_method: 'S256',
  state: 's1',
  resource: 'https://mcp.cambio-uruguay.com/mcp/cuenta',
  ...over,
})
async function codeFor(clientId: string, scopes = ['account:read', 'account:write']) {
  const request = await store.readAuthorization(query(clientId))
  if ('error' in request) throw request.error
  return store.issueCode(uid, request, scopes as any)
}
const exchange = (clientId: string, code: string, over: Record<string, unknown> = {}) =>
  store.tokenRequest({
    grant_type: 'authorization_code',
    client_id: clientId,
    code,
    redirect_uri: REDIRECT,
    code_verifier: VERIFIER,
    ...over,
  })
const refresh = (clientId: string, token: string, over: Record<string, unknown> = {}) =>
  store.tokenRequest({
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: token,
    ...over,
  })
const ask = (token: string, method = 'GET', path = '/api/me/panel') =>
  requireUser({
    method,
    path,
    node: { req: { headers: { authorization: `Bearer ${token}` } } },
  } as any)

beforeEach(() => {
  for (const model of Object.values(models())) model.rows.clear()
  uid = `u${++people}`
  db.getUser.mockReset().mockImplementation(async (id: string) => ({
    uid: id,
    email: 'a@example.org',
    emailVerified: true,
    disabled: false,
    tokensValidAfterTime: 'Mon, 01 Jan 2024 00:00:00 GMT',
  }))
  db.verify.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('registering', () => {
  it('gives the same id for the same application, whatever the port on this computer', async () => {
    const one = await store.registerClient({ redirect_uris: ['http://localhost:1/cb'] })
    const two = await store.registerClient({ redirect_uris: ['http://localhost:2/cb'] })
    expect(two._id).toBe(one._id)
    expect(models().OAuthClientModel!.rows.size).toBe(1)
  })

  it('refuses an address that is not allowed', async () => {
    for (const redirect_uris of [undefined, [], [REDIRECT, 'javascript:alert(1)'], 'x'])
      await expect(store.registerClient({ redirect_uris })).rejects.toMatchObject({
        code: 'invalid_redirect_uri',
      })
  })

  it('is kept a week until somebody connects it, and registering again never shortens it', async () => {
    const days = (id: string) =>
      Math.round((models().OAuthClientModel!.rows.get(id)!.expiresAt - Date.now()) / 86_400_000)
    const id = await register()
    await expect(exchange(id, 'invented')).rejects.toMatchObject({ code: 'invalid_grant' })
    expect(days(id)).toBe(7)
    await exchange(id, await codeFor(id))
    expect(days(id)).toBe(180)
    await register()
    expect(days(id)).toBe(180)
  })

  it('makes room at the limit with the unused application that expires first', async () => {
    const id = await register()
    await exchange(id, await codeFor(id))
    const rows = models().OAuthClientModel!.rows
    for (let i = rows.size; i < store.MAX_CLIENTS; i++)
      rows.set(`x${i}`, { _id: `x${i}`, expiresAt: new Date(Date.now() + i) })
    const { _id } = await store.registerClient({ client_name: 'New', redirect_uris: [REDIRECT] })
    expect(rows.size).toBe(store.MAX_CLIENTS)
    expect([rows.has(_id), rows.has(id), rows.has('x1')]).toEqual([true, true, false])
  })
})

describe('reading the request', () => {
  it('leaves by itself with an error only for an address the site knows', async () => {
    const answer = async (redirect: string) => {
      const { _id } = await store.registerClient({ client_name: 'A', redirect_uris: [redirect] })
      getQuery.mockReturnValue(query(_id, { redirect_uri: redirect, response_type: 'token' }))
      return (await (request as any)({
        node: { req: { headers: {}, socket: {} } },
        context: {},
      })) as {
        leaves: boolean
        redirectTo: string
        destination: { label: string }
      }
    }
    expect((await answer(REDIRECT)).leaves).toBe(true)
    expect((await answer('http://localhost:5000/cb')).leaves).toBe(true)
    for (const unknown of ['https://evil.example/x', 'com.evil.app:/cb']) {
      const fault = await answer(unknown)
      expect(fault.leaves, unknown).toBe(false)
      expect(fault.redirectTo).toContain('error=unsupported_response_type')
    }
  })

  it('stays here when the application or the address is unknown', async () => {
    const id = await register()
    await expect(store.readAuthorization(query('cuc_x'))).rejects.toMatchObject({
      code: 'invalid_client',
    })
    await expect(
      store.readAuthorization(query(id, { redirect_uri: 'https://evil.com/' }))
    ).rejects.toMatchObject({ code: 'invalid_redirect_uri' })
    await expect(
      store.readAuthorization(query(id, { client_id: { $ne: null } }))
    ).rejects.toMatchObject({ code: 'invalid_client' })
  })

  it('answers the application when the fault is its own', async () => {
    const id = await register()
    for (const [over, code] of [
      [{ code_challenge_method: 'plain' }, 'invalid_request'],
      [{ code_challenge: undefined }, 'invalid_request'],
      [{ response_type: 'token' }, 'unsupported_response_type'],
      [{ scope: 'admin' }, 'invalid_scope'],
      [{ resource: 'https://evil.com' }, 'invalid_target'],
    ] as const)
      expect(await store.readAuthorization(query(id, over))).toMatchObject({
        redirectUri: REDIRECT,
        state: 's1',
        error: { code },
      })
  })
})

describe('the code', () => {
  it('becomes tokens once, kept only as hashes', async () => {
    const id = await register()
    const code = await codeFor(id)
    const tokens = await exchange(id, code)
    expect(tokens).toMatchObject({ token_type: 'Bearer', scope: 'account:read account:write' })
    const kept = JSON.stringify(Object.values(models()).map(m => [...m.rows.values()]))
    for (const secret of [code, tokens.access_token, tokens.refresh_token])
      expect(kept).not.toContain(secret)
    expect(await ask(tokens.access_token)).toMatchObject({ uid, signInProvider: 'oauth' })
  })

  it('ends the access when it is used twice', async () => {
    const id = await register()
    const code = await codeFor(id)
    const tokens = await exchange(id, code)
    await expect(exchange(id, code)).rejects.toMatchObject({ code: 'invalid_grant' })
    await expect(ask(tokens.access_token)).rejects.toMatchObject({ statusCode: 401 })
    await expect(refresh(id, tokens.refresh_token)).rejects.toMatchObject({ code: 'invalid_grant' })
  })

  it('ends the access when the second use arrives before the first one finished', async () => {
    const id = await register()
    const code = await codeFor(id)
    const both = await Promise.allSettled([exchange(id, code), exchange(id, code)])
    expect(both.map(result => result.status)).toEqual(['rejected', 'rejected'])
    expect(models().OAuthGrantModel!.rows.size).toBe(0)
    expect(models().OAuthTokenModel!.rows.size).toBe(0)
  })

  it('needs the verifier, the address, the resource and the application it was made for', async () => {
    const id = await register()
    const other = (await store.registerClient({ client_name: 'X', redirect_uris: [REDIRECT] }))._id
    for (const over of [
      { code_verifier: 'w'.repeat(50) },
      { code_verifier: undefined },
      { redirect_uri: 'https://evil.com/' },
      { resource: 'https://cambio-uruguay.com/api/me' },
      { client_id: other },
      { client_id: 'cuc_nope' },
      { code: { $ne: null } },
    ])
      await expect(exchange(id, await codeFor(id), over)).rejects.toBeInstanceOf(store.OAuthError)
    expect(models().OAuthTokenModel!.rows.size).toBe(0)
  })

  it('expires in two minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const id = await register()
    const code = await codeFor(id)
    vi.setSystemTime(Date.now() + 121_000)
    await expect(exchange(id, code)).rejects.toMatchObject({ code: 'invalid_grant' })
  })
})

describe('refreshing', () => {
  it('rotates, forgives a lost answer for a minute and then ends a copied token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const id = await register()
    const first = await exchange(id, await codeFor(id))
    const second = await refresh(id, first.refresh_token)
    expect(second.refresh_token).not.toBe(first.refresh_token)
    vi.setSystemTime(Date.now() + 30_000)
    const retried = await refresh(id, first.refresh_token)
    await ask(retried.access_token)
    vi.setSystemTime(Date.now() + 60_000)
    await expect(refresh(id, first.refresh_token)).rejects.toMatchObject({ code: 'invalid_grant' })
    for (const token of [second.access_token, retried.access_token])
      await expect(ask(token)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('never widens the scope', async () => {
    const id = await register()
    const tokens = await exchange(id, await codeFor(id, ['account:read']))
    const next = await refresh(id, tokens.refresh_token, { scope: 'account:read account:write' })
    expect(next.scope).toBe('account:read')
  })

  it('does not take an access token, nor the token of another application', async () => {
    const id = await register()
    const other = (await store.registerClient({ client_name: 'X', redirect_uris: [REDIRECT] }))._id
    const tokens = await exchange(id, await codeFor(id))
    await expect(refresh(id, tokens.access_token)).rejects.toMatchObject({ code: 'invalid_grant' })
    await expect(refresh(other, tokens.refresh_token)).rejects.toMatchObject({
      code: 'invalid_grant',
    })
    await ask(tokens.access_token)
  })
})

describe('using the token', () => {
  it('fails closed on every route that is not listed, before looking anything up', async () => {
    const id = await register()
    const { access_token: token } = await exchange(id, await codeFor(id))
    db.getUser.mockClear()
    for (const [method, path] of [
      ['GET', '/api/me/api-keys'],
      ['POST', '/api/me/ad-free/checkout'],
      ['GET', '/api/search-console'],
    ])
      await expect(ask(token, method, path)).rejects.toMatchObject({ statusCode: 403 })
    expect(db.getUser).not.toHaveBeenCalled()
  })

  it('needs the scope of the route', async () => {
    const id = await register()
    const { access_token: token } = await exchange(id, await codeFor(id, ['account:read']))
    await ask(token)
    await expect(ask(token, 'POST', '/api/me/panel/seguir')).rejects.toMatchObject({
      statusCode: 403,
      data: { code: 'insufficient_scope' },
    })
  })

  it('stops with a disabled account and with sessions closed after the permission', async () => {
    const id = await register()
    for (const account of [
      { disabled: true },
      { tokensValidAfterTime: new Date(Date.now() + 60_000).toUTCString() },
    ]) {
      uid = `u${++people}`
      db.getUser.mockResolvedValueOnce({ uid, email: 'a@example.org', ...account })
      const { access_token: token } = await exchange(id, await codeFor(id))
      await expect(ask(token)).rejects.toMatchObject({ statusCode: 401 })
    }
  })

  it('says to try again when the account cannot be checked', async () => {
    const id = await register()
    const { access_token: token } = await exchange(id, await codeFor(id))
    db.getUser.mockRejectedValueOnce(new Error('down'))
    await expect(ask(token)).rejects.toMatchObject({ statusCode: 503 })
  })

  it('expires in an hour and is never a refresh token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const id = await register()
    const tokens = await exchange(id, await codeFor(id))
    await expect(ask(tokens.refresh_token)).rejects.toMatchObject({ statusCode: 401 })
    vi.setSystemTime(Date.now() + 3_601_000)
    await expect(ask(tokens.access_token)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('is never the owner', async () => {
    const id = await register()
    const { access_token: token } = await exchange(id, await codeFor(id))
    const event = {
      method: 'GET',
      path: '/api/me/panel',
      node: { req: { headers: { authorization: `Bearer ${token}` } } },
    }
    await expect(requireAdmin(event as any)).rejects.toMatchObject({ statusCode: 403 })
  })
})

describe('ending the access', () => {
  it('works from the account, only for its own applications', async () => {
    const id = await register()
    const { access_token: token } = await exchange(id, await codeFor(id))
    const [grant] = await store.listGrants(uid)
    expect(await store.endGrantOf('somebody-else', grant!._id)).toBe(false)
    await ask(token)
    expect(await store.endGrantOf(uid, grant!._id)).toBe(true)
    await expect(ask(token)).rejects.toMatchObject({ statusCode: 401 })
    expect(await store.listGrants(uid)).toEqual([])
  })

  it('works from the application, with either token', async () => {
    const id = await register()
    for (const kind of ['access_token', 'refresh_token'] as const) {
      const tokens = await exchange(id, await codeFor(id))
      await store.revokeToken({ token: tokens[kind] })
      await expect(ask(tokens.access_token)).rejects.toMatchObject({ statusCode: 401 })
    }
    await store.revokeToken({ token: 'unknown' })
  })
})

describe('the answer of the reader', () => {
  const event = (token = 'firebase') =>
    ({
      method: 'POST',
      path: '/api/oauth/decision',
      node: { req: { headers: { authorization: `Bearer ${token}` }, socket: {} } },
      context: {},
    }) as any
  const decide = (body: unknown, token?: string) => {
    readBody.mockResolvedValue(body)
    return (decision as any)(event(token)) as Promise<{ redirectTo: string }>
  }
  const signedIn = (provider = 'google.com') =>
    db.verify.mockResolvedValue({ uid, firebase: { sign_in_provider: provider } })

  it('gives a code with the scopes left on the page', async () => {
    signedIn()
    const id = await register()
    const { redirectTo } = await decide({ request: query(id), approve: true, allowChanges: false })
    const answer = new URL(redirectTo)
    expect(answer.origin + answer.pathname).toBe(REDIRECT)
    expect(answer.searchParams.get('state')).toBe('s1')
    expect(answer.searchParams.get('iss')).toBe('https://cambio-uruguay.com')
    const tokens = await exchange(id, answer.searchParams.get('code')!)
    expect(tokens.scope).toBe('account:read')
  })

  it('gives nothing on a refusal, to a guest or to another application', async () => {
    const id = await register()
    signedIn()
    const refused = await decide({ request: query(id), approve: 'true' })
    expect(new URL(refused.redirectTo).searchParams.get('error')).toBe('access_denied')
    signedIn('anonymous')
    await expect(decide({ request: query(id), approve: true })).rejects.toMatchObject({
      statusCode: 403,
    })
    const { access_token: token } = await exchange(id, await codeFor(id))
    await expect(decide({ request: query(id), approve: true }, token)).rejects.toMatchObject({
      statusCode: 403,
    })
  })
})
