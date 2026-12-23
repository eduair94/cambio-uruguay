// The articles of /actualidad, newest first: `?tema=seguridad` keeps one topic, `?limit=` up to 100.
// Public and open to other sites (each item carries its sources): checkleaked.cc reads the security
// ones as one more headline of Uruguay. Without a database: `{ items: [], unavailable: true }`.
import { isNotaTopic, type NotaSummary } from '../../../utils/actualidad'
import { loadNotas, toSummary } from '../../utils/actualidad'

export default defineEventHandler(
  async (event): Promise<{ items: NotaSummary[]; unavailable: boolean }> => {
    const { tema, limit } = getQuery(event)
    if (tema !== undefined && !isNotaTopic(tema))
      throw createError({ statusCode: 400, statusMessage: 'No existe ese tema' })
    setResponseHeader(event, 'access-control-allow-origin', '*')
    try {
      const notas = await loadNotas({
        limit: Math.min(100, Math.max(1, Math.trunc(Number(limit)) || 50)),
        topic: tema,
      })
      setResponseHeader(
        event,
        'cache-control',
        'public, max-age=60, s-maxage=120, stale-while-revalidate=86400'
      )
      return { items: notas.map(toSummary), unavailable: false }
    } catch (error) {
      console.warn('[actualidad] Mongo no contestó:', (error as Error).message)
      setResponseHeader(event, 'cache-control', 'no-store')
      return { items: [], unavailable: true }
    }
  }
)
