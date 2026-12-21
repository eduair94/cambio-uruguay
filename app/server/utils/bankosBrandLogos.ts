// Lectura de `bankosbrandlogos` (lo escribe el job del backend `currency-bankos-logos`): el logo de
// cada comercio de /descuentos-con-tarjeta-uruguay, copiado al bucket propio. Un mapa brandId → URL
// por proceso, con TTL de 30 min (el job corre una vez por día). Sin base, mapa vacío: la lista
// dibuja el ícono del rubro en lugar del logo.
import { connectDb } from './db'
import { BankosBrandLogoModel } from '../models/BankosBrandLogo'
import { ttlCached } from './ttlCache'
import { ownLogoUrl } from '../../utils/discountOffers'

async function loadLogos(): Promise<Map<string, string>> {
  await connectDb()
  const rows = await BankosBrandLogoModel.find({ status: 'ok' }, { brandId: 1, url: 1, _id: 0 })
    .lean()
    .maxTimeMS(8000)
  const map = new Map<string, string>()
  for (const row of rows as Array<{ brandId?: string; url?: string | null }>) {
    const url = ownLogoUrl(row.url)
    if (row.brandId && url) map.set(row.brandId, url)
  }
  return map
}

/** brandId → URL del logo propio. Nunca tira. */
export const getBrandLogoMap: () => Promise<ReadonlyMap<string, string>> = ttlCached(
  'bankos-brand-logos',
  loadLogos,
  () => new Map<string, string>()
)
