import mongoose, { Schema, type Model } from 'mongoose'
import type { IdeaMetaDoc } from '../../utils/ideaEvaluation'

// Compañero de IncubatedProject: un solo documento (`key: 'uy'`) con el día de la última lectura y
// cuántos proyectos tiene cada fuente en cada estado.
interface IncubatedProjectMetaDoc extends IdeaMetaDoc {
  key: string
}

const IncubatedProjectMetaSchema = new Schema<IncubatedProjectMetaDoc>(
  {
    key: { type: String, required: true, unique: true },
    checkedAt: { type: String, required: true },
    counts: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
)

export const IncubatedProjectMetaModel: Model<IncubatedProjectMetaDoc> =
  (mongoose.models.IncubatedProjectMeta as Model<IncubatedProjectMetaDoc>) ||
  mongoose.model<IncubatedProjectMetaDoc>(
    'IncubatedProjectMeta',
    IncubatedProjectMetaSchema,
    'incubatedprojectmetas'
  )
