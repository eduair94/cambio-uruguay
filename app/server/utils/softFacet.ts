import { transientMongoFailure } from './propertyInsightCache'

/**
 * Una faceta del directorio de avisos que puede volver vacía en vez de tumbar la página.
 *
 * `/api/equipar/productos` y `/api/movilidad/productos` (`retailProductos.ts`) corren en paralelo
 * el conteo, la página de filas y hasta nueve agregaciones de facetas, cada una con su
 * `maxTimeMS`. Sentry CAMBIO-URUGUAY-BACKEND-C (14 días al 2/12/2026): 20 de 44 eventos
 * `MaxTimeMSExpired` eran de esa ruta, con el `mongod` compartido trabado unos segundos — una sola
 * faceta que se pasaba del tope convertía la respuesta entera en un 503 y el lector se quedaba sin
 * avisos por un número del panel de filtros.
 *
 * Sólo una falla TRANSITORIA (`transientMongoFailure`: código 50 o red con Mongo) se degrada; un
 * error de la consulta misma sigue saliendo como 503 y se reporta. El conteo y la página de filas
 * NO pasan por acá: sin ellos no hay respuesta que dar.
 */
export interface SoftFacetResult<T> {
  value: T
  degraded: boolean
}

export async function softFacet<T>(work: PromiseLike<T>, empty: T): Promise<SoftFacetResult<T>> {
  try {
    return { value: await work, degraded: false }
  } catch (error) {
    if (!transientMongoFailure(error)) throw error
    return { value: empty, degraded: true }
  }
}

/**
 * Las facetas de UNA respuesta: `soft` devuelve el valor directo y `degraded()` dice, al final, si
 * alguna volvió vacía por una falla. Quien lo use no puede dejar esa respuesta en la caché.
 */
export function softFacetPanel() {
  let anyDegraded = false
  return {
    async soft<T>(work: PromiseLike<T>, empty: T): Promise<T> {
      const { value, degraded } = await softFacet(work, empty)
      anyDegraded ||= degraded
      return value
    },
    degraded: () => anyDegraded,
  }
}
