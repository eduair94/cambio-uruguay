// The TikTok demand queue that the backend job `currency-tiktok-demand` writes
// (docs/app/TIKTOK_DEMAND.md). PRIVATE, same reason as /api/search-demand: it is the content plan
// and says where the site does not reach. Owner accounts only, never cached at the edge.
import { TiktokDemandMetaModel } from '../../models/TiktokDemandMeta'
import { TiktokDemandQueueModel } from '../../models/TiktokDemandQueue'
import { connectDb } from '../../utils/db'
import { requireAdmin } from '../../utils/requireAdmin'

export default defineEventHandler(async event => {
  await requireAdmin(event)
  setResponseHeader(event, 'cache-control', 'private, no-store')

  await connectDb()
  const [queue, collector] = await Promise.all([
    TiktokDemandQueueModel.findOne({ key: 'tiktok_demand' }).select({ _id: 0, __v: 0 }).lean(),
    TiktokDemandMetaModel.findOne({ key: 'collector' })
      .select({ _id: 0, lastRunAt: 1, channels: 1, received: 1 })
      .lean(),
  ])
  return {
    queue: queue ?? null,
    collector: collector ?? null,
    hint: queue
      ? undefined
      : 'todavía no corrió `currency-tiktok-demand` (domingos 07:10 UTC, después de que la OMEN 15 envió videos)',
  }
})
