// Where the OMEN 15's TikTok collector posts what it read (tiktok-mcp/src/collect.ts,
// docs/app/TIKTOK_DEMAND.md). Not for people: `x-ingest-token` must be the token derived from the
// admin token (utils/tiktokDemandIngest.ts); anything else is a 404, like the auto-translate route.
//
// A video is upserted by id. A post without `transcript` is a stats refresh and keeps the stored
// transcript; `analysis`, which the backend job writes, is never touched here.
import { TiktokDemandMetaModel } from '../../models/TiktokDemandMeta'
import { TiktokDemandVideoModel } from '../../models/TiktokDemandVideo'
import { connectDb } from '../../utils/db'
import { ingestTokenMatches, parseIngest } from '../../utils/tiktokDemandIngest'

const MAX_BYTES = 4 * 1024 * 1024

export default defineEventHandler(async event => {
  const adminToken = String(useRuntimeConfig().apiAdminToken || '')
  if (!ingestTokenMatches(adminToken, getRequestHeader(event, 'x-ingest-token'))) {
    throw createError({ statusCode: 404 })
  }
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'post too large' })
  }
  const parsed = parseIngest(await readBody(event))
  if ('error' in parsed) throw createError({ statusCode: 400, statusMessage: parsed.error })
  const { payload } = parsed

  await connectDb()
  const now = new Date()
  if (payload.videos.length) {
    await TiktokDemandVideoModel.bulkWrite(
      payload.videos.map(video => ({
        updateOne: {
          filter: { videoId: video.videoId },
          update: { $set: { ...video, readAt: now }, $setOnInsert: { firstSeenAt: now } },
          upsert: true,
        },
      })),
      { ordered: false }
    )
  }
  // The collector posts in batches; the one carrying `channels` closes its run.
  if (payload.channels.length) {
    await TiktokDemandMetaModel.updateOne(
      { key: 'collector' },
      {
        $set: { lastRunAt: now, host: payload.host, channels: payload.channels },
        $inc: { received: payload.videos.length },
      },
      { upsert: true }
    )
  }
  return { ok: true, stored: payload.videos.length }
})
