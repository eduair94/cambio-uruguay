import {
  carPartsClosedRaw,
  carPartsListMatch,
  carPartsNormalizeQuery,
} from '../../utils/carPartsDirectory'
import { normalizeCarsQuery } from '../../utils/cars'
import type { ClosedPageKey } from '../../utils/closedPages'
import {
  COMPUTER_FRESH_DAYS_FALLBACK,
  computerMatch,
  computerNormalizeQuery,
} from '../../utils/computadoras'
import {
  CORTACESPED_FRESH_DAYS_FALLBACK,
  cortacespedListMatch,
  cortacespedNormalizeQuery,
} from '../../utils/cortacesped'
import { equiparProductosNormalize } from '../../utils/equiparProductos'
import { MOTO_FRESH_DAYS_FALLBACK, motoNormalizeQuery } from '../../utils/motos'
import { carsListMatch } from './carsSearch'
import { normalizePropertySalesQuery } from '../../utils/propertySales'
import { propertySalesClosedMatch, propertySalesClosedRaw } from '../../utils/propertySalesQuery'
import { closedRentalMatch } from './closedRentals'
import { equiparProductosMatch } from './equiparProductos'
import { readPropertySalesMeta } from './propertySales'
import { motosListMatch } from './motosList'

type Raw = Record<string, unknown>
/** La ventana de lo publicado no filtra las copias: `closedDirectory` la saca. */
const CARS_FRESH_DAYS = 4
const today = () => new Date().toISOString().slice(0, 10)
const movilidad = (raw: Raw) =>
  equiparProductosMatch(equiparProductosNormalize(raw, 'movilidad'), '')

/**
 * La consulta de cada directorio con los filtros de `raw`, para su página de lo que ya no se ofrece y
 * para el índice, que así cuentan lo mismo. Lo que exige seguir publicado lo saca `closedDirectory`.
 */
export const CLOSED_MATCH = {
  monopatines: raw => movilidad({ ...raw, categoria: 'monopatin-electrico' }),
  bicicletas: raw => movilidad({ ...raw, categoria: 'bicicleta-electrica' }),
  equipar: raw => equiparProductosMatch(equiparProductosNormalize(raw, 'equipar'), ''),
  cortadoras: raw =>
    cortacespedListMatch(cortacespedNormalizeQuery(raw), today(), CORTACESPED_FRESH_DAYS_FALLBACK),
  computadoras: raw =>
    computerMatch(computerNormalizeQuery(raw), today(), COMPUTER_FRESH_DAYS_FALLBACK),
  // En las copias sólo hay usados.
  autos: raw =>
    carsListMatch(normalizeCarsQuery({ ...raw, estado: '' }), new Date(), CARS_FRESH_DAYS),
  motos: raw => motosListMatch(motoNormalizeQuery(raw), today(), MOTO_FRESH_DAYS_FALLBACK),
  repuestos: raw => carPartsListMatch(carPartsNormalizeQuery(carPartsClosedRaw(raw)), today()),
  alquileres: closedRentalMatch,
  viviendas: async raw => {
    const { value: meta } = await readPropertySalesMeta()
    const query = normalizePropertySalesQuery(propertySalesClosedRaw(raw))
    return propertySalesClosedMatch(query, meta?.usdUyu || 0)
  },
} as Record<ClosedPageKey, (raw: Raw) => Record<string, unknown> | Promise<Record<string, unknown>>>
