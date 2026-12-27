import mongoose, { Schema } from 'mongoose'

// The two public collections the job `currency-terrenos` writes (classes/terrenos/store.ts). The raw
// readings and the official-map answers are private and have no model here.
const options = { autoCreate: false, autoIndex: false, strict: false }
export const LandCatalogModel: mongoose.Model<any> =
  mongoose.models.LandCatalog ||
  mongoose.model('LandCatalog', new Schema({ key: String }, options), 'landcatalog')
export const LandMetaModel: mongoose.Model<any> =
  mongoose.models.LandMeta ||
  mongoose.model('LandMeta', new Schema({ key: String }, options), 'landmetas')
