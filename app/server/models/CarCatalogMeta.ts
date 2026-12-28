import mongoose, { Schema } from 'mongoose'
import type { PublicCarCatalogMeta, PublicCarNewCatalogMeta } from '../../utils/carsPublic'

interface CarCatalogMetaDocument {
  key: 'uy-cars' | 'uy-cars-new' | 'uy-ev-compare'
  generatedAt: string
  meta: PublicCarCatalogMeta | PublicCarNewCatalogMeta
}

const CarCatalogMetaSchema = new Schema<CarCatalogMetaDocument>(
  {
    key: { type: String, required: true },
    generatedAt: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, required: true },
  },
  { autoCreate: false, autoIndex: false }
)

export const CarCatalogMetaModel =
  (mongoose.models.CarCatalogMeta as mongoose.Model<CarCatalogMetaDocument>) ||
  mongoose.model<CarCatalogMetaDocument>('CarCatalogMeta', CarCatalogMetaSchema, 'carcatalogmetas')
