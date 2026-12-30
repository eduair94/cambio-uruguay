import { describe, expect, it, vi } from 'vitest'
import { createMovingReviewsService, MOVING_REVIEW_FIELDS } from '../../server/utils/movingReviews'
import type { MovingReviewProfile } from '../../utils/movingReviews'

const profile: MovingReviewProfile = {
  key: 'provider-montevideo',
  providerId: 'provider',
  platform: 'google',
  status: 'verified',
  placeId: 'ChIJ_reviewed_listing_12345',
  profileUrl: 'https://maps.google.com/?cid=123',
  label: 'Montevideo',
  expectedNames: ['Example Moving'],
  expectedCountryCode: 'UY',
}
const json = {
  status: 'OK',
  result: {
    place_id: profile.placeId,
    name: 'Example Moving',
    rating: 4.5,
    user_ratings_total: 20,
  },
}
const input = {
  providerId: 'provider',
  profileKey: profile.key,
  ip: 'test-ip',
  gmapsBase: 'http://internal-proxy:2221',
}

describe('moving reviews live service', () => {
  it('requests only an allowlisted profile, without retry or text fields', async () => {
    const fetcher = vi.fn().mockResolvedValue(json)
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    expect((await service.read(input)).body.status).toBe('ok')
    expect(fetcher).toHaveBeenCalledWith('http://internal-proxy:2221/placeDetails', {
      params: { place_id: profile.placeId, fields: MOVING_REVIEW_FIELDS },
      timeout: 15000,
      retry: 0,
    })
    expect(MOVING_REVIEW_FIELDS.split(',')).not.toContain('reviews')
    expect(MOVING_REVIEW_FIELDS.split(',')).not.toContain('html_attributions')
  })

  it('does not share or cache Google responses between requests', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json)
      .mockResolvedValueOnce({ ...json, result: { ...json.result, user_ratings_total: 21 } })
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    expect((await service.read(input)).body.count).toBe(20)
    expect((await service.read(input)).body.count).toBe(21)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('rejects arbitrary IDs and a known profile belonging to another provider before fetching', async () => {
    const fetcher = vi.fn()
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    expect((await service.read({ ...input, providerId: 'attacker' })).statusCode).toBe(404)
    expect(
      (await service.read({ ...input, profileKey: 'https://attacker.invalid/' })).statusCode
    ).toBe(404)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('requires a branch selection when several approved profiles exist', async () => {
    const fetcher = vi.fn().mockResolvedValue(json)
    const service = createMovingReviewsService({
      profiles: [profile, { ...profile, key: 'other-branch' }],
      fetcher,
    })
    expect((await service.read({ ...input, profileKey: undefined })).body.status).toBe(
      'profile_required'
    )
    expect(fetcher).not.toHaveBeenCalled()
    expect((await service.read(input)).body.status).toBe('ok')
  })

  it('never calls ambiguous, rejected or unpinned profiles', async () => {
    const fetcher = vi.fn()
    for (const candidate of [
      { ...profile, status: 'ambiguous' as const },
      { ...profile, status: 'rejected' as const },
      { ...profile, placeId: undefined },
    ]) {
      const service = createMovingReviewsService({ profiles: [candidate], fetcher })
      expect((await service.read(input)).body.status).toBe('unknown_profile')
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('stays inert without a valid configured base or when explicitly disabled', async () => {
    const fetcher = vi.fn()
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    expect((await service.read({ ...input, gmapsBase: '' })).body.status).toBe('not_configured')
    expect((await service.read({ ...input, gmapsBase: 'file:///tmp/data' })).body.status).toBe(
      'not_configured'
    )
    expect((await service.read({ ...input, enabled: false })).body.status).toBe('not_configured')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('hides private upstream failures and does not fall back to previous data', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json)
      .mockRejectedValueOnce(new Error('http://private-proxy/secret-api-key'))
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    await service.read(input)
    const response = await service.read(input)
    expect(response).toMatchObject({
      statusCode: 503,
      body: { status: 'unavailable', rating: null, count: null },
    })
    expect(JSON.stringify(response)).not.toMatch(/private-proxy|secret-api-key/)
  })

  it('returns an identity mismatch without publishing the wrong score', async () => {
    const service = createMovingReviewsService({
      profiles: [profile],
      fetcher: vi
        .fn()
        .mockResolvedValue({ ...json, result: { ...json.result, place_id: 'different-pin' } }),
    })
    expect(await service.read(input)).toMatchObject({
      statusCode: 200,
      body: { status: 'identity_mismatch', rating: null },
    })
  })

  it('limits each IP and permits reads after the quota window', async () => {
    let time = 1000
    const fetcher = vi.fn().mockResolvedValue(json)
    const service = createMovingReviewsService({
      profiles: [profile],
      fetcher,
      perIpLimit: 1,
      now: () => time,
    })
    expect((await service.read(input)).body.status).toBe('ok')
    expect((await service.read(input)).statusCode).toBe(429)
    expect(fetcher).toHaveBeenCalledTimes(1)
    time += 60000
    expect((await service.read(input)).body.status).toBe('ok')
  })

  it('has no site-wide cap: many visitors at once are all answered', async () => {
    const resolve: Array<(value: unknown) => void> = []
    const fetcher = vi.fn().mockImplementation(() => new Promise(done => resolve.push(done)))
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    const reads = Array.from({ length: 300 }, (_, index) =>
      service.read({ ...input, ip: `ip-${index}` })
    )
    expect(fetcher).toHaveBeenCalledTimes(300)
    for (const finish of resolve) finish(json)
    expect((await Promise.all(reads)).every(response => response.body.status === 'ok')).toBe(true)
  })

  it('recovers after an upstream failure', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error('upstream down'))
      .mockResolvedValue(json)
    const service = createMovingReviewsService({ profiles: [profile], fetcher })
    expect((await service.read(input)).body.status).toBe('unavailable')
    expect((await service.read(input)).body.status).toBe('ok')
  })

  it('bounds the memory of counters without refusing a new visitor', async () => {
    const service = createMovingReviewsService({
      profiles: [profile],
      fetcher: vi.fn().mockResolvedValue(json),
      maxIpEntries: 1,
    })
    await service.read(input)
    expect((await service.read({ ...input, ip: 'other-ip' })).body.status).toBe('ok')
  })
})
