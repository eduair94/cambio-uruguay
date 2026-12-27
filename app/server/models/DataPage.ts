// Reads the «páginas de datos»: one document per page, written by the backend jobs
// (classes/models/DataPage.ts, same database). The app never writes here. The shape and what each field
// is for: utils/dataPage.ts and docs/app/PAGINAS_DE_DATOS.md.
import mongoose, { Schema, type Model } from 'mongoose'
import type { DataPageDoc, DataPageFamilyDoc } from '../../utils/dataPage'

const DataPageSchema = new Schema(
  {
    path: { type: String, required: true },
    family: { type: String, required: true },
    keys: { type: Schema.Types.Mixed, required: true },
    live: { type: Boolean, required: true },
    weight: { type: Number, required: true },
    tile: { type: Schema.Types.Mixed, required: true },
    groups: { type: [Schema.Types.Mixed], default: [] },
    page: { type: Schema.Types.Mixed, required: true },
    contentHash: { type: String, required: true },
    changedOn: { type: String, required: true },
  },
  { timestamps: true, minimize: false }
)
DataPageSchema.index({ path: 1 }, { unique: true })
DataPageSchema.index({ family: 1, live: 1, weight: -1 })
DataPageSchema.index({ 'keys.$**': 1 })

export const DataPageModel: Model<DataPageDoc> =
  (mongoose.models.DataPage as Model<DataPageDoc>) ||
  mongoose.model<DataPageDoc>('DataPage', DataPageSchema, 'datapages')

const DataPageFamilySchema = new Schema(
  {
    family: { type: String, required: true, unique: true },
    builtOn: { type: String, required: true },
    live: { type: Number, required: true },
    note: { type: String, default: null },
  },
  { timestamps: true }
)

export const DataPageFamilyModel: Model<DataPageFamilyDoc> =
  (mongoose.models.DataPageFamily as Model<DataPageFamilyDoc>) ||
  mongoose.model<DataPageFamilyDoc>('DataPageFamily', DataPageFamilySchema, 'datapagefamilies')
