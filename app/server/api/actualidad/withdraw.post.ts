// Takes an article of /actualidad off the site: `{ slug, reason }`. Same token as publishing.
import {
  ACTUALIDAD_TOKEN_HEADER,
  actualidadTokenMatches,
  withdrawNota,
} from '../../utils/actualidad'

export default defineEventHandler(async event => {
  const adminToken = String(useRuntimeConfig().apiAdminToken || '')
  if (!actualidadTokenMatches(adminToken, getRequestHeader(event, ACTUALIDAD_TOKEN_HEADER)))
    throw createError({ statusCode: 404 })
  setResponseHeader(event, 'cache-control', 'private, no-store')

  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  const slug = typeof body.slug === 'string' ? body.slug : ''
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
  if (!slug || !reason) {
    setResponseStatus(event, 422)
    return { ok: false, issues: ['hacen falta slug y reason'] }
  }
  if (await withdrawNota(slug, reason, new Date())) return { ok: true, action: 'withdrawn', slug }
  setResponseStatus(event, 404)
  return { ok: false, issues: [`no hay una nota publicada con el slug «${slug}»`] }
})
