import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  ingestToken,
  ingestTokenMatches,
  MAX_VIDEOS_PER_POST,
  parseIngest,
  videoUpdate,
} from '../../server/utils/tiktokDemandIngest'
import { claimStamp } from '../../utils/tiktokDemand'

const video = {
  id: '7700000000000000001',
  handle: '@cuenta',
  caption: 'Cuánto cobro de aguinaldo',
  createTime: 1765000000,
  durationSec: 60,
  plays: 1000,
  saves: 'mucho',
  country: 'UY',
  suggestedSearches: ['aguinaldo uruguay', '', 3],
  hashtags: ['aguinaldo'],
  transcript: { language: 'spa-ES', source: 'ASR', text: '[0:05] hola' },
  transcriptStatus: 'ok',
  url: 'https://evil.example/x',
}

describe('ingest token', () => {
  it('is an HMAC of the admin token, compared in constant time, and closed without one', () => {
    const expected = createHmac('sha256', 'admin')
      .update('cambio-uruguay/tiktok-demand-ingest/v1')
      .digest('hex')
    expect(ingestToken('admin')).toBe(expected)
    expect(ingestTokenMatches('admin', expected)).toBe(true)
    expect(ingestTokenMatches('admin', 'admin')).toBe(false)
    expect(ingestTokenMatches('admin', undefined)).toBe(false)
    expect(ingestTokenMatches('', ingestToken('x'))).toBe(false)
  })
})

describe('parseIngest', () => {
  it('rebuilds the URL, cleans the handle and drops bad counters and empty strings', () => {
    const parsed = parseIngest({
      host: 'omen',
      channels: [{ handle: 'cuenta', videos: 3, failure: null }],
      videos: [video],
    })
    if ('error' in parsed) throw new Error(parsed.error)
    const [v] = parsed.payload.videos
    expect(v).toMatchObject({
      videoId: '7700000000000000001',
      handle: 'cuenta',
      url: 'https://www.tiktok.com/@cuenta/video/7700000000000000001',
      saves: null,
      suggestedSearches: ['aguinaldo uruguay'],
      transcript: { language: 'spa-ES', source: 'ASR', text: '[0:05] hola' },
      transcriptStatus: 'ok',
    })
    expect(parsed.payload.channels).toEqual([{ handle: 'cuenta', videos: 3, failure: null }])
  })

  it('leaves the transcript out of a stats refresh, so the stored one stays', () => {
    const { transcript: _t, transcriptStatus: _s, ...refresh } = video
    const parsed = parseIngest({ videos: [refresh] })
    if ('error' in parsed) throw new Error(parsed.error)
    expect(parsed.payload.videos[0]).not.toHaveProperty('transcript')
    expect(parsed.payload.videos[0]).not.toHaveProperty('transcriptStatus')
  })

  it('drops a video without a valid id or handle and refuses a malformed or oversized post', () => {
    const parsed = parseIngest({
      videos: [
        { ...video, id: 'x' },
        { ...video, handle: 'a b' },
      ],
    })
    expect('error' in parsed ? [] : parsed.payload.videos).toEqual([])
    expect(parseIngest({ videos: 'no' })).toEqual({ error: 'videos must be an array' })
    expect(parseIngest({ videos: Array(MAX_VIDEOS_PER_POST + 1).fill(video) })).toHaveProperty(
      'error'
    )
  })
})

describe('claimStamp', () => {
  it('writes minute:second or nothing', () => {
    expect(claimStamp(65)).toBe('[1:05]')
    expect(claimStamp(null)).toBe('')
  })
})

describe('videoUpdate', () => {
  it('drops the stored analysis only when the post carries a transcript', () => {
    const now = new Date('2026-12-09T12:00:00Z')
    const { transcript: _text, transcriptStatus: _status, ...statsOnly } = video
    const parsed = parseIngest({ videos: [video, { ...statsOnly, id: '7700000000000000002' }] })
    if ('error' in parsed) throw new Error(parsed.error)
    const [fresh, refresh] = parsed.payload.videos
    expect(videoUpdate(fresh!, now)).toMatchObject({
      $set: { readAt: now },
      $setOnInsert: { firstSeenAt: now },
      $unset: { analysis: 1 },
    })
    expect(videoUpdate(refresh!, now)).not.toHaveProperty('$unset')
  })
})
