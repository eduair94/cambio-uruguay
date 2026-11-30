// Manual / cron trigger to generate today's posts. Idempotent: only generates
// the categories that don't yet have today's post (so repeated calls are cheap
// and won't re-spend AI). Gated by the shared NUXT_BLOG_GENERATE_TOKEN (header
// `x-blog-token` or `authorization: Bearer`), read through runtimeConfig: a raw
// process.env read is empty under pm2 in this app, so the old gate was never on
// in production. Unset token -> 503 (requireSharedToken fails closed).
import { ensureTodayPosts } from '../../utils/blog'
import { requireSharedToken } from '../../utils/requireSharedToken'

export default defineEventHandler(async event => {
  requireSharedToken(event, useRuntimeConfig().blogGenerateToken, 'x-blog-token')

  const created = await ensureTodayPosts()
  return { ok: true, created }
})
