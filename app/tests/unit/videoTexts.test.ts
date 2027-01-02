import { describe, expect, it } from 'vitest'
import {
  type KnownText,
  MAX_TEXTS_PER_POST,
  parseVideoTexts,
  pendingVideos,
} from '../../server/utils/videoTexts'

const NOW = new Date('2027-01-10T12:00:00Z')
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000)
const video = (ref: string, daysAgo: number, uruguayan = true) => ({
  ref,
  uruguayan,
  publishedAt: hoursAgo(daysAgo * 24).toISOString(),
})
const known = (ref: string, more: Partial<KnownText>): KnownText => ({
  ref,
  status: 'failed',
  tries: 1,
  readAt: hoursAgo(24),
  ...more,
})

describe('los textos que manda la OMEN 15', () => {
  it('arma la referencia y descarta la fila rota sin perder las demás', () => {
    const parsed = parseVideoTexts({
      texts: [
        {
          platform: 'youtube',
          videoId: 'abcdefghijk',
          status: 'ok',
          text: ' [0:01] Hola ',
          durationSec: 60.4,
        },
        { platform: 'youtube', videoId: '../../etc', status: 'ok', text: 'x' },
        { platform: 'tiktok', videoId: '7300000000000000000', status: 'ok', text: '' },
      ],
      accounts: [
        { handle: '@Cuenta.UY', found: 'rocha' },
        { handle: 'con espacio' },
        { $ne: null },
      ],
    })
    expect(parsed).toMatchObject({
      texts: [
        { ref: 'yt-abcdefghijk', text: '[0:01] Hola', durationSec: 60 },
        { ref: 'tt-7300000000000000000', status: 'failed', text: '' },
      ],
      accounts: [{ handle: 'cuenta.uy', found: 'rocha' }],
    })
  })

  it('rechaza un envío sin listas o con demasiadas filas', () => {
    expect(parseVideoTexts(null)).toHaveProperty('error')
    expect(parseVideoTexts({ texts: Array(MAX_TEXTS_PER_POST + 1).fill({}) })).toHaveProperty(
      'error'
    )
  })

  it('pide primero lo uruguayo y lo nuevo, y no insiste con lo leído', () => {
    const videos = [
      video('afuera', 0, false),
      video('viejo', 5),
      video('nuevo', 1),
      video('leido', 0),
    ]
    const pending = pendingVideos(videos, [known('leido', { status: 'ok' })], 3, NOW)
    expect(pending.map(({ ref }) => ref)).toEqual(['nuevo', 'viejo', 'afuera'])
  })

  it('reintenta una falla medio día después, tres veces; sin subtítulos, sólo si es reciente', () => {
    const videos = ['reciente', 'agotado', 'espera', 'mudo'].map(ref => video(ref, 5))
    const pending = pendingVideos(
      [...videos, video('subtitulos', 1)],
      [
        known('reciente', { readAt: hoursAgo(2) }),
        known('agotado', { tries: 3 }),
        known('espera', { readAt: hoursAgo(13) }),
        known('mudo', { status: 'none' }),
        known('subtitulos', { status: 'none' }),
      ],
      10,
      NOW
    )
    expect(pending.map(({ ref }) => ref)).toEqual(['subtitulos', 'espera'])
  })
})
