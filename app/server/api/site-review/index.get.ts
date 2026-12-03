// The detailed reviews of /opinion-detallada, newest first, for the owner (requireAdmin: texts and
// e-mails are private). Paginated (`?page=1&limit=50`); never the screenshots' bytes, only their
// ids — each one is served by /api/site-review/shot/:id.
import { connectDb } from '../../utils/db'
import { requireAdmin } from '../../utils/requireAdmin'
import { SiteReviewModel } from '../../models/SiteReview'

const MAX_LIMIT = 100

export default defineEventHandler(async event => {
  await requireAdmin(event)
  setResponseHeaders(event, { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' })
  const query = getQuery(event)
  const page = Math.max(1, Math.floor(Number(query.page) || 1))
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(query.limit) || 50)))
  await connectDb()
  const [total, rows] = await Promise.all([
    SiteReviewModel.countDocuments({}),
    SiteReviewModel.find({})
      .select('+email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])
  return {
    page,
    limit,
    total,
    reviews: rows.map(row => ({
      id: String(row._id),
      createdAt: row.createdAt,
      source: row.source,
      surveyVersion: row.surveyVersion,
      section: row.section,
      page: row.page,
      device: row.device,
      browser: row.browser,
      answers: row.answers ?? {},
      texts: row.texts ?? {},
      email: row.email ?? null,
      contactOk: !!row.contactOk,
      userAgent: row.userAgent ?? null,
      shots: (row.shotIds ?? []).map(id => `/api/site-review/shot/${String(id)}`),
      shotsDropped: row.shotsDropped ?? 0,
    })),
  }
})
