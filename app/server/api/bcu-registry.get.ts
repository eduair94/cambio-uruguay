// Passthrough cacheado de GET /bcu-registry del API: el registro de casas de cambio y empresas de
// servicios financieros habilitadas por el Banco Central, con sus sucursales y el libro de cambios
// que el job lleva desde la primera lectura. Lo dibuja `/casas-de-cambio-habilitadas-bcu`.
//
// Media hora de caché, como la ruta del API: el BCU actualiza esas listas cada tanto y el job las
// relee una vez por día. Una respuesta vacía o con otra forma NO se guarda (`validate`): el próximo
// pedido vuelve a intentar en vez de heredar el hueco, y la página dice que todavía no hay lectura
// en lugar de publicar ceros.
import { emptyRegistry, isRegistryResponse, type RegistryResponse } from '../../utils/bcuRegistry'
import { correctRegistryPlaces } from '../../utils/branchLocality'

async function readRegistry(): Promise<RegistryResponse> {
  const base = useRuntimeConfig().apiBaseServer
  try {
    const res = await $fetch<unknown>(`${base}/bcu-registry`, { timeout: 12000 })
    return isRegistryResponse(res) ? correctRegistryPlaces(res) : emptyRegistry()
  } catch {
    return emptyRegistry()
  }
}

const cachedRegistry = defineCachedFunction(readRegistry, {
  name: 'bcu-registry',
  maxAge: 60 * 30,
  swr: true,
  staleMaxAge: 60 * 60 * 24,
  getKey: () => 'v2',
  validate: (entry: { value?: RegistryResponse }) => Boolean(entry.value?.updatedAt),
})

export default defineEventHandler(() => cachedRegistry())
