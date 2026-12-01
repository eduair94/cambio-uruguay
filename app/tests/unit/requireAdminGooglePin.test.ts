// The Firebase Admin key of this project leaked on 2026-11-30 and cannot be rotated (it lives in a
// Google account nobody can reach). With it an attacker can make an ID token that claims the
// allowlisted address, verified — via a custom token, a password he set, or his own Google account
// linked to the record. The admin gate must refuse all three and accept only the owner's Google.
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { requireAdmin, adminOrNull } from '../../server/utils/requireAdmin'

const verifyIdToken = vi.hoisted(() => vi.fn())
vi.mock('../../server/utils/firebaseAdmin', () => ({ adminAuth: () => ({ verifyIdToken }) }))

const OWNER_SUB = '104857600000000000001'
let runtime: Record<string, string> = {}
vi.stubGlobal('useRuntimeConfig', () => runtime)

const event = () => ({ node: { req: { headers: { authorization: 'Bearer t' } } } }) as any
function token(provider: string, googleSubs: string[] = [], email = 'owner@example.com') {
  verifyIdToken.mockResolvedValue({
    uid: 'u1',
    email,
    email_verified: true,
    firebase: {
      sign_in_provider: provider,
      identities: googleSubs.length ? { 'google.com': googleSubs } : {},
    },
  })
}

describe('requireAdmin pins the owner Google identity', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    runtime = { adminEmails: 'owner@example.com', adminGoogleSubs: OWNER_SUB }
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('accepts the owner signing in with their own Google account', async () => {
    token('google.com', [OWNER_SUB])
    await expect(requireAdmin(event())).resolves.toMatchObject({
      uid: 'u1',
      signInProvider: 'google.com',
    })
  })

  it('refuses a custom token minted with the leaked key, even when the record carries the owner sub', async () => {
    token('custom', [OWNER_SUB])
    await expect(requireAdmin(event())).rejects.toMatchObject({ statusCode: 403 })
  })

  it('refuses a password the attacker set on the allowlisted address', async () => {
    token('password')
    await expect(requireAdmin(event())).rejects.toMatchObject({ statusCode: 403 })
  })

  it("refuses the attacker's own Google account linked to the allowlisted record", async () => {
    token('google.com', ['999999999999999999999'])
    await expect(requireAdmin(event())).rejects.toMatchObject({ statusCode: 403 })
  })

  it('fails closed (503) when no Google identity is pinned', async () => {
    runtime.adminGoogleSubs = ''
    token('google.com', [OWNER_SUB])
    await expect(requireAdmin(event())).rejects.toMatchObject({ statusCode: 503 })
  })

  it('still refuses an address that is not on the allowlist', async () => {
    token('google.com', [OWNER_SUB], 'someone@example.com')
    await expect(requireAdmin(event())).rejects.toMatchObject({ statusCode: 403 })
  })

  it('adminOrNull gives the public view to a forged session', async () => {
    token('custom', [OWNER_SUB])
    await expect(adminOrNull(event())).resolves.toBeNull()
  })
})
