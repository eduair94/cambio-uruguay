// «Ver opiniones y fotos de Google Maps» de la página de un negocio (server/utils/placeGoogleLive.ts).
import { readNegocios, rubroOfRoute } from '../../../../utils/negocios'
import { definePlaceGoogleHandler } from '../../../../utils/placeGoogleLive'

export default definePlaceGoogleHandler('negocios', async (event, slug) => {
  const snapshot = await readNegocios(rubroOfRoute(event))
  return snapshot?.entries.find(entry => entry.slug === slug)?.placeId
})
