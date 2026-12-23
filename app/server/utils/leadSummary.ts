// Los conteos que muestran los directorios al enlazar las mesas de contactos («1.240 teléfonos de
// inmobiliarias de Montevideo, 85 nuevos esta semana»). NUNCA un teléfono: la respuesta es pública
// y se cachea. Una sola agregación por filtro, sobre la MISMA tubería que la tabla, así el número
// del enlace es el que el lector encuentra al llegar. Ver docs/app/PROPERTY_LEADS.md, «Enlaces».
import type { LeadSummary, LeadVertical } from '../../utils/propertyLeads'
import { whatsappStages } from './leadWhatsapp'

/** Qué filtros acepta el resumen: los que tienen sentido como contexto de una página. */
export const SUMMARY_FILTER_KEYS: Record<LeadVertical, readonly string[]> = {
  viviendas: ['operation', 'department', 'agency'],
  autos: ['brand', 'department', 'agency', 'sellerType'],
  productos: ['category', 'department'],
}

export const SUMMARY_RECENT_DAYS = 7

/**
 * De la tubería de la mesa (la que termina en `$facet: {rows, total}`) a una de conteos: saca el
 * `$facet` de la tabla, cruza WhatsApp y cuenta tres cosas en una pasada.
 */
export function summaryPipeline(
  tablePipeline: Record<string, unknown>[],
  now = Date.now()
): Record<string, unknown>[] {
  const last = tablePipeline.at(-1)
  if (!last || !('$facet' in last)) throw new Error('la tubería de la mesa no termina en $facet')
  const since = new Date(now - SUMMARY_RECENT_DAYS * 86_400_000).toISOString()
  return [
    ...tablePipeline.slice(0, -1),
    ...whatsappStages(),
    {
      $facet: {
        total: [{ $count: 'n' }],
        recent: [{ $match: { observedAt: { $gte: since } } }, { $count: 'n' }],
        whatsapp: [{ $match: { whatsapp: true } }, { $count: 'n' }],
      },
    },
  ]
}

type FacetCount = { n: number }[] | undefined
export function readSummary(
  vertical: LeadVertical,
  result: { total?: FacetCount; recent?: FacetCount; whatsapp?: FacetCount } | undefined,
  now = Date.now()
): LeadSummary {
  return {
    vertical,
    total: result?.total?.[0]?.n ?? 0,
    recent: result?.recent?.[0]?.n ?? 0,
    whatsapp: result?.whatsapp?.[0]?.n ?? 0,
    generatedAt: new Date(now).toISOString(),
  }
}

/** Sólo las claves del resumen, recortadas: la clave de caché y la consulta salen de acá. */
export function summaryFilters(
  vertical: LeadVertical,
  raw: Record<string, unknown>
): Record<string, string> {
  const filters: Record<string, string> = {}
  for (const key of SUMMARY_FILTER_KEYS[vertical]) {
    const value = raw[key]
    if (typeof value === 'string' && value.trim()) filters[key] = value.trim().slice(0, 120)
  }
  return filters
}

/** Caché del proceso: 30 min por filtro y a lo sumo 400 filtros (las fichas de inmobiliaria). */
export const SUMMARY_TTL_MS = 30 * 60_000
const SUMMARY_MAX = 400
const cache = new Map<string, { at: number; value: Promise<LeadSummary> }>()

export function cachedSummary(
  key: string,
  compute: () => Promise<LeadSummary>,
  now = Date.now()
): Promise<LeadSummary> {
  const hit = cache.get(key)
  if (hit && now - hit.at < SUMMARY_TTL_MS) return hit.value
  if (cache.size >= SUMMARY_MAX) {
    for (const [k, v] of cache) if (now - v.at >= SUMMARY_TTL_MS) cache.delete(k)
    if (cache.size >= SUMMARY_MAX) cache.delete(cache.keys().next().value as string)
  }
  const value = compute()
  cache.set(key, { at: now, value })
  // Un error no se queda 30 minutos en la caché: el siguiente pedido vuelve a intentar.
  value.catch(() => cache.delete(key))
  return value
}
