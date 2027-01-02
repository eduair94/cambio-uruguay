// Where the OMEN 15 posts the words of each video and the TikTok accounts it found
// (tiktok-mcp/src/texts.ts). Same token as /api/tiktok-demand/ingest; anything else is a 404. The text
// is private: `currency-video-pages` summarizes it and no page shows it.
import { TiktokAccountModel } from '../../models/TiktokAccount'
import { VideoTranscriptModel } from '../../models/VideoTranscript'
import { connectDb } from '../../utils/db'
import { ingestTokenMatches } from '../../utils/tiktokDemandIngest'
import { parseVideoTexts } from '../../utils/videoTexts'

const MAX_BYTES = 2 * 1024 * 1024

export default defineEventHandler(async event => {
  const adminToken = String(useRuntimeConfig().apiAdminToken || '')
  if (!ingestTokenMatches(adminToken, getRequestHeader(event, 'x-ingest-token')))
    throw createError({ statusCode: 404 })
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BYTES)
    throw createError({ statusCode: 413, statusMessage: 'post too large' })
  const parsed = parseVideoTexts(await readBody(event))
  if ('error' in parsed) throw createError({ statusCode: 400, statusMessage: parsed.error })

  await connectDb()
  const now = new Date()
  // A failed read never replaces words already stored.
  const stored = new Set(
    await VideoTranscriptModel.distinct('ref', {
      ref: { $in: parsed.texts.map(row => row.ref) },
      status: 'ok',
    })
  )
  const texts = parsed.texts.filter(row => row.status === 'ok' || !stored.has(row.ref))
  if (texts.length)
    await VideoTranscriptModel.bulkWrite(
      texts.map(({ ref, ...row }) => ({
        updateOne: {
          filter: { ref },
          update: {
            $set: { ...row, readAt: now },
            $inc: { tries: 1 },
            $setOnInsert: { summaryTries: 0, summaryWhy: '' },
          },
          upsert: true,
        },
      })),
      { ordered: false }
    )
  const found = parsed.accounts.length
    ? await TiktokAccountModel.bulkWrite(
        parsed.accounts.map(account => ({
          updateOne: {
            filter: { handle: account.handle },
            update: { $setOnInsert: { ...account, origin: 'busqueda' as const, nextReadAt: now } },
            upsert: true,
          },
        })),
        { ordered: false }
      )
    : null
  return { ok: true, texts: texts.length, accounts: found?.upsertedCount ?? 0 }
})
