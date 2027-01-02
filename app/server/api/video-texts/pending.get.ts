// The videos whose words the OMEN 15 still has to read (tiktok-mcp/src/texts.ts, every hour). Same
// token as /api/tiktok-demand/ingest; anything else is a 404. Ver docs/app/VIDEO_PAGINAS.md.
import { TIKTOK_UY_MAX_AGE_DAYS } from '../../../utils/tiktokUy'
import { TiktokClipModel } from '../../models/TiktokClip'
import { VideosSnapshotModel, type VideosSnapshotDoc } from '../../models/VideosSnapshot'
import { VideoTranscriptModel } from '../../models/VideoTranscript'
import { connectDb } from '../../utils/db'
import { ingestTokenMatches } from '../../utils/tiktokDemandIngest'
import { PENDING_LIMITS, pendingVideos, type KnownText } from '../../utils/videoTexts'

export default defineEventHandler(async event => {
  const adminToken = String(useRuntimeConfig().apiAdminToken || '')
  if (!ingestTokenMatches(adminToken, getRequestHeader(event, 'x-ingest-token')))
    throw createError({ statusCode: 404 })
  setResponseHeader(event, 'cache-control', 'private, no-store')

  await connectDb()
  const since = new Date(Date.now() - TIKTOK_UY_MAX_AGE_DAYS * 86_400_000)
  const [snapshot, clips] = await Promise.all([
    VideosSnapshotModel.findOne({ key: 'uy' })
      .select('videos.videoId videos.publishedAt videos.channelCountry')
      .lean<Pick<VideosSnapshotDoc, 'videos'>>(),
    TiktokClipModel.find({ ok: true, goneAt: null, publishedAt: { $gte: since } })
      .select('videoId handle publishedAt')
      .lean<{ videoId: string; handle: string; publishedAt: Date }[]>(),
  ])
  const youtube = (snapshot?.videos ?? []).map(video => ({
    ref: `yt-${video.videoId}`,
    videoId: video.videoId,
    publishedAt: video.publishedAt,
    uruguayan: video.channelCountry === 'UY',
  }))
  const tiktok = clips.map(clip => ({
    ref: `tt-${clip.videoId}`,
    id: clip.videoId,
    url: `https://www.tiktok.com/@${clip.handle}/video/${clip.videoId}`,
    publishedAt: clip.publishedAt.toISOString(),
    uruguayan: true,
  }))
  const known = await VideoTranscriptModel.find({
    ref: { $in: [...youtube, ...tiktok].map(video => video.ref) },
  })
    .select({ _id: 0, ref: 1, status: 1, tries: 1, readAt: 1 })
    .lean<KnownText[]>()
  const now = new Date()
  return {
    youtube: pendingVideos(youtube, known, PENDING_LIMITS.youtube, now).map(row => row.videoId),
    tiktok: pendingVideos(tiktok, known, PENDING_LIMITS.tiktok, now).map(({ id, url }) => ({
      id,
      url,
    })),
  }
})
