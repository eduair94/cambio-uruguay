// El texto del vendedor de UN aviso. `advertdescriptions` la escribe el backend, ya sin teléfonos,
// correos ni enlaces (classes/advertdescriptions); ventas, terrenos, depósitos y alquileres lo llevan
// en su propia fila pública.
import mongoose from 'mongoose'
import { advertDescriptionId } from '../../utils/advertDescription'
import { LandCatalogModel } from '../models/LandCatalog'
import { PropertySaleCatalogModel } from '../models/PropertySaleCatalog'
import { RentalListingModel } from '../models/RentalListing'

type Row = Record<string, unknown>
const textOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null

const find = async (
  collection: string,
  filter: Row,
  field: string,
  maxTimeMS: number
): Promise<string | null> => {
  const row = await mongoose.connection.db
    ?.collection(collection)
    .findOne(filter, { projection: { _id: 0, [field]: 1 }, maxTimeMS })
  return textOf(row?.[field])
}

/** El de un aviso de autos, motos, computadoras o productos. Tira si la base no contesta. */
export const readAdvertDescription = (key: string, maxTimeMS: number): Promise<string | null> =>
  find('advertdescriptions', { id: advertDescriptionId(key) }, 'text', maxTimeMS)

/** Para mandarlo con su ficha: una lectura lenta nunca esconde el aviso, ni uno retirado su texto. */
export async function descriptionForFicha(row: {
  key: string
  closed?: { state?: string } | null
}): Promise<string | null> {
  if (row.closed?.state === 'removed') return null
  return readAdvertDescription(row.key, 1_500).catch(() => null)
}

/** El de la vista rápida, según su directorio. */
export async function readDirectoryDescription(
  feed: string,
  id: string,
  offer: string
): Promise<string | null> {
  const maxTimeMS = 4_000
  if (feed === 'ventas') {
    const row = await PropertySaleCatalogModel.findOne({ key: id })
      .select({ _id: 0, description: 1 })
      .maxTimeMS(maxTimeMS)
      .lean<Row>()
    return textOf(row?.description)
  }
  if (feed === 'terrenos') {
    const row = await LandCatalogModel.findOne({ key: id })
      .select({ _id: 0, description: 1 })
      .maxTimeMS(maxTimeMS)
      .lean<Row>()
    return textOf(row?.description)
  }
  // La tarjeta de un depósito lleva su descripción filtrada; el texto entero va aparte (`original`).
  if (feed.startsWith('depositos'))
    return find('depositolistings', { listingId: id }, 'original', maxTimeMS)
  if (feed === 'alquileres') {
    const row = await RentalListingModel.findOne({ key: id })
      .select({ _id: 0, 'offers.listingId': 1, 'offers.details.description': 1 })
      .maxTimeMS(maxTimeMS)
      .lean<{ offers?: { listingId?: string; details?: { description?: string } }[] }>()
    return textOf(row?.offers?.find(item => item.listingId === offer)?.details?.description)
  }
  return readAdvertDescription(id, maxTimeMS)
}
