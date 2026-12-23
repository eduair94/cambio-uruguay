// Módulo PURO (sin Vue/Nuxt/Nitro): lo importan las rutas `server/routes/feeds/*`, el layout (para
// el autodescubrimiento), `/desarrolladores`, `/llms.txt` y los tests.
//
// LA fuente de verdad de los feeds RSS públicos: qué feeds hay y dónde están. Cómo se arma cada
// ítem vive aparte, en `utils/publicFeedItems.ts`, porque este módulo lo importa el layout y
// tiene que quedar liviano (sin el registro de novedades ni el termómetro en el bundle de entrada).
//
// Agregar un feed = una entrada en `PUBLIC_FEEDS`, su armador en `publicFeedItems.ts`, su
// `server/routes/feeds/<id>.xml.ts` y una fila en `docs/app/RSS_FEEDS.md`.
// `tests/unit/publicFeeds.test.ts` falla si falta la ruta; el `<head>`, el OPML, `/desarrolladores`
// y `/llms.txt` lo toman solos.

import type { OpmlOutline, RssChannel, RssItem } from './rss'

/** Origen de todas las URLs de los feeds. Un lector no resuelve rutas relativas. */
export const FEED_SITE = 'https://cambio-uruguay.com'

/** Ícono cuadrado del canal (`<image>` del RSS). */
export const FEED_IMAGE = `${FEED_SITE}/android-chrome-192x192.png`

export type PublicFeedId = 'actualidad' | 'blog' | 'newsletter' | 'novedades' | 'termometro'

export interface PublicFeed {
  id: PublicFeedId
  /** Ruta del feed. Siempre `/feeds/<id>.xml`. */
  path: `/feeds/${string}.xml`
  /** Título del canal. */
  title: string
  /** Qué trae, en una oración (va en el canal, en el OPML y en `/desarrolladores`). */
  description: string
  /** La página HTML equivalente. */
  page: string
  /** Cada cuánto aparece un ítem nuevo, en palabras (para la documentación). */
  cadence: string
  /** Tope de ítems del feed (los más nuevos). */
  maxItems: number
  /** `ttl` sugerido a los lectores, en minutos. */
  ttlMinutes: number
}

export const PUBLIC_FEEDS: readonly PublicFeed[] = Object.freeze([
  {
    id: 'actualidad',
    path: '/feeds/actualidad.xml',
    title: 'Cambio Uruguay: actualidad',
    description:
      'Las noticias de Uruguay que te tocan el bolsillo o el trabajo, con la cuenta hecha y cada dato con su fuente.',
    page: '/actualidad',
    cadence: 'cuando hay algo que contar (hasta tres por día)',
    maxItems: 30,
    ttlMinutes: 60,
  },
  {
    id: 'newsletter',
    path: '/feeds/newsletter.xml',
    title: 'Cambio Uruguay: el dólar del día',
    description:
      'Una edición por día: la mejor venta del dólar, el euro, el real y el peso argentino en las casas de cambio de Uruguay, cuánto se movió y quién paga mejor.',
    page: '/newsletter/archivo',
    cadence: 'una edición por día (a partir de las 6:00 de Montevideo)',
    maxItems: 30,
    ttlMinutes: 60,
  },
  {
    id: 'blog',
    path: '/feeds/blog.xml',
    title: 'Cambio Uruguay: blog',
    description:
      'Los artículos del blog sobre el dólar en Uruguay y en el mundo, con el texto completo.',
    page: '/blog',
    cadence: 'hasta dos artículos por día',
    maxItems: 40,
    ttlMinutes: 60,
  },
  {
    id: 'termometro',
    path: '/feeds/termometro.xml',
    title: 'Cambio Uruguay: termómetro del mercado',
    description:
      'El informe mensual de qué sube, qué baja y qué no tiene tendencia clara en alquileres, viviendas en venta, autos usados y cotizaciones.',
    page: '/termometro-del-mercado-uruguay',
    cadence: 'un informe por mes (en la primera semana)',
    maxItems: 24,
    ttlMinutes: 720,
  },
  {
    id: 'novedades',
    path: '/feeds/novedades.xml',
    title: 'Cambio Uruguay: novedades del sitio',
    description: 'Lo que se agrega, mejora o arregla en cambio-uruguay.com, cambio por cambio.',
    page: '/novedades',
    cadence: 'varias por semana',
    maxItems: 50,
    ttlMinutes: 720,
  },
] satisfies PublicFeed[])

/** Ruta del OPML con todos los feeds públicos. */
export const FEEDS_OPML_PATH = '/feeds/index.opml'

export const feedById = (id: PublicFeedId): PublicFeed => PUBLIC_FEEDS.find(f => f.id === id)!

/** URL absoluta de un feed. */
export const feedUrl = (feed: PublicFeed): string => `${FEED_SITE}${feed.path}`

export const feedAbsoluteUrl = (path: string): string =>
  `${FEED_SITE}${path.startsWith('/') ? path : `/${path}`}`

/** El canal de un feed del registro con los ítems ya armados (y recortados a su tope). */
export function feedChannel(feed: PublicFeed, items: readonly RssItem[]): RssChannel {
  return {
    title: feed.title,
    link: feedAbsoluteUrl(feed.page),
    selfUrl: feedUrl(feed),
    description: feed.description,
    language: 'es-UY',
    ttlMinutes: feed.ttlMinutes,
    imageUrl: FEED_IMAGE,
    items: [...items]
      .filter(i => Number.isFinite(i.pubDate.getTime()))
      .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime())
      .slice(0, feed.maxItems),
  }
}

/** Las entradas del OPML, en el orden del registro. */
export function feedOpmlOutlines(): OpmlOutline[] {
  return PUBLIC_FEEDS.map(f => ({
    title: f.title,
    description: f.description,
    xmlUrl: feedUrl(f),
    htmlUrl: feedAbsoluteUrl(f.page),
  }))
}

/**
 * Los `<link rel="alternate" type="application/rss+xml">` del `<head>`: lo que lee un navegador o
 * un lector cuando alguien pega la URL de cualquier página del sitio en vez de la del feed.
 */
export function feedDiscoveryLinks(): Array<{
  rel: 'alternate'
  type: 'application/rss+xml'
  title: string
  href: string
}> {
  return PUBLIC_FEEDS.map(f => ({
    rel: 'alternate',
    type: 'application/rss+xml',
    title: f.title,
    href: feedUrl(f),
  }))
}
