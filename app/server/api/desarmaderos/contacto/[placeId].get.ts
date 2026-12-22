// "Ver teléfono" de un desarmadero: Place Details en vivo, sin guardar nada
// (server/utils/googlePlaceContact.ts). Sólo place ids del directorio de hoy.
import { DesarmaderosSnapshotModel } from '../../../models/DesarmaderosSnapshot'
import { connectDb } from '../../../utils/db'
import { definePlaceContactHandler, placeIdsOf } from '../../../utils/googlePlaceContact'

export default definePlaceContactHandler(async () => {
  await connectDb()
  return placeIdsOf(
    await DesarmaderosSnapshotModel.findOne({ key: 'uy' }).select({ 'entries.placeId': 1 }).lean()
  )
})
