import mongoose, { Schema, type Model } from 'mongoose'
import type { ApoyoArm, ApoyoStep } from '../../utils/apoyo'

/**
 * How many browsers reached each step of the notice for readers who block the ads, one document per
 * day and arm (`2026-12-30:a`; `-` without an arm). Only totals: no address, no identifier, nothing
 * that points to a person. docs/app/APOYO_BLOQUEADOR.md.
 */
export interface ApoyoStepDayDoc {
  _id: string
  day: string
  arm: ApoyoArm | '-'
  steps: Partial<Record<ApoyoStep, number>>
}

const ApoyoStepDaySchema = new Schema<ApoyoStepDayDoc>(
  {
    _id: { type: String },
    day: { type: String, required: true },
    arm: { type: String, required: true, enum: ['a', 'b', '-'] },
    steps: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false, versionKey: false, collection: 'apoyosteps' }
)

export const ApoyoStepDayModel: Model<ApoyoStepDayDoc> =
  (mongoose.models.ApoyoStepDay as Model<ApoyoStepDayDoc>) ||
  mongoose.model<ApoyoStepDayDoc>('ApoyoStepDay', ApoyoStepDaySchema)
