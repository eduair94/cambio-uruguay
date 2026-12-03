import mongoose, { Schema, type Model } from 'mongoose'

// Los bytes de cada captura vigente de /apps-hechas-en-uruguay (colección `hechasenuyshots`), una
// fila por proyecto y tipo. Aparte de la ficha para que la lista no arrastre los webp. Las escribe el
// job `currency-apps-uy`; las sirve /api/apps-hechas/shot. Espejo de classes/models/AppUyShot.ts.
export interface AppUyShotDoc {
  slug: string
  kind: 'desktop' | 'mobile'
  hash: string
  webp: Buffer
  w: number
  h: number
  capturedAt: string
}

const AppUyShotSchema = new Schema<AppUyShotDoc>(
  {
    slug: { type: String, required: true },
    kind: { type: String, required: true },
    hash: { type: String, required: true },
    webp: { type: Buffer, required: true },
    w: { type: Number, required: true },
    h: { type: Number, required: true },
    capturedAt: { type: String, required: true },
  },
  { collection: 'hechasenuyshots', versionKey: false }
)

AppUyShotSchema.index({ slug: 1, kind: 1 }, { unique: true })

export const AppUyShotModel: Model<AppUyShotDoc> =
  (mongoose.models.AppUyShot as Model<AppUyShotDoc>) ||
  mongoose.model<AppUyShotDoc>('AppUyShot', AppUyShotSchema, 'hechasenuyshots')
