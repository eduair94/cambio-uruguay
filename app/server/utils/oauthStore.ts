// The site's OAuth server over Mongo: registers applications, issues and rotates their tokens, and ends
// their access. The rules without a database are in utils/oauth.ts. A token is returned once and stored
// only as its hash; nothing here logs one.
import { createHash, randomBytes } from 'node:crypto'
import {
  OAUTH_ACCESS_PREFIX,
  OAUTH_REFRESH_PREFIX,
  oauthChallengeValid,
  oauthClientName,
  oauthRedirectAllowed,
  oauthRedirectMatches,
  oauthRedirectShape,
  oauthResourceOf,
  oauthScopesOf,
  oauthVerifierValid,
  type OAuthScope,
} from '../../utils/oauth'
import {
  OAuthClientModel,
  OAuthCodeModel,
  OAuthGrantModel,
  OAuthTokenModel,
  type OAuthClientDoc,
  type OAuthCodeDoc,
  type OAuthGrantDoc,
  type OAuthTokenDoc,
} from '../models/OAuth'
import { connectDb } from './db'
import { retryUpsertRace } from './upsertRace'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** An application nobody uses is forgotten; it registers again by itself. */
const CLIENT_MS = 180 * DAY
/** Anyone can register: until a person says yes, the application is kept only this long. */
const UNUSED_CLIENT_MS = 7 * DAY
/** At this many, a new application takes the place of the one that expires first: never one in use. */
export const MAX_CLIENTS = 20_000
const CODE_MS = 2 * MINUTE
/** A used code is remembered a while, to notice a second use. */
const CODE_MEMORY_MS = DAY
export const ACCESS_SECONDS = 3_600
const REFRESH_MS = 90 * DAY
/** The answer with the new refresh token can get lost: the old one still works for this long. */
const ROTATION_GRACE_MS = MINUTE
/** How long a rotated refresh token is remembered, to notice that somebody else kept it. */
const ROTATION_MEMORY_MS = 7 * DAY
/** Applications one account can have connected: the one unused for longest leaves first. */
export const MAX_GRANTS = 30

/** An error of the protocol, with the code the standard gives it. */
export class OAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400
  ) {
    super(message)
    this.name = 'OAuthError'
  }
}

/**
 * What the database keeps in place of a code or a token. A fast hash is enough here: the secrets are 256
 * random bits (`secret` below), so nobody can guess one. A slow hash is for passwords, which people choose.
 */
export const oauthHash = (value: string): string => createHash('sha256').update(value).digest('hex')
const secret = (prefix = ''): string => prefix + randomBytes(32).toString('base64url')
const after = (ms: number): Date => new Date(Date.now() + ms)

const REDIRECT_HELP =
  'redirect_uris must be https, http on this computer (localhost), or the link of an application'

/**
 * Registers an application (RFC 7591). The same name and addresses always give the same id: Claude and
 * ChatGPT register again for every person, and one public client can serve them all.
 */
export async function registerClient(body: unknown): Promise<OAuthClientDoc> {
  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const uris = input.redirect_uris
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(oauthRedirectAllowed))
    throw new OAuthError('invalid_redirect_uri', REDIRECT_HELP)
  const name = oauthClientName(input.client_name)
  const redirectUris = [...new Set((uris as string[]).map(oauthRedirectShape))].sort()
  const _id = `cuc_${oauthHash(JSON.stringify([name, redirectUris])).slice(0, 32)}`
  const expiresAt = after(UNUSED_CLIENT_MS)
  await connectDb()
  // Never shortens the life of one that is in use.
  const known = await OAuthClientModel.updateOne({ _id }, { $max: { expiresAt } }).exec()
  if (!known.matchedCount) {
    if ((await OAuthClientModel.estimatedDocumentCount().exec()) >= MAX_CLIENTS)
      await OAuthClientModel.findOneAndDelete({}, { sort: { expiresAt: 1 } }).exec()
    await retryUpsertRace(() =>
      OAuthClientModel.updateOne(
        { _id },
        { $max: { expiresAt }, $setOnInsert: { name, redirectUris, createdAt: new Date() } },
        { upsert: true }
      ).exec()
    )
  }
  return { _id, name, redirectUris, createdAt: new Date(), expiresAt }
}

export interface AuthorizationRequest {
  client: OAuthClientDoc
  redirectUri: string
  state: string | undefined
  challenge: string
  scopes: OAuthScope[]
  resource: string
}

/**
 * Reads the request an application sent to the consent page. An unknown application or address throws
 * `invalid_client`/`invalid_redirect_uri`: the reader stays here. Any other fault carries where to go.
 */
export async function readAuthorization(
  query: Record<string, unknown>
): Promise<AuthorizationRequest | { redirectUri: string; state?: string; error: OAuthError }> {
  const clientId = typeof query.client_id === 'string' ? query.client_id : ''
  await connectDb()
  const client = /^cuc_[a-f\d]{32}$/.test(clientId)
    ? await OAuthClientModel.findById(clientId).lean<OAuthClientDoc>().exec()
    : null
  if (!client) throw new OAuthError('invalid_client', 'Unknown application')
  const asked =
    query.redirect_uri ?? (client.redirectUris.length === 1 ? client.redirectUris[0] : '')
  if (!oauthRedirectMatches(client.redirectUris, asked))
    throw new OAuthError(
      'invalid_redirect_uri',
      'The address is not registered for this application'
    )
  const redirectUri = asked as string
  const state =
    typeof query.state === 'string' && query.state.length <= 4_000 ? query.state : undefined
  const fault = (code: string, message: string) => ({
    redirectUri,
    state,
    error: new OAuthError(code, message),
  })
  if (query.response_type !== 'code')
    return fault('unsupported_response_type', 'response_type must be code')
  if (query.code_challenge_method !== 'S256' || !oauthChallengeValid(query.code_challenge))
    return fault('invalid_request', 'PKCE with S256 is required')
  const scopes = oauthScopesOf(query.scope)
  if (!scopes.length) return fault('invalid_scope', 'Use account:read and account:write')
  const resource = oauthResourceOf(query.resource)
  if (!resource) return fault('invalid_target', 'Unknown resource')
  return { client, redirectUri, state, challenge: query.code_challenge, scopes, resource }
}

/** The code the application exchanges for its tokens. */
export async function issueCode(
  uid: string,
  request: AuthorizationRequest,
  scopes: OAuthScope[]
): Promise<string> {
  const code = secret()
  await OAuthCodeModel.create({
    _id: oauthHash(code),
    uid,
    clientId: request.client._id,
    redirectUri: request.redirectUri,
    challenge: request.challenge,
    scopes,
    resource: request.resource,
    grantId: null,
    reusedAt: null,
    validUntil: after(CODE_MS),
    expiresAt: after(CODE_MEMORY_MS),
  })
  return code
}

export interface IssuedTokens {
  access_token: string
  token_type: 'Bearer'
  expires_in: number
  refresh_token: string
  scope: string
}

async function issueTokens(
  grantId: string,
  clientId: string,
  scopes: OAuthScope[]
): Promise<IssuedTokens> {
  const access = secret(OAUTH_ACCESS_PREFIX)
  const refresh = secret(OAUTH_REFRESH_PREFIX)
  const common = { grantId, clientId, scopes, rotatedAt: null }
  await OAuthTokenModel.insertMany([
    {
      ...common,
      _id: oauthHash(access),
      kind: 'access',
      expiresAt: after(ACCESS_SECONDS * 1000),
    },
    { ...common, _id: oauthHash(refresh), kind: 'refresh', expiresAt: after(REFRESH_MS) },
  ])
  // Only a real exchange keeps the application: asking with an invented code does not.
  await OAuthClientModel.updateOne(
    { _id: clientId },
    { $max: { expiresAt: after(CLIENT_MS) } }
  ).exec()
  return {
    access_token: access,
    token_type: 'Bearer',
    expires_in: ACCESS_SECONDS,
    refresh_token: refresh,
    scope: scopes.join(' '),
  }
}

/** Ends an application's access: its grant first, because every use looks for it. */
async function endGrant(grantId: string): Promise<void> {
  await OAuthGrantModel.deleteOne({ _id: grantId }).exec()
  await OAuthTokenModel.deleteMany({ grantId }).exec()
}

const invalidGrant = (message: string) => new OAuthError('invalid_grant', message)
const isSame = (sent: unknown, kept: string) => sent === undefined || oauthResourceOf(sent) === kept

async function requireClient(clientId: unknown): Promise<OAuthClientDoc> {
  const client =
    typeof clientId === 'string'
      ? await OAuthClientModel.findById(clientId).lean<OAuthClientDoc>().exec()
      : null
  if (!client) throw new OAuthError('invalid_client', 'Unknown application', 401)
  return client
}

async function exchangeCode(body: Record<string, unknown>): Promise<IssuedTokens> {
  const client = await requireClient(body.client_id)
  if (typeof body.code !== 'string') throw new OAuthError('invalid_request', 'code is required')
  const _id = oauthHash(body.code)
  const grantId = randomBytes(12).toString('hex')
  // Claimed in one write: of two exchanges at the same time, one gets it.
  const code = await OAuthCodeModel.findOneAndUpdate(
    { _id, clientId: client._id, grantId: null },
    { $set: { grantId } }
  )
    .lean<OAuthCodeDoc>()
    .exec()
  if (!code) {
    // Marked before ending: the first exchange may not have written its grant yet, and looks at this.
    const used = await OAuthCodeModel.findOneAndUpdate(
      { _id, clientId: client._id },
      { $set: { reusedAt: new Date() } }
    )
      .lean<OAuthCodeDoc>()
      .exec()
    if (used?.grantId) await endGrant(used.grantId)
    throw invalidGrant('The code is not valid or was already used')
  }
  if (code.validUntil.getTime() < Date.now()) throw invalidGrant('The code expired')
  if (body.redirect_uri !== undefined && body.redirect_uri !== code.redirectUri)
    throw invalidGrant('redirect_uri does not match')
  if (!isSame(body.resource, code.resource))
    throw new OAuthError('invalid_target', 'resource does not match')
  if (
    !oauthVerifierValid(body.code_verifier) ||
    createHash('sha256').update(body.code_verifier).digest('base64url') !== code.challenge
  )
    throw invalidGrant('code_verifier does not match')

  const now = new Date()
  await OAuthGrantModel.create({
    _id: grantId,
    uid: code.uid,
    clientId: client._id,
    clientName: client.name,
    redirectUri: code.redirectUri,
    scopes: code.scopes,
    resource: code.resource,
    createdAt: now,
    lastUsedAt: now,
    expiresAt: after(REFRESH_MS),
  })
  const extra = await OAuthGrantModel.find({ uid: code.uid })
    .sort({ lastUsedAt: -1 })
    .skip(MAX_GRANTS)
    .select({ _id: 1 })
    .lean<{ _id: string }[]>()
    .exec()
  await Promise.all(extra.map(grant => endGrant(grant._id)))
  const tokens = await issueTokens(grantId, client._id, code.scopes)
  const claimed = await OAuthCodeModel.findById(_id).lean<OAuthCodeDoc>().exec()
  if (claimed?.reusedAt) {
    await endGrant(grantId)
    throw invalidGrant('The code was used twice')
  }
  return tokens
}

async function refreshTokens(body: Record<string, unknown>): Promise<IssuedTokens> {
  const client = await requireClient(body.client_id)
  if (typeof body.refresh_token !== 'string')
    throw new OAuthError('invalid_request', 'refresh_token is required')
  const _id = oauthHash(body.refresh_token)
  const token = await OAuthTokenModel.findOne({ _id, kind: 'refresh', clientId: client._id })
    .lean<OAuthTokenDoc>()
    .exec()
  if (!token || token.expiresAt.getTime() < Date.now())
    throw invalidGrant('The refresh token is not valid')
  const grant = await OAuthGrantModel.findById(token.grantId).lean<OAuthGrantDoc>().exec()
  if (!grant) throw invalidGrant('The access was ended')
  if (!isSame(body.resource, grant.resource))
    throw new OAuthError('invalid_target', 'resource does not match')
  // A refresh may ask for less, never for more.
  const asked = body.scope === undefined ? token.scopes : oauthScopesOf(body.scope)
  const scopes = token.scopes.filter(scope => asked.includes(scope))
  if (!scopes.length) throw new OAuthError('invalid_scope', 'Use account:read and account:write')

  if (token.rotatedAt && Date.now() - token.rotatedAt.getTime() > ROTATION_GRACE_MS) {
    // Two holders of the same token: one of them is not the application.
    await endGrant(token.grantId)
    throw invalidGrant('The refresh token was already used')
  }
  if (!token.rotatedAt)
    await OAuthTokenModel.updateOne(
      { _id, rotatedAt: null },
      { $set: { rotatedAt: new Date(), expiresAt: after(ROTATION_MEMORY_MS) } }
    ).exec()
  // The write says whether the access still stands: the reader may have ended it a moment ago.
  const { matchedCount } = await OAuthGrantModel.updateOne(
    { _id: token.grantId },
    { $set: { lastUsedAt: new Date(), expiresAt: after(REFRESH_MS) } }
  ).exec()
  if (!matchedCount) throw invalidGrant('The access was ended')
  return issueTokens(token.grantId, client._id, scopes)
}

/** The token endpoint. */
export async function tokenRequest(body: Record<string, unknown>): Promise<IssuedTokens> {
  await connectDb()
  if (body.grant_type === 'authorization_code') return exchangeCode(body)
  if (body.grant_type === 'refresh_token') return refreshTokens(body)
  throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token')
}

/** Revocation by the application (RFC 7009): either of its tokens ends the whole access. */
export async function revokeToken(body: Record<string, unknown>): Promise<void> {
  if (typeof body.token !== 'string') throw new OAuthError('invalid_request', 'token is required')
  await connectDb()
  const token = await OAuthTokenModel.findById(oauthHash(body.token)).lean<OAuthTokenDoc>().exec()
  if (token) await endGrant(token.grantId)
}

const USE_NOTE_MS = 60 * MINUTE

/** The access behind a token, or null when it is not valid any more. */
export async function grantOfToken(
  accessToken: string
): Promise<{ grant: OAuthGrantDoc; scopes: OAuthScope[]; expiresAt: Date } | null> {
  await connectDb()
  const token = await OAuthTokenModel.findOne({ _id: oauthHash(accessToken), kind: 'access' })
    .lean<OAuthTokenDoc>()
    .exec()
  if (!token || token.expiresAt.getTime() < Date.now()) return null
  const grant = await OAuthGrantModel.findById(token.grantId).lean<OAuthGrantDoc>().exec()
  if (!grant) return null
  if (Date.now() - grant.lastUsedAt.getTime() > USE_NOTE_MS)
    void OAuthGrantModel.updateOne({ _id: grant._id }, { $set: { lastUsedAt: new Date() } })
      .exec()
      .catch(() => undefined)
  return { grant, scopes: token.scopes, expiresAt: token.expiresAt }
}

export async function listGrants(uid: string): Promise<OAuthGrantDoc[]> {
  await connectDb()
  return OAuthGrantModel.find({ uid, expiresAt: { $gt: new Date() } })
    .sort({ lastUsedAt: -1 })
    .lean<OAuthGrantDoc[]>()
    .exec()
}

/** Ends one application's access, only if it is this account's. */
export async function endGrantOf(uid: string, grantId: string): Promise<boolean> {
  await connectDb()
  if (!(await OAuthGrantModel.exists({ _id: grantId, uid }))) return false
  await endGrant(grantId)
  return true
}
