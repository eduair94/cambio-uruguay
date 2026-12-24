import mongoose, { Schema } from 'mongoose'
import type { PublicCarListing } from '../../utils/carsPublic'

const publicRow = () =>
  new Schema({ key: String }, { autoCreate: false, autoIndex: false, strict: false })

// Only the deliberately public collection. `carlistings` (descriptions, seller ids) is never read here.
export const CarCatalogModel =
  (mongoose.models.CarCatalog as mongoose.Model<PublicCarListing>) ||
  mongoose.model<PublicCarListing>('CarCatalog', publicRow(), 'carcatalog')

/** Los 0 km, con la misma forma de fila y en su propia colección: ninguna lectura de usados los ve. */
export const CarNewCatalogModel =
  (mongoose.models.CarNewCatalog as mongoose.Model<PublicCarListing>) ||
  mongoose.model<PublicCarListing>('CarNewCatalog', publicRow(), 'carnewcatalog')
