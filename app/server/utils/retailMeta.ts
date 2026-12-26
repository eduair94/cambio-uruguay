import { EquiparMetaModel } from '../models/EquiparMeta'
import { MovilidadMetaModel } from '../models/MovilidadMeta'
import { MOVILIDAD_META_KEY } from '../../utils/movilidad'
import type { RetailProductosSource } from './retailProductos'

type Meta = { generatedAt?: string; usdUyu?: number } | null
const read = (meta: Meta) => ({
  generatedAt: meta?.generatedAt ?? null,
  usdUyu: meta?.usdUyu ?? null,
})
const FIELDS = { _id: 0, generatedAt: 1, usdUyu: 1 } as const

/** La fecha y la cotización de la última corrida de cada catálogo, para su lista y la de cerrados. */
export const equiparProductosMeta: RetailProductosSource['loadMeta'] = async () =>
  read(
    (await EquiparMetaModel.findOne({ key: 'equipar-casa-uruguay' }).select(FIELDS).lean()) as Meta
  )
export const movilidadProductosMeta: RetailProductosSource['loadMeta'] = async () =>
  read(
    (await MovilidadMetaModel.findOne({ key: MOVILIDAD_META_KEY }).select(FIELDS).lean()) as Meta
  )
