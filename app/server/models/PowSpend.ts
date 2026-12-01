import mongoose, { Schema, type Model } from 'mongoose'

/**
 * Pruebas de trabajo ya usadas (server/utils/proofOfWork.ts). Una prueba resuelta vale un envío:
 * sin esto un bot resolvería una y la mandaría mil veces. En Mongo y no en memoria porque la app
 * corre en cluster ×2. Se borran solas al pasar la vida de la prueba (15 min) con margen.
 */
export interface PowSpendDoc {
  signature: string
  createdAt: Date
}

const PowSpendSchema = new Schema<PowSpendDoc>({
  signature: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: () => new Date(), expires: 60 * 60 },
})

export const PowSpendModel: Model<PowSpendDoc> =
  (mongoose.models.PowSpend as Model<PowSpendDoc>) ||
  mongoose.model<PowSpendDoc>('PowSpend', PowSpendSchema)

/** True la primera vez que se gasta esta firma; false si ya se había usado. */
export async function spendPow(signature: string): Promise<boolean> {
  try {
    await PowSpendModel.create({ signature })
    return true
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) return false
    throw error
  }
}
