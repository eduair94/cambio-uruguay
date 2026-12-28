// La última revisión semanal de los precios de dentista cargados a mano (`dentalpricechecks`): dice cuáles
// siguen escritos en la página de su clínica. Si la base no contesta vale la anterior de este proceso: sin
// ninguna volverían precios que ya no están.
import type { DentalCheck } from '../../utils/dentalPrices'
import { DentalPriceCheckModel } from '../models/DentalPriceCheck'
import { connectDb } from './db'

let known: DentalCheck[] = []
export const knownDentalChecks = (): DentalCheck[] => known

export async function readDentalChecks(): Promise<DentalCheck[]> {
  await connectDb()
  const doc = await DentalPriceCheckModel.findOne({ key: 'uy' })
    .select({ _id: 0, prices: 1 })
    .maxTimeMS(3_000)
    .lean()
  known = (doc?.prices ?? []).map(({ id, askedAt, okAt, misses }) => ({
    id,
    askedAt,
    okAt,
    misses,
  }))
  return known
}
