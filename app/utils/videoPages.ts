// Una página por video, /videos/<slug>, y el resumen de cada semana, /videos/semana/<slug>. Los
// escribe `currency-video-pages` (classes/videopages/); acá está lo que se publica de cada uno y lo que
// la página les dice a los buscadores. Módulo puro: sin Vue ni Nuxt. Ver docs/app/VIDEO_PAGINAS.md.
import type { VideoItem, VideoRelatedPage } from '../server/models/VideosSnapshot'
import type { ContentPageMeta, PageLink } from './contentPage'
import { MAX_PAGE_DESCRIPTION } from './contentPage'
import { clipAtWord } from './ogCardText'
import { pageUrl } from './pageSeo'
import { tiktokUySectionLabel } from './tiktokUySections'
import { getVideoTopicPage } from './videoTopics'

export const VIDEOS_HUB_PATH = '/videos-de-economia-uruguay'
export const TIKTOK_UY_PATH = '/videos-de-tiktok-uruguay'
export const VIDEO_WEEKS_PATH = '/videos/semana'
export const videoPath = (slug: string): string => `/videos/${slug}`
export const videoWeekPath = (slug: string): string => `${VIDEO_WEEKS_PATH}/${slug}`

export const VIDEO_KINDS = Object.freeze({
  noticia: { label: 'Noticia', icon: 'mdi-newspaper-variant-outline' },
  explicacion: { label: 'Explicación', icon: 'mdi-school-outline' },
  opinion: { label: 'Opinión', icon: 'mdi-comment-text-outline' },
  entrevista: { label: 'Entrevista', icon: 'mdi-microphone-outline' },
  recorrido: { label: 'Recorrido', icon: 'mdi-map-marker-path' },
} as const)

export interface VideoPoint {
  text: string
  /** El segundo en que se dice. */
  at: number | null
}

/** El documento de `videopages`, como lo escribe el job. */
export interface VideoPageDoc {
  ref: string
  slug: string
  platform: 'youtube' | 'tiktok'
  videoId: string
  title: string
  videoTitle: string
  lead: string
  kind: keyof typeof VIDEO_KINDS
  points: VideoPoint[]
  figures: { value: string; label: string; at: number | null }[]
  url: string
  embedUrl: string
  thumbnail: string
  publishedAt: string
  durationSec: number | null
  views: number | null
  channel: { key: string; name: string; handle: string; country: string }
  topics: string[]
  section: string | null
  relatedPage: VideoRelatedPage | null
  indexable: boolean
  summarizedAt: Date | string
  goneAt: Date | string | null
}

/** Lo que una tarjeta necesita del documento. */
export type VideoCardDoc = Pick<
  VideoPageDoc,
  | 'slug'
  | 'platform'
  | 'videoId'
  | 'title'
  | 'videoTitle'
  | 'lead'
  | 'url'
  | 'embedUrl'
  | 'thumbnail'
  | 'publishedAt'
  | 'views'
  | 'channel'
  | 'topics'
  | 'section'
>
export const VIDEO_CARD_FIELDS =
  'slug platform videoId title videoTitle lead url embedUrl thumbnail publishedAt views channel topics section'

export interface VideoPageView extends Omit<
  VideoPageDoc,
  'ref' | 'indexable' | 'goneAt' | 'summarizedAt'
> {
  indexable: boolean
  summarizedAt: string
  /** Otros del mismo tema, del más nuevo al más viejo. */
  more: VideoItem[]
  /** La semana que lo nombra. */
  week: VideoWeekLink | null
}

export interface VideoWeekLink {
  slug: string
  week: string
  title: string
}

/** El documento de `videoweeklies`. */
export interface VideoWeeklyDoc {
  week: string
  slug: string
  title: string
  lead: string
  themes: { heading: string; text: string; videos: string[] }[]
  videos: string[]
  createdAt: Date | string
}

export interface VideoWeekView extends Omit<VideoWeeklyDoc, 'themes' | 'videos' | 'createdAt'> {
  createdAt: string
  themes: { heading: string; text: string; videos: VideoItem[] }[]
  /** Los que ningún tema nombra. */
  rest: VideoItem[]
  total: number
  previous: VideoWeekLink | null
  next: VideoWeekLink | null
}

export interface VideoWeekRow extends VideoWeekLink {
  lead: string
  total: number
  /** Portadas de sus videos más vistos. */
  covers: string[]
}

export function videoItem(doc: VideoCardDoc): VideoItem {
  return {
    platform: doc.platform,
    videoId: doc.videoId,
    title: doc.videoTitle,
    description: doc.lead,
    url: doc.url,
    embedUrl: doc.embedUrl,
    thumbnail: doc.thumbnail,
    publishedAt: doc.publishedAt,
    channelId: '',
    channelKey: doc.channel.key,
    channelName: doc.channel.name,
    channelHandle: doc.channel.handle,
    channelCountry: doc.channel.country,
    views: doc.views,
    topics: doc.topics,
    money: 'maybe',
    matchedOn: [],
    score: 0,
    page: { slug: doc.slug, title: doc.title, lead: doc.lead },
    section: doc.section,
  }
}

/** «12:40», «1:02:05». */
export function videoClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(whole / 3_600)
  const minutes = Math.floor((whole % 3_600) / 60)
  const rest = String(whole % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

/** «1 ene 2027». En la hora de Uruguay: el servidor y el lector escriben el mismo día. */
export const videoDay = (publishedAt: string): string =>
  new Date(publishedAt).toLocaleDateString('es-UY', {
    timeZone: 'America/Montevideo',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/** «PT8M45S», como lo pide schema.org. */
export const isoDuration = (seconds: number): string =>
  `PT${seconds >= 60 ? `${Math.floor(seconds / 60)}M` : ''}${seconds % 60 || seconds < 60 ? `${seconds % 60}S` : ''}`

/** Sólo el reproductor de YouTube puede arrancar en un segundo dado. */
export const canJump = (page: Pick<VideoPageDoc, 'platform'>): boolean =>
  page.platform === 'youtube'

/**
 * El VideoObject de la página. El nombre es el que le puso su autor y quien publica es su canal: el
 * video no es nuestro. Cada punto con su segundo es un `Clip`, que abre la página en ese momento.
 */
export function videoPageNode(page: VideoPageView): Record<string, unknown> {
  const url = pageUrl(videoPath(page.slug))
  const moments = canJump(page) ? page.points.filter(point => point.at !== null) : []
  const starts = [...new Set(moments.map(point => point.at!))]
  return {
    '@type': 'VideoObject',
    name: page.videoTitle,
    description: page.lead,
    ...(page.thumbnail ? { thumbnailUrl: [page.thumbnail] } : {}),
    uploadDate: page.publishedAt,
    contentUrl: page.url,
    embedUrl: page.embedUrl,
    mainEntityOfPage: url,
    ...(page.durationSec ? { duration: isoDuration(page.durationSec) } : {}),
    publisher: { '@type': 'Organization', name: page.channel.name },
    ...(page.views
      ? {
          interactionStatistic: {
            '@type': 'InteractionCounter',
            interactionType: { '@type': 'WatchAction' },
            userInteractionCount: page.views,
          },
        }
      : {}),
    ...(starts.length > 1
      ? {
          hasPart: starts.map((start, index) => ({
            '@type': 'Clip',
            name: clipAtWord(moments.find(point => point.at === start)!.text, 90),
            startOffset: start,
            ...(starts[index + 1] || page.durationSec
              ? { endOffset: starts[index + 1] ?? page.durationSec }
              : {}),
            url: `${url}?t=${start}`,
          })),
        }
      : {}),
  }
}

/** A dónde vuelve la página: la lista de TikTok o la de economía. */
const parentOf = (page: Pick<VideoPageDoc, 'platform'>) =>
  page.platform === 'tiktok'
    ? { label: 'TikTok de Uruguay', path: TIKTOK_UY_PATH }
    : { label: 'Videos de economía', path: VIDEOS_HUB_PATH }

export function videoPageMeta(page: VideoPageView): ContentPageMeta {
  const topics = page.topics.flatMap(slug => getVideoTopicPage(slug) ?? []).slice(0, 2)
  const related: PageLink[] = [
    ...(page.relatedPage ? [{ to: page.relatedPage.path, label: page.relatedPage.title }] : []),
    ...topics.map(topic => ({ to: `${VIDEOS_HUB_PATH}/${topic.slug}`, label: topic.h1 })),
    ...(page.section
      ? [
          {
            to: `${TIKTOK_UY_PATH}?seccion=${page.section}`,
            label: `TikTok de Uruguay: ${tiktokUySectionLabel(page.section).toLowerCase()}`,
          },
        ]
      : []),
    page.week
      ? { to: videoWeekPath(page.week.slug), label: page.week.title }
      : { to: VIDEO_WEEKS_PATH, label: 'El resumen de los videos de cada semana' },
  ]
  return {
    path: videoPath(page.slug),
    title: page.title,
    description: clipAtWord(page.lead, MAX_PAGE_DESCRIPTION),
    parents: [parentOf(page)],
    type: 'website',
    graph: [videoPageNode(page)],
    fixedImage: true,
    ...(page.thumbnail ? { image: page.thumbnail } : {}),
    ...(page.indexable ? {} : { robots: 'noindex, follow' }),
    h1: page.title,
    eyebrow: VIDEO_KINDS[page.kind].label.toUpperCase(),
    icon: VIDEO_KINDS[page.kind].icon,
    lead: page.lead,
    verifiedAt: page.summarizedAt.slice(0, 10),
    sources: [{ label: page.videoTitle, url: page.url, publisher: page.channel.name }],
    related,
  }
}

const MONTHS =
  'enero febrero marzo abril mayo junio julio agosto setiembre octubre noviembre diciembre'.split(
    ' '
  )

/** Cómo lee cada plataforma el sitio, para las páginas que no hablan de un solo video. */
export const VIDEO_PLAYER_SOURCES = Object.freeze({
  tiktok: {
    label: 'El reproductor para otros sitios',
    url: 'https://developers.tiktok.com/docs/en/embed-player',
    publisher: 'TikTok',
  },
  youtube: {
    label: 'Cómo se inserta un video en otro sitio',
    url: 'https://support.google.com/youtube/answer/171780?hl=es',
    publisher: 'YouTube',
  },
})

export const VIDEO_WEEKS_PAGE: ContentPageMeta = Object.freeze({
  path: VIDEO_WEEKS_PATH,
  title: 'Resumen semanal de videos de Uruguay',
  description:
    'Un resumen por semana de los videos uruguayos sobre el dólar, los sueldos, los precios y los trámites. Por tema, con el enlace a cada video.',
  crumb: 'Semana a semana',
  parents: [{ label: 'Videos de economía', path: VIDEOS_HUB_PATH }],
  type: 'website',
  h1: 'Los videos de Uruguay, semana a semana',
  eyebrow: 'RESUMEN SEMANAL',
  icon: 'mdi-calendar-week',
  lead: 'Cada lunes resumimos lo que dijeron los videos uruguayos de la semana, por tema y con el enlace a cada uno.',
  verifiedAt: '2027-01-01',
  sources: [VIDEO_PLAYER_SOURCES.youtube, VIDEO_PLAYER_SOURCES.tiktok],
  related: [
    { to: VIDEOS_HUB_PATH, label: 'Todos los videos de economía, por tema' },
    { to: TIKTOK_UY_PATH, label: 'Los TikTok que explican Uruguay' },
    { to: '/noticias', label: 'Las noticias de economía' },
  ],
})

/** «21 al 27 de diciembre de 2026», desde el lunes de la semana. */
export function videoWeekLabel(week: string): string {
  const monday = new Date(`${week}T00:00:00Z`)
  const sunday = new Date(monday.getTime() + 6 * 86_400_000)
  const from = MONTHS[monday.getUTCMonth()]!
  const to = MONTHS[sunday.getUTCMonth()]!
  return `${monday.getUTCDate()}${from === to ? '' : ` de ${from}`} al ${sunday.getUTCDate()} de ${to} de ${sunday.getUTCFullYear()}`
}

/** Los videos de una semana, una vez cada uno: primero los que nombra un tema. */
export const videosOfWeekView = ({ themes, rest }: VideoWeekView): VideoItem[] =>
  [...themes.flatMap(theme => theme.videos), ...rest].filter(
    (video, index, all) => all.findIndex(other => other.videoId === video.videoId) === index
  )

export function videoWeekMeta(week: VideoWeekView): ContentPageMeta {
  const label = videoWeekLabel(week.week)
  return {
    path: videoWeekPath(week.slug),
    title: `Videos de la semana del ${label}`,
    description: clipAtWord(week.lead, MAX_PAGE_DESCRIPTION),
    crumb: `Semana del ${label}`,
    parents: [
      { label: 'Videos de economía', path: VIDEOS_HUB_PATH },
      { label: 'Semana a semana', path: VIDEO_WEEKS_PATH },
    ],
    h1: week.title,
    eyebrow: 'RESUMEN SEMANAL',
    icon: 'mdi-calendar-week',
    lead: week.lead,
    verifiedAt: week.createdAt.slice(0, 10),
    sources: videosOfWeekView(week)
      .slice(0, 12)
      .map(video => ({ label: video.title, url: video.url, publisher: video.channelName })),
    related: [
      ...(week.previous
        ? [{ to: videoWeekPath(week.previous.slug), label: week.previous.title }]
        : []),
      ...(week.next ? [{ to: videoWeekPath(week.next.slug), label: week.next.title }] : []),
      { to: VIDEOS_HUB_PATH, label: 'Todos los videos de economía, por tema' },
      { to: TIKTOK_UY_PATH, label: 'Los TikTok que explican Uruguay' },
    ],
  }
}
