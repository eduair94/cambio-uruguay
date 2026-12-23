import mongoose, { Schema, type Model } from 'mongoose'
import type { IdeaDoc } from '../../utils/ideaEvaluation'

// Proyectos que se detuvieron, evaluados, de /ideas-de-negocio-para-retomar-uruguay: un documento por
// proyecto. Los escribe `sync_incubadoras.ts` (classes/models/IncubatedProject.ts es el espejo) y los
// leen las rutas de /api/incubadoras/ideas.
interface IncubatedProjectDoc extends IdeaDoc {
  slug: string
}

const IncubatedProjectSchema = new Schema<IncubatedProjectDoc>(
  {
    key: { type: String, required: true, unique: true },
    source: { type: String, required: true },
    slug: { type: String, required: true },
    pageSlug: { type: String, required: true, index: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    startYear: { type: Number, default: null },
    website: { type: String, default: null },
    accounts: { type: [String], default: [] },
    record: { type: [Schema.Types.Mixed], default: [] },
    site: { type: Schema.Types.Mixed, default: null },
    listed: { type: Boolean, required: true },
    evaluation: { type: Schema.Types.Mixed, default: null },
    dossier: { type: Schema.Types.Mixed, default: null },
    score: { type: Number, default: null },
    path: { type: String, default: null },
  },
  { timestamps: true }
)

export const IncubatedProjectModel: Model<IncubatedProjectDoc> =
  (mongoose.models.IncubatedProject as Model<IncubatedProjectDoc>) ||
  mongoose.model<IncubatedProjectDoc>(
    'IncubatedProject',
    IncubatedProjectSchema,
    'incubatedprojects'
  )
