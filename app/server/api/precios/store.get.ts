// Un local del SIPC: sus precios contra la mediana del país, su nivel y los
// vecinos de cadena y departamento. La lógica vive en el backend
// (`classes/precios/storePage.ts`); acá se valida el id y se recorta con
// `preciosStorePayload` para no mandar al HTML lo que la página no dibuja.
import { preciosStorePayload } from '../../utils/preciosStoreProjection'
import { fetchBackend } from '../../utils/fetchAcrossRestart'

export default defineCachedEventHandler(
  async event => {
    const id = Number(getQuery(event).id)
    if (!Number.isInteger(id) || id < 1 || id > 999999) {
      throw createError({ statusCode: 400, statusMessage: 'id inválido' })
    }
    const base = useRuntimeConfig().apiBaseServer
    // Un backend caído no es un local inexistente: se contesta 502, que no entra al caché, en vez
    // de un payload vacío que la página leería como 404 durante media hora.
    const detail = await fetchBackend(
      timeout => $fetch<any>(`${base}/precios/store/${id}`, { timeout, retry: 0 }),
      { timeoutsMs: [4000, 8000] }
    ).catch(() => {
      throw createError({ statusCode: 502, statusMessage: 'Sin respuesta del backend' })
    })
    return preciosStorePayload(detail)
  },
  {
    maxAge: 60 * 30,
    staleMaxAge: 60 * 60 * 6,
    name: 'precios-store',
    getKey: event => String(getQuery(event).id ?? 'none'),
  }
)
