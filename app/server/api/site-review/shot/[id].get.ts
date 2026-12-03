// One screenshot of a detailed review, for the owner only (requireAdmin). The type served is the
// one stored after the bytes were validated (server/utils/reviewShots.ts), with `nosniff` so the
// browser never guesses another, and nothing is cached: these are pictures of someone's screen.
import { isValidObjectId } from 'mongoose'
import { connectDb } from '../../../utils/db'
import { requireAdmin } from '../../../utils/requireAdmin'
import { SiteReviewShotModel } from '../../../models/SiteReviewShot'

const SERVED = new Set(['image/png', 'image/jpeg', 'image/webp'])

export default defineEventHandler(async event => {
  await requireAdmin(event)
  setResponseHeaders(event, {
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex',
    'x-content-type-options': 'nosniff',
  })
  const id = getRouterParam(event, 'id') ?? ''
  if (!isValidObjectId(id) || !/^[a-f\d]{24}$/i.test(id)) throw createError({ statusCode: 404 })
  await connectDb()
  const shot = await SiteReviewShotModel.findById(id, { mime: 1, data: 1 }).maxTimeMS(5000).lean()
  if (!shot || !SERVED.has(shot.mime)) throw createError({ statusCode: 404 })
  setResponseHeaders(event, {
    'content-type': shot.mime,
    'content-disposition': 'inline',
  })
  const bytes = shot.data as unknown as { buffer?: ArrayBuffer } | Buffer
  return Buffer.isBuffer(bytes) ? bytes : Buffer.from((bytes as { buffer: ArrayBuffer }).buffer)
})
