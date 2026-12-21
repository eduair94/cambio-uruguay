import { getDiscountCatalog } from '../utils/bankos'
import { bankosCatalogIndex } from '../utils/bankosCatalogIndex'
import { staleLocalCandidate, staleLocalRedirect } from '../utils/bankosStaleLocal'
import { rawRequestPath } from '../utils/rawRequestPath'

// 301 de la página de un local que salió del catálogo a la página de su marca
// (server/utils/bankosStaleLocal.ts). Sólo toca las rutas /local/<marca>-<número>: el resto del
// tráfico sale en la primera comparación. Un catálogo que no responde deja pasar la petición: la
// página decide como siempre.
export default defineEventHandler(async event => {
  const method = event.method
  if (method !== 'GET' && method !== 'HEAD') return

  const raw = rawRequestPath(event)
  const queryAt = raw.indexOf('?')
  const path = queryAt === -1 ? raw : raw.slice(0, queryAt)
  if (!path.includes('/local/') || !staleLocalCandidate(path)) return

  try {
    const { catalog, bankosData } = await getDiscountCatalog()
    const index = bankosCatalogIndex(catalog.data, bankosData)
    const target = staleLocalRedirect(path, {
      hasLocation: id => index.pointById.has(id),
      brandSlug: brandId =>
        index.rowByBrand.get(brandId)?.offers.length
          ? (index.slugByBrand.get(brandId) ?? null)
          : null,
    })
    if (target) return sendRedirect(event, target, 301)
  } catch {
    // Catálogo caído: la página contesta lo que corresponda.
  }
})
