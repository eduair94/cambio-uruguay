// "Ver teléfono" de un armador con ficha de Google: Place Details en vivo, sin guardar nada
// (server/utils/googlePlaceContact.ts). Sólo place ids del directorio de hoy.
import { ArmadorSnapshotModel } from '../../../models/ArmadorSnapshot'
import { connectDb } from '../../../utils/db'
import { definePlaceContactHandler, placeIdsOf } from '../../../utils/googlePlaceContact'

export default definePlaceContactHandler(async () => {
  await connectDb()
  return placeIdsOf(
    await ArmadorSnapshotModel.findOne({ key: 'mvd' }).select({ 'entries.placeId': 1 }).lean()
  )
})
