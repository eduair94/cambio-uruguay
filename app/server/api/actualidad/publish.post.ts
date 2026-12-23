// Publishes or corrects an article of /actualidad: `{ nota, update?, dryRun? }`. Not for people: the
// token derived from the admin token (server/utils/actualidad.ts) or a 404, like the other ingest
// routes. The errors come back as a list to fix, with a 422. CLI: scripts/actualidad/nota.mjs.
import {
  ACTUALIDAD_TOKEN_HEADER,
  actualidadTokenMatches,
  publishNota,
} from '../../utils/actualidad'

const MAX_BYTES = 200_000

export default defineEventHandler(async event => {
  const adminToken = String(useRuntimeConfig().apiAdminToken || '')
  if (!actualidadTokenMatches(adminToken, getRequestHeader(event, ACTUALIDAD_TOKEN_HEADER)))
    throw createError({ statusCode: 404 })
  setResponseHeader(event, 'cache-control', 'private, no-store')
  if (Number(getRequestHeader(event, 'content-length') || 0) > MAX_BYTES)
    throw createError({ statusCode: 413, statusMessage: 'post too large' })

  const body = (await readBody<Record<string, unknown>>(event)) ?? {}
  const result = await publishNota(
    {
      nota: body.nota,
      dryRun: body.dryRun === true,
      update: typeof body.update === 'string' ? body.update : undefined,
    },
    new Date()
  )
  if (!result.ok) setResponseStatus(event, 422)
  return result
})
