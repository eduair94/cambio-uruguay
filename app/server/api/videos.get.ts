// Serves the shared YouTube and TikTok snapshot from the backend job `currency-videos`.
//
// Read-only and unauthenticated: /videos-de-economia-uruguay publishes all of it, and every row is
// already public (YouTube's channel feeds, TikTok's creator embeds). Nothing per-visitor. The one
// field left out is `tiktokRelated`, the job's own memory of which page each video matched.
//
// Cached for an hour at the edge: the writer runs at most hourly, so anything shorter only buys Mongo
// trips. A missing document returns null and the page renders its own empty state — a 500 here
// would turn "the job has not run yet" into a broken page, and the per-topic routes would 404 for
// a reason that has nothing to do with the topic.
import {
  VideosSnapshotModel,
  type VideoItem,
  type VideosSnapshotDoc,
} from '../models/VideosSnapshot'
import { connectDb } from '../utils/db'
import { ownPagesOf } from '../utils/videoPages'

/** Each video with its page of this site (/videos/<slug>). Without them the list is still whole. */
async function withOwnPages(platform: 'youtube' | 'tiktok', videos: VideoItem[]) {
  try {
    const pages = await ownPagesOf(
      platform,
      videos.map(video => video.videoId)
    )
    return videos.map(video => ({ ...video, page: pages.get(video.videoId) ?? null }))
  } catch (error) {
    console.warn('[videos] no se pudieron leer las páginas de los videos', error)
    return videos
  }
}

export default defineEventHandler(async event => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )

  try {
    await connectDb()
    const snapshot = await VideosSnapshotModel.findOne({ key: 'uy' })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0, tiktokRelated: 0 })
      .lean<VideosSnapshotDoc>()
    if (!snapshot) return null
    const [videos, tiktok] = await Promise.all([
      withOwnPages('youtube', snapshot.videos),
      withOwnPages('tiktok', snapshot.tiktok ?? []),
    ])
    return { ...snapshot, videos, tiktok }
  } catch {
    return null
  }
})
