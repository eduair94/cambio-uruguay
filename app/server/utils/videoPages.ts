// Las páginas de los videos, las semanas y la lista de TikTok, leídas de la base.
//
// En dev, `VIDEO_PAGES_PREVIEW_FILE` apunta a un JSON `{ pages, weeks, clips }` con los documentos de las
// tres colecciones, para mirar las páginas sin base.
import { type TiktokClipDoc, TIKTOK_UY_MAX_AGE_DAYS, clipItem } from '../../utils/tiktokUy'
import {
  VIDEO_CARD_FIELDS,
  type VideoCardDoc,
  type VideoPageDoc,
  type VideoPageView,
  type VideoWeekLink,
  type VideoWeekRow,
  type VideoWeekView,
  type VideoWeeklyDoc,
  videoItem,
} from '../../utils/videoPages'
import { TiktokClipModel } from '../models/TiktokClip'
import { VideoPageModel } from '../models/VideoPage'
import type { VideoItem } from '../models/VideosSnapshot'
import { VideoWeeklyModel } from '../models/VideoWeekly'
import { connectDb } from './db'

const QUERY_MS = 5_000
/** Dos filas de videos anchos, o una de clips. */
const MORE_ROW = { youtube: 8, tiktok: 6 } as const
const WEEK_COVERS = 4

interface Preview {
  pages: VideoPageDoc[]
  weeks: VideoWeeklyDoc[]
  clips: TiktokClipDoc[]
}
async function readPreview(): Promise<Preview | null> {
  if (!import.meta.dev || !process.env.VIDEO_PAGES_PREVIEW_FILE) return null
  const { readFile } = await import('node:fs/promises')
  return JSON.parse(await readFile(process.env.VIDEO_PAGES_PREVIEW_FILE, 'utf8'))
}

const iso = (date: Date | string): string => new Date(date).toISOString()
const byNewest = (a: { publishedAt: string }, b: { publishedAt: string }) =>
  b.publishedAt.localeCompare(a.publishedAt)
const weekLink = ({ slug, week, title }: VideoWeekLink): VideoWeekLink => ({ slug, week, title })

/** Un video con su página; `null` si no existe o si su autor lo borró. */
export async function loadVideoPage(slug: string): Promise<VideoPageView | null> {
  const preview = await readPreview()
  if (!preview) await connectDb()
  const doc = preview
    ? preview.pages.find(page => page.slug === slug)
    : await VideoPageModel.findOne({ slug, goneAt: null }).maxTimeMS(QUERY_MS).lean<VideoPageDoc>()
  if (!doc) return null

  // Del mismo tema: la sección de un clip, o alguno de los temas del video. Sin tema, los del canal.
  const limit = MORE_ROW[doc.platform]
  const same = doc.section
    ? { section: doc.section }
    : doc.topics.length
      ? { topics: { $in: doc.topics }, platform: doc.platform }
      : { 'channel.key': doc.channel.key }
  const [more, week] = preview
    ? [
        preview.pages
          .filter(
            page =>
              page.slug !== slug &&
              page.platform === doc.platform &&
              (doc.section
                ? page.section === doc.section
                : page.topics.some(topic => doc.topics.includes(topic)))
          )
          .sort(byNewest),
        preview.weeks.find(item => item.videos.includes(slug)) ?? null,
      ]
    : await Promise.all([
        VideoPageModel.find({ ...same, slug: { $ne: slug }, goneAt: null, indexable: true })
          .sort({ publishedAt: -1 })
          .limit(limit)
          .select(VIDEO_CARD_FIELDS)
          .maxTimeMS(QUERY_MS)
          .lean<VideoCardDoc[]>(),
        VideoWeeklyModel.findOne({ videos: slug })
          .select('slug week title')
          .maxTimeMS(QUERY_MS)
          .lean<VideoWeekLink>(),
      ])
  // Un tema con pocos videos se completa con los últimos de la misma plataforma.
  const shown = [slug, ...more.map(page => page.slug)]
  const { platform: samePlatform } = doc
  const latest: VideoCardDoc[] =
    more.length >= limit
      ? []
      : preview
        ? preview.pages
            .filter(page => page.platform === samePlatform && !shown.includes(page.slug))
            .sort(byNewest)
        : await VideoPageModel.find({
            platform: samePlatform,
            slug: { $nin: shown },
            goneAt: null,
            indexable: true,
          })
            .sort({ publishedAt: -1 })
            .limit(limit - more.length)
            .select(VIDEO_CARD_FIELDS)
            .maxTimeMS(QUERY_MS)
            .lean<VideoCardDoc[]>()
  const { slug: own, platform, videoId, title, videoTitle, lead, kind, points, figures } = doc
  return {
    slug: own,
    platform,
    videoId,
    title,
    videoTitle,
    lead,
    kind,
    points,
    figures,
    url: doc.url,
    embedUrl: doc.embedUrl,
    thumbnail: doc.thumbnail,
    publishedAt: doc.publishedAt,
    durationSec: doc.durationSec,
    views: doc.views,
    channel: doc.channel,
    topics: doc.topics,
    section: doc.section,
    relatedPage: doc.relatedPage,
    indexable: doc.indexable,
    summarizedAt: iso(doc.summarizedAt),
    more: [...more, ...latest].slice(0, limit).map(videoItem),
    week: week && weekLink(week),
  }
}

/** Las tarjetas de unos videos, por dirección. Los borrados no están. */
async function cardsOf(
  slugs: readonly string[],
  preview: Preview | null
): Promise<Map<string, VideoItem>> {
  const docs: VideoCardDoc[] = preview
    ? preview.pages
    : await VideoPageModel.find({ slug: { $in: slugs }, goneAt: null })
        .select(VIDEO_CARD_FIELDS)
        .maxTimeMS(QUERY_MS)
        .lean<VideoCardDoc[]>()
  return new Map(docs.map(doc => [doc.slug, videoItem(doc)]))
}

/** Todas las semanas, de la más nueva a la más vieja. */
export async function loadVideoWeeks(): Promise<VideoWeekRow[]> {
  const preview = await readPreview()
  if (!preview) await connectDb()
  const weeks =
    preview?.weeks ??
    (await VideoWeeklyModel.find()
      .sort({ week: -1 })
      .select('slug week title lead videos')
      .maxTimeMS(QUERY_MS)
      .lean<VideoWeeklyDoc[]>())
  const cards = await cardsOf(
    weeks.flatMap(week => week.videos.slice(0, WEEK_COVERS)),
    preview
  )
  return weeks.map(week => ({
    ...weekLink(week),
    lead: week.lead,
    total: week.videos.length,
    covers: week.videos.slice(0, WEEK_COVERS).flatMap(slug => cards.get(slug)?.thumbnail || []),
  }))
}

export async function loadVideoWeek(slug: string): Promise<VideoWeekView | null> {
  const preview = await readPreview()
  if (!preview) await connectDb()
  const doc = preview
    ? preview.weeks.find(week => week.slug === slug)
    : await VideoWeeklyModel.findOne({ slug }).maxTimeMS(QUERY_MS).lean<VideoWeeklyDoc>()
  if (!doc) return null
  const neighbour = (side: '$lt' | '$gt') =>
    VideoWeeklyModel.findOne({ week: { [side]: doc.week } })
      .sort({ week: side === '$lt' ? -1 : 1 })
      .select('slug week title')
      .maxTimeMS(QUERY_MS)
      .lean<VideoWeekLink>()
  const [cards, previous, next] = await Promise.all([
    cardsOf(doc.videos, preview),
    preview ? null : neighbour('$lt'),
    preview ? null : neighbour('$gt'),
  ])
  const cited = new Set(doc.themes.flatMap(theme => theme.videos))
  const cardsFor = (slugs: readonly string[]) => slugs.flatMap(item => cards.get(item) ?? [])
  const rest = cardsFor(doc.videos.filter(item => !cited.has(item)))
  return {
    ...weekLink(doc),
    lead: doc.lead,
    createdAt: iso(doc.createdAt),
    themes: doc.themes.map(theme => ({
      heading: theme.heading,
      text: theme.text,
      videos: cardsFor(theme.videos),
    })),
    rest,
    total: rest.length + cardsFor([...cited]).length,
    previous: previous && weekLink(previous),
    next: next && weekLink(next),
  }
}

type OwnPage = NonNullable<VideoItem['page']>
/** La página propia de cada video que la tiene, por id. */
export async function ownPagesOf(
  platform: 'youtube' | 'tiktok',
  videoIds: readonly string[]
): Promise<Map<string, OwnPage>> {
  const docs = await VideoPageModel.find({
    ref: { $in: videoIds.map(id => `${platform === 'tiktok' ? 'tt' : 'yt'}-${id}`) },
    goneAt: null,
  })
    .select('videoId slug title lead')
    .maxTimeMS(QUERY_MS)
    .lean<(OwnPage & { videoId: string })[]>()
  return new Map(docs.map(({ videoId, slug, title, lead }) => [videoId, { slug, title, lead }]))
}

const MEMO_MS = 5 * 60_000
let clipsMemo: { clips: VideoItem[]; at: number } | null = null

/** Los clips publicados, en memoria unos minutos: cada filtro de la lista es un pedido. */
export async function loadTiktokClips(): Promise<VideoItem[] | null> {
  if (clipsMemo && Date.now() - clipsMemo.at < MEMO_MS) return clipsMemo.clips
  try {
    const preview = await readPreview()
    let clips: VideoItem[]
    if (preview) {
      const own = new Map(
        preview.pages.map(({ videoId, slug, title, lead }) => [videoId, { slug, title, lead }])
      )
      clips = preview.clips.map(clip => clipItem(clip, own.get(clip.videoId)))
    } else {
      await connectDb()
      const since = new Date(Date.now() - TIKTOK_UY_MAX_AGE_DAYS * 86_400_000)
      const docs = await TiktokClipModel.find({
        ok: true,
        goneAt: null,
        publishedAt: { $gte: since },
      })
        .select(
          'videoId handle name title caption about section thumbnail publishedAt views relatedPage'
        )
        .maxTimeMS(QUERY_MS)
        .lean<TiktokClipDoc[]>()
      const own = await ownPagesOf(
        'tiktok',
        docs.map(doc => doc.videoId)
      )
      clips = docs.map(doc => clipItem(doc, own.get(doc.videoId)))
    }
    clipsMemo = { clips, at: Date.now() }
    return clips
  } catch (error) {
    console.warn('[videos] no se pudo leer la lista de TikTok', error)
    return clipsMemo?.clips ?? null
  }
}
