import { beforeEach, describe, expect, it } from 'vitest'
import type { AppUyDoc } from '../../utils/appsHechasEnUruguay'
import {
  APPS_HECHAS_TTL_MS,
  isAppStale,
  loadPublishedApps,
  normalizeSlug,
  resetAppsHechasSnapshot,
  toPublicApp,
} from '../../server/utils/appsHechas'

const NOW = Date.parse('2026-12-20T12:00:00Z')

function doc(patch: Partial<AppUyDoc> = {}): AppUyDoc {
  return {
    slug: 'subtitio',
    status: 'published',
    name: 'Subtitio',
    url: 'https://subtitio.com/',
    platforms: ['web'],
    category: 'herramientas',
    summary: 'Traduce subtítulos con IA.',
    tagline: 'que traduce subtítulos con IA',
    howItWorks: [{ title: 'Subí', text: 'Subí el video.' }],
    features: ['Uno.'],
    audience: 'Para quien sube videos.',
    priceKind: null,
    uruguayBy: 'hilo',
    origin: 'Su web no dice de dónde es; llegó por el hilo de r/CharruaDevs.',
    faq: [],
    sources: [{ label: 'Web', url: 'https://subtitio.com/', readAt: '2026-12-01' }],
    verifiedAt: '2026-12-01',
    listedAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    shots: [
      {
        kind: 'desktop',
        hash: '0123456789ab',
        w: 1280,
        h: 800,
        capturedAt: '2026-12-02',
        alt: 'Subtitio',
      },
    ],
    health: { checkedAt: '2026-12-19', ok: true, status: 200, downSince: null },
    history: [{ at: '2026-12-01', by: 'script', fields: ['alta'] }],
    ...patch,
  }
}

describe('toPublicApp', () => {
  it('arma la tarjeta de siempre y nunca saca el historial ni la salud cruda', () => {
    const pub = toPublicApp(doc(), NOW) as unknown as Record<string, unknown>
    expect(pub.id).toBe('subtitio')
    expect(pub.what).toBe('Traduce subtítulos con IA.')
    expect(pub).not.toHaveProperty('history')
    expect(pub).not.toHaveProperty('health')
    expect(pub).not.toHaveProperty('status')
    expect(pub).not.toHaveProperty('price')
  })

  it('la captura sale como URL con su hash', () => {
    expect(toPublicApp(doc(), NOW).shots[0]!.src).toBe(
      '/api/apps-hechas/shot/subtitio/desktop-0123456789ab.webp'
    )
  })

  it('un juego saca su género y lo que se leyó de Steam', () => {
    const steamInfo = {
      state: 'disponible' as const,
      releaseDate: '2014-07-28',
      releasePrecision: 'dia' as const,
      isFree: false,
      listPriceUyu: 142,
      coverUrl: 'https://shared.akamai.steamstatic.com/x/header.jpg',
      screenshots: [],
      reviews: { count: 10, percentPositive: 90 },
      checkedAt: '2026-12-23T00:00:00Z',
    }
    const pub = toPublicApp(
      doc({ category: 'juegos', genre: 'estrategia', steam: { id: '246420' }, steamInfo }),
      NOW
    )
    expect(pub).toMatchObject({ genre: 'estrategia', steam: { id: '246420' }, steamInfo })
    expect(toPublicApp(doc(), NOW)).not.toHaveProperty('steamInfo')
  })

  it('caída hace 15 días es vieja; hace 13, no', () => {
    expect(
      toPublicApp(
        doc({
          health: { checkedAt: null, ok: false, status: 503, downSince: '2026-12-05T11:00:00Z' },
        }),
        NOW
      ).stale
    ).toBe(true)
    expect(
      isAppStale(
        { checkedAt: null, ok: false, status: 503, downSince: '2026-12-07T12:00:00Z' },
        NOW
      )
    ).toBe(false)
    expect(isAppStale(null, NOW)).toBe(false)
  })
})

describe('normalizeSlug', () => {
  it('minúsculas y sin barras', () => {
    expect(normalizeSlug('Subtitio/')).toBe('subtitio')
    expect(normalizeSlug('/firmauy')).toBe('firmauy')
  })
})

describe('loadPublishedApps', () => {
  beforeEach(() => resetAppsHechasSnapshot())

  it('sin base y sin snapshot: lista vacía marcada como no disponible', async () => {
    const out = await loadPublishedApps(async () => {
      throw new Error('mongo caído')
    })
    expect(out).toEqual({ items: [], unavailable: true })
  })

  it('sin base pero con snapshot previo: sirve el snapshot', async () => {
    await loadPublishedApps(async () => [doc(), doc({ slug: 'luce', name: 'Luce' })])
    const out = await loadPublishedApps(async () => {
      throw new Error('mongo caído')
    }, Date.now() + APPS_HECHAS_TTL_MS)
    expect(out.unavailable).toBe(false)
    expect(out.items.map(i => i.id)).toEqual(['luce', 'subtitio'])
  })

  it('lee la base una vez por minuto, no una por pedido', async () => {
    let reads = 0
    const fetchDocs = async () => {
      reads++
      return [doc()]
    }
    await loadPublishedApps(fetchDocs, NOW)
    await loadPublishedApps(fetchDocs, NOW + APPS_HECHAS_TTL_MS - 1)
    expect(reads).toBe(1)
    await loadPublishedApps(fetchDocs, NOW + APPS_HECHAS_TTL_MS)
    expect(reads).toBe(2)
  })
})
