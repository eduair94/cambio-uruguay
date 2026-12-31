// What an account follows in the panel of owners and agencies (/panel-inmobiliario). Written only by
// /api/me/panel; the figures of what it follows come from the collections of the job.
import mongoose, { Schema, type Model } from 'mongoose'
import type { PanelScope } from '../../utils/propertyPanel'

export interface PropertyPanelDoc {
  uid: string
  /** Adverts one by one. The title is kept to name one that is no longer published. */
  properties: { id: string; title: string; addedAt: Date }[]
  /** `node`: a name of the agency on a portal. Its id in the job can change from one day to another. */
  agencies: (PanelScope & { node: string; name: string; addedAt: Date })[]
  /** Homes not published yet: the question of the estimator, as its address has it. */
  drafts: { key: string; params: Record<string, string>; addedAt: Date }[]
  /** The verified address of the weekly email. Null: nobody asked for it, or left it. */
  weeklyEmail?: string | null
  /** The way out of the email. It never changes, so the link of an old one keeps working. */
  weeklyToken?: string | null
  /** The day of the last one, `2027-01-04`. */
  weeklySentOn?: string | null
  /** When a worker took it to send it: the other one leaves it alone. */
  weeklyClaimedAt?: Date | null
}

const PropertyPanelSchema = new Schema<PropertyPanelDoc>(
  {
    uid: { type: String, required: true, unique: true, index: true },
    properties: {
      type: [{ _id: false, id: String, title: String, addedAt: Date }],
      default: [],
    },
    agencies: {
      type: [
        {
          _id: false,
          node: String,
          name: String,
          operation: { type: String, default: null },
          department: { type: String, default: null },
          neighborhood: { type: String, default: null },
          addedAt: Date,
        },
      ],
      default: [],
    },
    drafts: {
      type: [{ _id: false, key: String, params: Schema.Types.Mixed, addedAt: Date }],
      default: [],
    },
    weeklyEmail: { type: String, default: null },
    weeklyToken: { type: String, default: null },
    weeklySentOn: { type: String, default: null },
    weeklyClaimedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
)
PropertyPanelSchema.index({ weeklyToken: 1 })
PropertyPanelSchema.index({ weeklyEmail: 1 })

export const PropertyPanelModel: Model<PropertyPanelDoc> =
  (mongoose.models.PropertyPanel as Model<PropertyPanelDoc>) ||
  mongoose.model<PropertyPanelDoc>('PropertyPanel', PropertyPanelSchema, 'propertypanels')
