// El catálogo de precios del SIPC más la canasta del día, unidos una sola vez
// acá en lugar de mandar dos pedidos a cada navegador.
//
// Anyone integrating should call the public API directly: `GET /precios/articles`
// y `GET /precios/basket`. Esta ruta es la de lectura del sitio, no una segunda
// API: por eso recorta la canasta (ver `preciosHubProjection.ts`).
import { fetchBackend } from '../utils/fetchAcrossRestart'
import { preciosHubPayload } from '../utils/preciosHubProjection'

export default defineCachedEventHandler(
  async () => {
    const base = useRuntimeConfig().apiBaseServer

    const [catalogue, basket] = await Promise.all([
      // Sin catálogo se contesta 502, que no entra al caché: un catálogo vacío guardado media hora
      // decía de cada artículo que no existe. El hub dibuja «sin datos» igual (`default: null`).
      fetchBackend(timeout => $fetch<any>(`${base}/precios/articles`, { timeout, retry: 0 }), {
        timeoutsMs: [4000, 8000],
      }).catch(() => {
        throw createError({ statusCode: 502, statusMessage: 'Sin respuesta del backend' })
      }),
      $fetch<any>(`${base}/precios/basket`, { timeout: 9000 }).catch(() => null),
    ])

    return preciosHubPayload(catalogue, basket)
  },
  {
    // El job corre una vez al día: media hora es corta al lado de eso y
    // suficiente para absorber un crawl.
    maxAge: 60 * 30,
    staleMaxAge: 60 * 60 * 6,
    name: 'precios',
    getKey: () => 'all',
  }
)
