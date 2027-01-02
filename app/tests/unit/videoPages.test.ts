import { describe, expect, it } from 'vitest'
import { MAX_PAGE_DESCRIPTION } from '../../utils/contentPage'
import { isCoreLocalesOnly } from '../../utils/autoTranslate'
import {
  type VideoPageView,
  type VideoWeekView,
  isoDuration,
  videoClock,
  videoItem,
  videoPageMeta,
  videoPageNode,
  videoWeekLabel,
  videoWeekMeta,
} from '../../utils/videoPages'

const page = (more: Partial<VideoPageView> = {}): VideoPageView => ({
  slug: 'cuanto-sube-la-nafta-en-enero',
  platform: 'youtube',
  videoId: 'abcdefghijk',
  title: 'Cuánto sube la nafta en enero',
  videoTitle: 'NAFTA: lo que viene',
  lead: 'La nafta súper sube 2 % en enero. El gasoil queda igual.',
  kind: 'noticia',
  points: [
    { text: 'La nafta súper sube 2 %.', at: 30 },
    { text: 'El gasoil queda igual.', at: 75 },
    { text: 'El supergás no cambia.', at: null },
  ],
  figures: [],
  url: 'https://www.youtube.com/watch?v=abcdefghijk',
  embedUrl: 'https://www.youtube.com/embed/abcdefghijk',
  thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
  publishedAt: '2027-01-01T12:00:00.000Z',
  durationSec: 525,
  views: 1200,
  channel: { key: 'canal', name: 'Canal', handle: '@canal', country: 'UY' },
  topics: [],
  section: null,
  relatedPage: null,
  indexable: true,
  summarizedAt: '2027-01-01T20:00:00.000Z',
  more: [],
  week: null,
  ...more,
})

describe('la página de un video', () => {
  it('escribe el minuto como lo muestra el reproductor', () => {
    expect([0, 75, 3725].map(videoClock)).toEqual(['0:00', '1:15', '1:02:05'])
    expect([45, 60, 525].map(isoDuration)).toEqual(['PT45S', 'PT1M', 'PT8M45S'])
  })

  it('declara el video de su autor y cada momento con su segundo', () => {
    expect(videoPageNode(page())).toMatchObject({
      '@type': 'VideoObject',
      name: 'NAFTA: lo que viene',
      publisher: { name: 'Canal' },
      duration: 'PT8M45S',
      hasPart: [
        {
          startOffset: 30,
          endOffset: 75,
          url: 'https://cambio-uruguay.com/videos/cuanto-sube-la-nafta-en-enero?t=30',
        },
        { startOffset: 75, endOffset: 525 },
      ],
    })
  })

  it('no promete saltar dentro de un TikTok', () => {
    expect(videoPageNode(page({ platform: 'tiktok' }))).not.toHaveProperty('hasPart')
  })

  it('queda fuera del índice si el canal no es uruguayo, y vuelve a su lista', () => {
    expect(videoPageMeta(page()).robots).toBeUndefined()
    const foreign = videoPageMeta(page({ indexable: false }))
    expect(foreign.robots).toBe('noindex, follow')
    expect(foreign.parents?.[0]?.path).toBe('/videos-de-economia-uruguay')
    expect(videoPageMeta(page({ platform: 'tiktok' })).parents?.[0]?.path).toBe(
      '/videos-de-tiktok-uruguay'
    )
  })

  it('corta la descripción larga sin partir una palabra', () => {
    const { description } = videoPageMeta(page({ lead: 'palabra '.repeat(60).trim() }))
    expect(description.length).toBeLessThanOrEqual(MAX_PAGE_DESCRIPTION)
    expect(description).toMatch(/palabra…?$/)
  })

  it('en una lista lleva nuestro título y el resumen', () => {
    expect(videoItem(page()).page).toEqual({
      slug: 'cuanto-sube-la-nafta-en-enero',
      title: 'Cuánto sube la nafta en enero',
      lead: 'La nafta súper sube 2 % en enero. El gasoil queda igual.',
    })
  })

  it('se traduce sólo al inglés y al portugués; la semana, a todos', () => {
    expect(isCoreLocalesOnly('/videos/cuanto-sube-la-nafta-en-enero')).toBe(true)
    expect(isCoreLocalesOnly('/videos/semana-de-turismo-2027')).toBe(true)
    expect(isCoreLocalesOnly('/videos/semana')).toBe(false)
    expect(isCoreLocalesOnly('/videos/semana/2026-12-21')).toBe(false)
    expect(isCoreLocalesOnly('/videos-de-tiktok-uruguay')).toBe(false)
  })
})

describe('el resumen de la semana', () => {
  it('nombra la semana de lunes a domingo, también entre dos meses', () => {
    expect(videoWeekLabel('2026-12-21')).toBe('21 al 27 de diciembre de 2026')
    expect(videoWeekLabel('2026-12-28')).toBe('28 de diciembre al 3 de enero de 2027')
  })

  it('cita cada video una sola vez', () => {
    const card = videoItem(page())
    const week: VideoWeekView = {
      slug: '2026-12-28',
      week: '2026-12-28',
      title: 'La nafta y los sueldos de enero',
      lead: 'Qué sube en enero.',
      createdAt: '2027-01-04T11:00:00.000Z',
      themes: [
        { heading: 'Nafta', text: 'Sube.', videos: [card] },
        { heading: 'Precios', text: 'Suben.', videos: [card] },
      ],
      rest: [],
      total: 1,
      previous: null,
      next: null,
    }
    expect(videoWeekMeta(week).sources).toHaveLength(1)
  })
})
