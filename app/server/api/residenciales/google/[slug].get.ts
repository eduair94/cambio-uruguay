// «Ver opiniones y fotos de Google Maps» de la página de un residencial (server/utils/placeGoogleLive.ts).
import { definePlaceGoogleHandler } from '../../../utils/placeGoogleLive'
import { readResidenciales } from '../../../utils/residenciales'

export default definePlaceGoogleHandler('residenciales', async (_event, slug) => {
  const document = await readResidenciales()
  return document?.entries.find(entry => entry.slug === slug)?.google?.placeId
})
