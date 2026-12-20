// GET /api/bankos/addresses?ids=damen-001,kingui-11r6vyukpkxaz
//
// La calle de cada fila de la lista de /descuentos-con-tarjeta-uruguay. El catálogo del mapa trae
// sólo el punto, así que tres locales de la misma marca salían como tres filas idénticas («Damen»,
// «Damen», «Damen», el 20/12/2026) y no había forma de saber cuál era el de la vuelta sin abrir
// cada uno. La página pide las filas que muestra, de a tanda (60), nunca el catálogo entero.
//
// Nunca hace esperar a Google: un local de Tengui ya trae su dirección; uno de Bankos usa la que
// guardó la página de ese local (`bankoslocationaddresses`) y, si no hay, se completan unas pocas
// DESPUÉS de contestar, igual que la página de una marca.
import { getDiscountCatalog } from '../../utils/bankos'
import { bankosCatalogIndex } from '../../utils/bankosCatalogIndex'
import {
  cachedBankosAddresses,
  fillBankosAddresses,
  type BankosAddressPoint,
} from '../../utils/bankosLocationAddress'
import { BANKOS_LOCATION_ID_RE, shortAddress } from '../../../utils/bankosBrandDetail'

/** Una tanda de la lista. Más que esto no lo pide la página. */
const BANKOS_ADDRESSES_MAX_IDS = 60

export interface BankosAddressesResponse {
  /** id de local → calle aproximada. Un id sin dirección conocida no aparece. */
  addresses: Record<string, string>
}

export default defineEventHandler(async (event): Promise<BankosAddressesResponse> => {
  const raw = String(getQuery(event).ids ?? '')
  const ids = [...new Set(raw.split(','))]
    .map(id => id.trim())
    .filter(id => BANKOS_LOCATION_ID_RE.test(id))
    .slice(0, BANKOS_ADDRESSES_MAX_IDS)
  if (!ids.length) return { addresses: {} }

  const { catalog, bankosData } = await getDiscountCatalog()
  const index = bankosCatalogIndex(catalog.data, bankosData)

  const addresses: Record<string, string> = {}
  const fromBankos: BankosAddressPoint[] = []
  for (const id of ids) {
    const point = index.pointById.get(id)
    if (!point) continue
    if (point.source === 'kingui') {
      const text = shortAddress(point.sourceAddress)
      if (text) addresses[id] = text
    } else {
      fromBankos.push({ locationId: id, lat: point.lat, lng: point.lng })
    }
  }

  if (fromBankos.length) {
    const known = await cachedBankosAddresses(fromBankos)
    for (const p of fromBankos) {
      const hit = known.get(p.locationId)
      if (hit?.status === 'ok' && hit.address) addresses[p.locationId] = hit.address
    }
    // Sin await a propósito: la próxima visita ya las tiene.
    if (known.size < fromBankos.length)
      void fillBankosAddresses(fromBankos, known).catch(() => undefined)
  }

  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')
  return { addresses }
})
