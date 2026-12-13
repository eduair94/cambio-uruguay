// El teléfono público de UN aviso de autos, leído y revalidado: lo comparten el botón «Ver teléfono
// del vendedor» (/api/cars/contact/<key>) y el popup «Ver quién es» (/api/cars/contact/<key>/whatsapp),
// así los dos muestran exactamente el mismo número con las mismas reglas (aviso vigente, 21 días,
// bajas). Política: docs/app/AUTOS_CONTACTOS.md.
import { CarCatalogModel } from '../models/CarCatalog'
import { CarContactModel } from '../models/CarContact'
import { CarContactOptOutModel } from '../models/CarContactOptOut'
import type { PublicCarContact } from '../../utils/carsPublic'
import { carContactHash, publicCarContact } from './carContacts'
import { loadCarCatalogMeta } from './cars'
import { connectDb } from './db'

export interface CarContactLookup {
  contact: PublicCarContact
  /** El título del aviso, para el primer mensaje de WhatsApp. */
  title: string | null
}

/** null = el aviso no tiene un teléfono publicable. Un error de la base sube como excepción. */
export async function loadPublicCarContact(key: string): Promise<CarContactLookup | null> {
  await connectDb()
  const freshDays = (await loadCarCatalogMeta())?.freshDays ?? 4
  // Sólo un aviso vigente del catálogo tiene teléfono: uno vendido o viejo ya no.
  const [row, doc] = await Promise.all([
    CarCatalogModel.findOne({
      key,
      lastSeen: { $gte: new Date(Date.now() - freshDays * 86_400_000).toISOString() },
    })
      .select({
        _id: 0,
        key: 1,
        source: 1,
        permalink: 1,
        title: 1,
        sellerType: 1,
        dealerName: 1,
        department: 1,
        neighborhood: 1,
      })
      .maxTimeMS(3_000)
      .lean(),
    CarContactModel.findOne({ key }).select({ _id: 0 }).maxTimeMS(3_000).lean(),
  ])
  const values: string[] = Array.isArray(doc?.phones)
    ? doc.phones.map(phone => String(phone?.value ?? ''))
    : []
  const optedOut = values.length
    ? new Set(
        (
          await CarContactOptOutModel.find({ _id: { $in: values.map(carContactHash) } })
            .select({ _id: 1 })
            .maxTimeMS(3_000)
            .lean()
        ).map(item => String(item._id))
      )
    : new Set<string>()
  const contact = publicCarContact(doc, row, { now: new Date(), optedOut })
  if (!contact) return null
  const title = typeof row?.title === 'string' ? row.title : null
  return { contact, title }
}
