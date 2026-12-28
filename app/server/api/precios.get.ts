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

    // Sin una de las dos lecturas se contesta 502, que no entra al caché: un catálogo vacío guardado
    // media hora decía de cada artículo que no existe, y una canasta vacía, que no había lectura.
    const read = (path: string) =>
      fetchBackend(timeout => $fetch<any>(`${base}${path}`, { timeout, retry: 0 }), {
        timeoutsMs: [4000, 8000],
      })
    const [catalogue, basket] = await Promise.all([
      read('/precios/articles'),
      read('/precios/basket'),
    ]).catch(() => {
      throw createError({ statusCode: 502, statusMessage: 'Sin respuesta del backend' })
    })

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
