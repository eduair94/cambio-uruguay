// Qué páginas de LOCAL de /descuentos-con-tarjeta-uruguay van al sitemap.
//
// La regla no vive acá: es `locationPageIndexable` + `resolveLocationAddress` de
// utils/bankosSeo.ts, las MISMAS dos funciones con las que la página decide su `robots`. Este
// módulo sólo junta los datos que la página tiene a mano en cada pedido, pero para todos los
// locales a la vez: el catálogo (marca con emisores), las fichas aceptadas (`bankosbrandinfos`
// con `status: ok`) y las direcciones ya calculadas (`bankoslocationaddresses`). Nunca geocodifica:
// un local entra al sitemap después de que alguien abrió su página y su dirección quedó guardada.
//
// Lanza si la base no contesta: el sitemap lo marca incompleto en vez de publicar una lista vacía.
import { connectDb } from './db'
import { BankosBrandInfoModel } from '../models/BankosBrandInfo'
import { bankosCatalogIndex, offersAtLocation } from './bankosCatalogIndex'
import { cachedBankosAddresses } from './bankosLocationAddress'
import { locationPageIndexable, resolveLocationAddress } from '../../utils/bankosSeo'

const DB_TIMEOUT_MS = 8000

const str = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null

/**
 * Los ids de local cuya página es indexable, en el orden del catálogo.
 *
 * Sale del catálogo COMPLETO, que es el que lee la página, y no de Bankos solo: el contraste con la
 * ficha oficial de cada emisor saca locales que Bankos sigue publicando, y el sitemap declaraba diez
 * que contestaban 404 (29/12/2026). Los de la segunda fuente los descarta `locationPageIndexable`.
 *
 * @param catalogData el catálogo que muestra la página (`getDiscountCatalog().catalog.data`).
 * @param bankosData  Bankos solo (`getDiscountCatalog().bankosData`).
 */
export async function loadIndexableBankosLocationIds(
  catalogData: object,
  bankosData: object
): Promise<string[]> {
  const index = bankosCatalogIndex(catalogData, bankosData)
  await connectDb()
  const docs = await BankosBrandInfoModel.find(
    { status: 'ok' },
    { _id: 0, brandId: 1, summary: 1, address: 1 }
  )
    .lean()
    .maxTimeMS(DB_TIMEOUT_MS)
  const infoByBrand = new Map<string, { summary: string; address: string | null }>()
  for (const doc of docs as Array<{ brandId?: string; summary?: unknown; address?: unknown }>) {
    const summary = str(doc.summary)
    if (doc.brandId && summary) infoByBrand.set(doc.brandId, { summary, address: str(doc.address) })
  }

  // Sólo locales que la ruta /api/bankos/location/<id> contesta (algún emisor descuenta AHÍ) y cuya
  // marca tiene ficha: los demás no pueden ser indexables y no vale la pena leer su dirección.
  const candidates = index.points.filter(
    p => infoByBrand.has(p.brandId) && offersAtLocation(index, p.brandId, p.locationId).length > 0
  )
  if (!candidates.length) return []
  const stored = await cachedBankosAddresses(candidates, {
    timeoutMs: DB_TIMEOUT_MS,
    strict: true,
  })

  return candidates
    .filter(p => {
      const info = infoByBrand.get(p.brandId)!
      const hit = stored.get(p.locationId)
      const address = resolveLocationAddress({
        brandLocations: index.rowByBrand.get(p.brandId)!.locations,
        brandAddress: info.address,
        geocodedAddress: hit?.status === 'ok' ? hit.address : null,
      })
      return locationPageIndexable({ brandSummary: info.summary, address, source: p.source })
    })
    .map(p => p.locationId)
}
