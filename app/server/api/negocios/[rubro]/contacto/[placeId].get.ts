// «Contactar» de un negocio: su teléfono y su horario, que se le piden a Google en ese momento y no se guardan
// (server/utils/googlePlaceContact.ts), y si se le puede escribir por WhatsApp. Sólo place ids que ese rubro
// publica hoy.
import { BusinessPlaceModel } from '../../../../models/BusinessPlace'
import { loadOptedOutPhones } from '../../../../utils/contactOptOut'
import { connectDb } from '../../../../utils/db'
import { definePlaceContactHandler, placeIdsOf } from '../../../../utils/googlePlaceContact'
import { negocioContact, plainPhone } from '../../../../utils/negocioContact'
import { readNegocios, rubroOfRoute } from '../../../../utils/negocios'

const readPlace = async (rubro: string, placeId: string) => {
  await connectDb()
  return BusinessPlaceModel.findOne({ rubro, placeId })
    .select({ _id: 0, whatsapp: 1, siteWhatsapp: 1 })
    .lean()
}

export default definePlaceContactHandler(
  async key => {
    const snapshot = await readNegocios({ key })
    // Una lista vacía se guardaría diez minutos: sin datos, que se vuelva a leer.
    if (!snapshot) throw new Error(`sin lista de ${key}`)
    return placeIdsOf(snapshot)
  },
  {
    scope: event => rubroOfRoute(event).key,
    hours: true,
    daily: 300,
    answer: async (contact, placeId, key) => {
      const [snapshot, place] = await Promise.all([
        readNegocios({ key }),
        // Sin la base queda el teléfono, que es lo que vinieron a buscar.
        readPlace(key, placeId).catch(() => null),
      ])
      const name = snapshot?.entries.find(entry => entry.placeId === placeId)?.name ?? ''
      const numbers = [contact.internationalPhone, place?.siteWhatsapp?.number]
      // Si no se puede saber quién pidió la baja, no se muestra ninguno.
      const optedOut = await loadOptedOutPhones(
        numbers.flatMap(number => (number ? [plainPhone(number)] : []))
      )
      return negocioContact(name, contact, place, optedOut)
    },
  }
)
