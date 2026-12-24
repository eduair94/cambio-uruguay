import { transientMongoFailure } from './propertyInsightCache'

/**
 * La última respuesta buena de una consulta, para cuando la base no contesta a tiempo.
 *
 * Sentry CAMBIO-URUGUAY-BACKEND-12 (24/12/2026 12:21 UTC): con el disco del servidor trabado unos
 * segundos, el conteo o la página de avisos de `/api/cars` se pasó de sus 10 s y el directorio
 * entero salió como 503. Las facetas ya se degradan (`softFacet`); el conteo y las filas no pueden
 * volver vacíos, pero sí volver como estaban hace un rato.
 *
 * Sólo una falla TRANSITORIA (`transientMongoFailure`) usa la copia; un error de la consulta misma
 * sale igual y se reporta. Sin copia se intenta una vez más, y si tampoco contesta, la falla sale.
 */
const MAX_AGE_MS = 6 * 60 * 60_000
const MAX_ENTRIES = 200

export interface LastGoodResult<T> {
  value: T
  /** `true` si es la copia guardada: quien responde no puede dejarla en la caché. */
  stale: boolean
}

export function createLastGood<T>({ maxAgeMs = MAX_AGE_MS, maxEntries = MAX_ENTRIES } = {}) {
  const copies = new Map<string, { at: number; value: T }>()

  function keep(key: string, value: T): void {
    // Borrar antes de escribir la deja última: la que sale por el tope es la menos pedida.
    copies.delete(key)
    copies.set(key, { at: Date.now(), value })
    if (copies.size > maxEntries) copies.delete(copies.keys().next().value!)
  }

  return async function lastGood(key: string, load: () => Promise<T>): Promise<LastGoodResult<T>> {
    let value: T
    try {
      value = await load()
    } catch (error) {
      if (!transientMongoFailure(error)) throw error
      const copy = copies.get(key)
      if (copy && Date.now() - copy.at <= maxAgeMs) return { value: copy.value, stale: true }
      value = await load()
    }
    keep(key, value)
    return { value, stale: false }
  }
}
