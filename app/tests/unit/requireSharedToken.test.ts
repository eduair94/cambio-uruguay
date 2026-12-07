import { beforeEach, describe, expect, it, vi } from 'vitest'
import { requireSharedToken } from '../../server/utils/requireSharedToken'
import { installNitroGlobals } from './helpers/nitro'

// The manual trigger routes (drivers ingest, analysis backfill, reddit/BCU refresh, blog generate)
// used to FAIL OPEN: an unset token let everyone through, and the blog route read process.env,
// which is empty under pm2 in this app — so it was open in production. They also accepted the
// token as `?token=`, which lands in access logs. The helper fails closed and reads headers only.

const SECRET = 'shared-secret-for-tests'

/** The status the gate answers with, or 200 when it lets the request through. */
function statusOf(fn: () => void): number {
  try {
    fn()
    return 200
  } catch (e) {
    return (e as { statusCode?: number }).statusCode ?? -1
  }
}

function eventWith(headers: Record<string, string> = {}, url = '/api/x') {
  return { node: { req: { headers, url, method: 'POST' } }, path: url } as any
}

describe('requireSharedToken', () => {
  it('answers 503 when the expected token is not configured (fails closed)', () => {
    for (const expected of ['', undefined, null, 0]) {
      expect(
        statusOf(() =>
          requireSharedToken(eventWith({ 'x-ingest-token': SECRET }), expected, 'x-ingest-token')
        )
      ).toBe(503)
    }
  })

  it('answers 401 without a token or with a wrong one', () => {
    expect(statusOf(() => requireSharedToken(eventWith(), SECRET, 'x-ingest-token'))).toBe(401)
    for (const wrong of ['nope', `${SECRET}x`, SECRET.slice(0, -1)]) {
      expect(
        statusOf(() =>
          requireSharedToken(eventWith({ 'x-ingest-token': wrong }), SECRET, 'x-ingest-token')
        )
      ).toBe(401)
    }
  })

  it("passes with the route's own header or with authorization: Bearer", () => {
    expect(
      statusOf(() =>
        requireSharedToken(eventWith({ 'x-reddit-token': SECRET }), SECRET, 'x-reddit-token')
      )
    ).toBe(200)
    expect(
      statusOf(() =>
        requireSharedToken(eventWith({ authorization: `Bearer ${SECRET}` }), SECRET, 'x-blog-token')
      )
    ).toBe(200)
  })

  it('does not take the token from another route header', () => {
    expect(
      statusOf(() =>
        requireSharedToken(eventWith({ 'x-reddit-token': SECRET }), SECRET, 'x-ingest-token')
      )
    ).toBe(401)
  })

  it('no longer accepts the token in the query string', () => {
    expect(
      statusOf(() =>
        requireSharedToken(eventWith({}, `/api/x?token=${SECRET}`), SECRET, 'x-ingest-token')
      )
    ).toBe(401)
  })
})

// The blog route is the one that read process.env: it has to read runtimeConfig now.
const ensureTodayPosts = vi.fn()
vi.mock('../../server/utils/blog', () => ({ ensureTodayPosts }))
const { useRuntimeConfig } = installNitroGlobals()
const generate = (await import('../../server/api/blog/generate.post')).default

describe('POST /api/blog/generate', () => {
  beforeEach(() => {
    ensureTodayPosts.mockReset().mockResolvedValue([])
    useRuntimeConfig.mockReset()
  })

  it('is closed (503) when blogGenerateToken is not configured, even with a token sent', async () => {
    useRuntimeConfig.mockReturnValue({ blogGenerateToken: '' })
    process.env.NUXT_BLOG_GENERATE_TOKEN = SECRET
    try {
      await expect(generate(eventWith({ 'x-blog-token': SECRET }))).rejects.toMatchObject({
        statusCode: 503,
      })
    } finally {
      delete process.env.NUXT_BLOG_GENERATE_TOKEN
    }
    expect(ensureTodayPosts).not.toHaveBeenCalled()
  })

  it('checks the token from runtimeConfig', async () => {
    useRuntimeConfig.mockReturnValue({ blogGenerateToken: SECRET })
    await expect(generate(eventWith({ 'x-blog-token': 'nope' }))).rejects.toMatchObject({
      statusCode: 401,
    })
    expect(ensureTodayPosts).not.toHaveBeenCalled()
    await expect(generate(eventWith({ 'x-blog-token': SECRET }))).resolves.toEqual({
      ok: true,
      created: [],
    })
  })
})
