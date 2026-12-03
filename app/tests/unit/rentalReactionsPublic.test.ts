import { describe, expect, it } from 'vitest'
import {
  feedChannels,
  feedVideos,
  formatVideoSecond,
  placeName,
  publicChannel,
  tiktokPlayerUrl,
  videosForListing,
  type StoredReactionVideo,
} from '../../utils/rentalReactionsPublic'

const channel = {
  name: 'Camilanesas',
  tiktok: 'bigchoripanesa',
  instagram: 'holacamilanesas',
  blurb: 'Reacciona.',
}

const doc = (
  videoId: string,
  publishedAt: string,
  segments: unknown[]
): StoredReactionVideo & Record<string, unknown> => ({
  videoId,
  url: `https://www.tiktok.com/@bigchoripanesa/video/${videoId}`,
  title: 'ALQUILERES EN MONTEVIDEO | PARTE 8',
  publishedAt,
  channel,
  segments,
  // Lo que la API nunca tiene que devolver:
  caption: 'leyenda entera',
  costUsd: 0.01,
  model: 'claude-haiku-5-5',
})

const segment = (startSec: number, matches: unknown[], extra: Record<string, unknown> = {}) => ({
  startSec,
  neighborhood: 'Centro',
  bedrooms: 1,
  price: 21000,
  currency: 'UYU',
  listingText: 'Uruguay y Ejido, 098 898 341',
  overlayText: 'CENTRO / 1 DORM',
  matches,
  ...extra,
})

const A = doc('7712222094121094421', '2026-11-25T21:20:34.000Z', [
  segment(10, []),
  segment(90, [
    {
      key: 'montevideo-centro-gratht',
      listingIds: ['mercadolibre:MLU1516989578'],
      reason: 'la misma mesada',
    },
  ]),
])
const B = doc('7714076339426331911', '2026-11-30T21:00:00.000Z', [
  segment(4, [{ key: 'otra-clave', listingIds: ['infocasas:1'] }]),
])

describe('videosForListing', () => {
  it('finds the video by key or by any of the listing ids, newest first, with the second it appears', () => {
    const out = videosForListing([A, B], {
      key: 'montevideo-centro-gratht',
      listingIds: ['mercadolibre:MLU1516989578', 'infocasas:1'],
    })
    expect(out.map(video => [video.videoId, video.startSec])).toEqual([
      ['7714076339426331911', 4],
      ['7712222094121094421', 90],
    ])
  })

  it('publishes only the projection: no caption, reason, cost or the on-screen text', () => {
    const [video] = videosForListing([A], { key: 'montevideo-centro-gratht', listingIds: [] })
    expect(Object.keys(video!).sort()).toEqual([
      'channel',
      'publishedAt',
      'startSec',
      'title',
      'url',
      'videoId',
    ])
    expect(JSON.stringify(video)).not.toMatch(/mesada|leyenda|098|claude/)
    expect(video!.channel).toEqual({
      name: 'Camilanesas',
      tiktok: 'bigchoripanesa',
      tiktokUrl: 'https://www.tiktok.com/@bigchoripanesa',
      instagram: 'holacamilanesas',
      instagramUrl: 'https://www.instagram.com/holacamilanesas/',
      blurb: 'Reacciona.',
    })
  })

  it('drops a document whose url is not that TikTok video', () => {
    const bad = { ...A, url: 'https://evil.test/@x/video/7712222094121094421' }
    expect(videosForListing([bad], { key: 'montevideo-centro-gratht', listingIds: [] })).toEqual([])
    const other = { ...A, url: 'https://www.tiktok.com/@bigchoripanesa/video/7714076339426331911' }
    expect(videosForListing([other], { key: 'montevideo-centro-gratht', listingIds: [] })).toEqual(
      []
    )
  })
})

describe('feedVideos', () => {
  it('resolves each match to the live page and leaves out what is gone', () => {
    const out = feedVideos([A, B], match => (match.key === 'otra-clave' ? null : `${match.key}-v2`))
    expect(out[0]).toMatchObject({ videoId: '7714076339426331911', shown: 1, found: [] })
    expect(out[1]).toMatchObject({
      shown: 2,
      found: [
        {
          key: 'montevideo-centro-gratht-v2',
          copies: 0,
          startSec: 90,
          neighborhood: 'Centro',
          bedrooms: 1,
          price: 21000,
        },
      ],
    })
    expect(JSON.stringify(out)).not.toMatch(/mesada|098|Uruguay y Ejido/)
  })

  it('collapses the same property published several times into one line, and fixes an all-caps place', () => {
    const many = doc('7712222094121094421', '2026-11-25T21:20:34.000Z', [
      segment(
        0,
        [
          { key: 'jv-1', listingIds: [] },
          { key: 'jv-2', listingIds: [] },
          { key: 'jv-3', listingIds: [] },
          { key: 'gone', listingIds: [] },
        ],
        { neighborhood: 'JACINTO VERA' }
      ),
    ])
    const [video] = feedVideos([many], match => (match.key === 'gone' ? null : match.key))
    expect(video!.found).toEqual([
      {
        key: 'jv-1',
        copies: 2,
        startSec: 0,
        neighborhood: 'Jacinto Vera',
        bedrooms: 1,
        price: 21000,
      },
    ])
  })

  it('leaves a place written in mixed case alone', () => {
    expect(placeName('Punta Carretas')).toBe('Punta Carretas')
    expect(placeName('CENTRO')).toBe('Centro')
    expect(placeName('')).toBeNull()
  })

  it('does not print a dollar price as pesos', () => {
    const usd = doc('7712222094121094421', '2026-11-25T21:20:34.000Z', [
      segment(0, [{ key: 'k', listingIds: [] }], { currency: 'USD', price: 900 }),
    ])
    expect(feedVideos([usd], match => match.key)[0]!.found[0]!.price).toBeNull()
  })

  it('lists each channel once', () => {
    expect(feedChannels(feedVideos([A, B], match => match.key)).map(item => item.tiktok)).toEqual([
      'bigchoripanesa',
    ])
  })
})

describe('helpers', () => {
  it('formats seconds as m:ss', () => {
    expect(formatVideoSecond(0)).toBe('0:00')
    expect(formatVideoSecond(84.9)).toBe('1:24')
  })
  it('builds the official player only for a real id', () => {
    expect(tiktokPlayerUrl('7712222094121094421')).toMatch(
      /^https:\/\/www\.tiktok\.com\/player\/v1\/7712222094121094421\?/
    )
    expect(tiktokPlayerUrl('1;alert(1)')).toBeNull()
  })
  it('rejects a channel with a broken handle and drops a broken instagram', () => {
    expect(publicChannel({ name: 'X', tiktok: 'no válido' })).toBeNull()
    expect(publicChannel({ name: 'X', tiktok: 'ok', instagram: '<script>' })).toMatchObject({
      instagram: null,
      instagramUrl: null,
    })
  })
})
