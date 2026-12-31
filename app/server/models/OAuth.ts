import mongoose, { Schema, type Model } from 'mongoose'
import type { OAuthScope } from '../../utils/oauth'

// The site's OAuth server (docs/api/OAUTH.md). Codes and tokens are kept as SHA-256, never as sent.
// Everything leaves on its own at `expiresAt`; the code checks the date too, because Mongo sweeps late.

export interface OAuthClientDoc {
  _id: string
  name: string
  redirectUris: string[]
  createdAt: Date
  expiresAt: Date
}

export interface OAuthCodeDoc {
  /** SHA-256 of the code. */
  _id: string
  uid: string
  clientId: string
  redirectUri: string
  challenge: string
  scopes: OAuthScope[]
  resource: string
  /** The grant it became. A second use of the code ends that grant. */
  grantId: string | null
  /** When a second use was seen. */
  reusedAt: Date | null
  validUntil: Date
  expiresAt: Date
}

/** One application one person gave access to. */
export interface OAuthGrantDoc {
  _id: string
  uid: string
  clientId: string
  clientName: string
  redirectUri: string
  scopes: OAuthScope[]
  resource: string
  createdAt: Date
  lastUsedAt: Date
  expiresAt: Date
}

export interface OAuthTokenDoc {
  /** SHA-256 of the token. */
  _id: string
  kind: 'access' | 'refresh'
  grantId: string
  clientId: string
  scopes: OAuthScope[]
  /** A refresh token already exchanged for the next one. */
  rotatedAt: Date | null
  expiresAt: Date
}

const options = { versionKey: false, _id: false } as const
const expires = { type: Date, required: true, index: { expireAfterSeconds: 0 } }
const text = { type: String, required: true } as const

const OAuthClientSchema = new Schema<OAuthClientDoc>(
  { _id: String, name: text, redirectUris: [String], createdAt: Date, expiresAt: expires },
  options
)
const OAuthCodeSchema = new Schema<OAuthCodeDoc>(
  {
    _id: String,
    uid: text,
    clientId: text,
    redirectUri: text,
    challenge: text,
    scopes: [String],
    resource: text,
    grantId: { type: String, default: null },
    reusedAt: { type: Date, default: null },
    validUntil: { type: Date, required: true },
    expiresAt: expires,
  },
  options
)
const OAuthGrantSchema = new Schema<OAuthGrantDoc>(
  {
    _id: String,
    uid: { ...text, index: true },
    clientId: text,
    clientName: text,
    redirectUri: text,
    scopes: [String],
    resource: text,
    createdAt: { type: Date, required: true },
    lastUsedAt: { type: Date, required: true },
    expiresAt: expires,
  },
  options
)
const OAuthTokenSchema = new Schema<OAuthTokenDoc>(
  {
    _id: String,
    kind: text,
    grantId: { ...text, index: true },
    clientId: text,
    scopes: [String],
    rotatedAt: { type: Date, default: null },
    expiresAt: expires,
  },
  options
)

export const OAuthClientModel: Model<OAuthClientDoc> =
  (mongoose.models.OAuthClient as Model<OAuthClientDoc>) ||
  mongoose.model<OAuthClientDoc>('OAuthClient', OAuthClientSchema, 'oauthclients')
export const OAuthCodeModel: Model<OAuthCodeDoc> =
  (mongoose.models.OAuthCode as Model<OAuthCodeDoc>) ||
  mongoose.model<OAuthCodeDoc>('OAuthCode', OAuthCodeSchema, 'oauthcodes')
export const OAuthGrantModel: Model<OAuthGrantDoc> =
  (mongoose.models.OAuthGrant as Model<OAuthGrantDoc>) ||
  mongoose.model<OAuthGrantDoc>('OAuthGrant', OAuthGrantSchema, 'oauthgrants')
export const OAuthTokenModel: Model<OAuthTokenDoc> =
  (mongoose.models.OAuthToken as Model<OAuthTokenDoc>) ||
  mongoose.model<OAuthTokenDoc>('OAuthToken', OAuthTokenSchema, 'oauthtokens')
