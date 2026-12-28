// «Teléfono y horario» de un negocio: Place Details en vivo, sin guardar nada
// (server/utils/googlePlaceContact.ts). Sólo place ids que ese rubro publica hoy.
import { definePlaceContactHandler, placeIdsOf } from '../../../../utils/googlePlaceContact'
import { readNegocios, rubroOfRoute } from '../../../../utils/negocios'

export default definePlaceContactHandler(
  async key => {
    const snapshot = await readNegocios({ key })
    // Una lista vacía se guardaría diez minutos: sin datos, que se vuelva a leer.
    if (!snapshot) throw new Error(`sin lista de ${key}`)
    return placeIdsOf(snapshot)
  },
  { scope: event => rubroOfRoute(event).key, hours: true, daily: 300 }
)
