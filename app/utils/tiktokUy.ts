// La lista de /videos-de-tiktok-uruguay: los clips que `currency-tiktok-uy` aceptó, con su búsqueda,
// sus filtros y su orden. Módulo puro: lo usan la API, la página y vitest.
import type { VideoItem, VideoRelatedPage } from '../server/models/VideosSnapshot'
import type { ContentPageMeta } from './contentPage'
import {
  type DirectoryFilterField,
  type ListChip,
  type ListFacets,
  type ListFilter,
  listChips,
  searchList,
} from './listSearch'
import { multiFilterLike, multiFilterOf } from './multiFilter'
import { directoryPage, pageWithinResults } from './pageWithinResults'
import { TIKTOK_UY_SECTIONS, tiktokUySectionLabel } from './tiktokUySections'
import {
  TIKTOK_UY_PATH,
  VIDEOS_HUB_PATH,
  VIDEO_PLAYER_SOURCES,
  VIDEO_WEEKS_PATH,
} from './videoPages'

export const TIKTOK_UY_PER_PAGE = 24
/** Espejo de CLIP_MAX_AGE_DAYS (classes/tiktokuy/refresh.ts). */
export const TIKTOK_UY_MAX_AGE_DAYS = 60

export const TIKTOK_UY_PAGE: ContentPageMeta = Object.freeze({
  path: TIKTOK_UY_PATH,
  title: 'TikTok de Uruguay que explican algo',
  description:
    'Videos de TikTok sobre Uruguay por tema: precios, trámites, trabajo, vivienda, lugares para conocer, historia y comida. Buscá por palabra o por cuenta.',
  crumb: 'TikTok de Uruguay',
  parents: [{ label: 'Videos de economía', path: VIDEOS_HUB_PATH }],
  type: 'website',
  h1: 'Los TikTok que explican Uruguay',
  eyebrow: 'VIDEOS',
  icon: 'mdi-cellphone-play',
  lead: 'Videos cortos de cuentas que explican precios, trámites, trabajo, lugares e historia del país.',
  verifiedAt: '2027-01-01',
  sources: [VIDEO_PLAYER_SOURCES.tiktok],
  sourcesNote: 'Los videos son de sus autores y se ven en el reproductor de TikTok.',
  faqs: [
    {
      id: 'como-se-eligen',
      question: '¿Cómo se eligen los videos?',
      answer:
        'Leemos la página pública de más de cien cuentas que hablan de Uruguay. Una IA lee la leyenda de cada video y deja los que explican algo del país. Quedan afuera la política partidaria, los policiales, el deporte, la vida privada, la publicidad y las promesas de ganancia.',
    },
    {
      id: 'cuentas-nuevas',
      question: '¿De dónde salen las cuentas nuevas?',
      answer:
        'De búsquedas en TikTok sobre temas de Uruguay, de las cuentas que nombran los videos ya elegidos y de las que nos sugieren. Una cuenta que casi nunca explica algo del país se deja de leer.',
    },
    {
      id: 'es-correcto',
      question: '¿Lo que dicen los videos es correcto?',
      answer:
        'No lo comprobamos. Que un video esté en la lista quiere decir que explica algo de Uruguay. Cuando el sitio tiene una página sobre lo mismo, la tarjeta la enlaza, con la fuente de cada dato.',
    },
  ],
  related: [
    { to: VIDEOS_HUB_PATH, label: 'Los videos de economía de YouTube, por tema' },
    { to: VIDEO_WEEKS_PATH, label: 'Qué dijeron los videos de cada semana' },
    { to: '/tendencias-uruguay', label: 'Lo que Uruguay busca hoy' },
  ],
})

/** El documento de `tiktokclips`, lo que se lee de él. */
export interface TiktokClipDoc {
  videoId: string
  handle: string
  name: string
  title: string
  caption: string
  about: string
  ok: boolean
  section: string | null
  thumbnail: string
  publishedAt: Date | string
  views: number | null
  relatedPage: VideoRelatedPage | null
  goneAt: Date | string | null
}

/** La leyenda sin las etiquetas ni las menciones del final. */
export const clipText = (caption: string): string =>
  caption
    .replace(/[#@][\p{L}\p{N}_.]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export function clipItem(clip: TiktokClipDoc, page: VideoItem['page'] = null): VideoItem {
  const caption = clipText(clip.caption)
  const title = clip.about.replace(/\.$/, '') || clip.title
  return {
    platform: 'tiktok',
    videoId: clip.videoId,
    title,
    description: caption.startsWith(title) ? '' : caption.slice(0, 220),
    url: `https://www.tiktok.com/@${clip.handle}/video/${clip.videoId}`,
    embedUrl: `https://www.tiktok.com/player/v1/${clip.videoId}`,
    thumbnail: clip.thumbnail,
    publishedAt: new Date(clip.publishedAt).toISOString(),
    channelId: '',
    channelKey: clip.handle,
    channelName: clip.name || clip.handle,
    channelHandle: `@${clip.handle}`,
    channelCountry: 'UY',
    views: clip.views,
    topics: [],
    money: 'maybe',
    matchedOn: [],
    score: 0,
    relatedPage: clip.relatedPage,
    page,
    section: clip.section,
  }
}

export type TiktokUyFilterKey = 'seccion' | 'cuenta'
export interface TiktokUyQuery {
  q: string
  seccion: string
  cuenta: string
  orden: string
  vista: 'lista'
  pagina: number
}

export const TIKTOK_UY_FILTERS: readonly (DirectoryFilterField & { key: TiktokUyFilterKey })[] =
  Object.freeze([
    { key: 'seccion', label: 'Tema', example: 'Trabajo' },
    { key: 'cuenta', label: 'Cuenta', example: 'mateoexperience' },
  ])
export const TIKTOK_UY_SORTS = Object.freeze([
  { value: 'nuevos', title: 'Más nuevos', short: 'Nuevos' },
  { value: 'vistos', title: 'Más vistos', short: 'Vistos' },
])

const SECTION_KEYS = TIKTOK_UY_SECTIONS.map(({ key }) => key)
const LIST_FILTERS: readonly ListFilter<VideoItem, TiktokUyFilterKey>[] = [
  {
    key: 'seccion',
    order: SECTION_KEYS,
    valuesOf: ({ section }) =>
      section ? [{ value: section, label: tiktokUySectionLabel(section) }] : [],
    labelOf: tiktokUySectionLabel,
  },
  {
    key: 'cuenta',
    valuesOf: ({ channelKey, channelName }) => [{ value: channelKey, label: channelName }],
  },
]

export function tiktokUyNormalizeQuery(raw: Readonly<Record<string, unknown>>): TiktokUyQuery {
  return {
    q: typeof raw.q === 'string' ? raw.q.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    seccion: multiFilterOf(raw.seccion, SECTION_KEYS),
    cuenta: multiFilterLike(raw.cuenta, /^[a-z0-9_.]{2,24}$/, true),
    orden: raw.orden === 'vistos' ? 'vistos' : 'nuevos',
    vista: 'lista',
    pagina: directoryPage(raw.pagina),
  }
}

/** Lo que va en la URL: sin lo vacío ni lo que ya es el valor por defecto. */
export function tiktokUyQueryParams(query: TiktokUyQuery): Record<string, string> {
  return {
    ...(query.q ? { q: query.q } : {}),
    ...(query.seccion ? { seccion: query.seccion } : {}),
    ...(query.cuenta ? { cuenta: query.cuenta } : {}),
    ...(query.orden === 'nuevos' ? {} : { orden: query.orden }),
    ...(query.pagina > 1 ? { pagina: String(query.pagina) } : {}),
  }
}

/** La misma búsqueda sin esos filtros, desde la primera página. */
export function tiktokUyQueryWithout(
  query: TiktokUyQuery,
  keys: readonly ('q' | TiktokUyFilterKey)[]
): TiktokUyQuery {
  const next = { ...query, pagina: 1 }
  for (const key of keys) next[key] = ''
  return next
}

export const tiktokUyChips = (
  query: TiktokUyQuery,
  facets: ListFacets<TiktokUyFilterKey>
): ListChip<TiktokUyFilterKey>[] => listChips(LIST_FILTERS, query, facets)

export interface TiktokUyResponse {
  items: (VideoItem & { id: string })[]
  matched: number
  page: number
  perPage: number
  facets: ListFacets<TiktokUyFilterKey>
  /** De la lista entera, sin los filtros. */
  total: number
  accounts: number
  sections: { key: string; total: number }[]
  unavailable: boolean
}

/** La página pedida. `null`: la base no contestó. */
export function tiktokUyList(
  clips: readonly VideoItem[] | null,
  query: TiktokUyQuery
): TiktokUyResponse {
  const all = clips ?? []
  const { found, facets } = searchList(all, LIST_FILTERS, query, clip =>
    [clip.title, clip.description, clip.channelName, clip.channelHandle, clip.page?.title].join(' ')
  )
  const newest = (a: VideoItem, b: VideoItem) => b.publishedAt.localeCompare(a.publishedAt)
  found.sort(
    query.orden === 'vistos' ? (a, b) => (b.views ?? 0) - (a.views ?? 0) || newest(a, b) : newest
  )
  const page = pageWithinResults(query.pagina, found.length, TIKTOK_UY_PER_PAGE)
  return {
    items: found
      .slice((page - 1) * TIKTOK_UY_PER_PAGE, page * TIKTOK_UY_PER_PAGE)
      .map(clip => ({ ...clip, id: clip.videoId })),
    matched: found.length,
    page,
    perPage: TIKTOK_UY_PER_PAGE,
    facets: facets(),
    total: all.length,
    accounts: new Set(all.map(clip => clip.channelKey)).size,
    sections: TIKTOK_UY_SECTIONS.map(({ key }) => ({
      key,
      total: all.filter(clip => clip.section === key).length,
    })).filter(({ total }) => total > 0),
    unavailable: !clips,
  }
}
