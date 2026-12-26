import mongoose, { Schema, type Model } from 'mongoose'
import type { ClosedRubro } from '../../utils/closedListings'

/**
 * Las copias enteras de lo que dejó de ofrecerse, una colección por directorio y con la misma fila que
 * publicaba ese directorio más el bloque `closed`. Las escriben los jobs de cada catálogo y
 * `sync_closed_listings.ts` con el driver (classes/closedlistings/snapshots.ts: los nombres tienen que
 * ser los de allá), que también crea los índices. El app sólo lee.
 */
const COPIES: Readonly<Record<ClosedRubro, readonly [collection: string, key: string]>> = {
  computadoras: ['computerclosed', 'slug'],
  alquileres: ['rentalclosed', 'key'],
  viviendas: ['propertysaleclosed', 'key'],
  autos: ['carclosed', 'key'],
  motos: ['motoclosed', 'key'],
  equipar: ['equiparclosed', 'listingId'],
  movilidad: ['movilidadclosed', 'listingId'],
  cortadoras: ['cortacespedclosed', 'listingId'],
  repuestos: ['carpartclosed', 'listingId'],
}

/** El campo que identifica una fila, el mismo del directorio. */
export const closedCopyKey = (rubro: ClosedRubro): string => COPIES[rubro][1]

export function closedCopyModel(rubro: ClosedRubro): Model<any> {
  const [collection] = COPIES[rubro]
  const name = `ClosedCopy_${collection}`
  return (
    (mongoose.models[name] as Model<any>) ||
    mongoose.model<any>(
      name,
      new Schema({}, { strict: false, autoCreate: false, autoIndex: false }),
      collection
    )
  )
}
