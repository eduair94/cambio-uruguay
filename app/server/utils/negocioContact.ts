// El popup «Contactar» de un negocio: el teléfono, el horario y el sitio que Google Maps da en ese momento, con lo
// que el job averiguó de su WhatsApp (classes/negocios/whatsapp.ts). Sin veredicto no se ofrece escribirle.
import { type LeadWhatsappDetail, waMeUrl } from '../../utils/leadWhatsapp'
import type { BusinessPlaceDoc } from '../models/BusinessPlace'
import { carContactHash } from './carContacts'
import type { PlaceContactBody } from './googlePlaceContact'
import { whatsappDetail } from './leadWhatsapp'

const GREETING = 'Hola, quería hacer una consulta.'
/** `+598 99 123 456` → `+59899123456`, la forma en que se guardan los hashes. */
export const plainPhone = (phone: string): string => `+${phone.replace(/\D/g, '')}`

export function negocioContact(
  name: string,
  contact: PlaceContactBody,
  place: Pick<BusinessPlaceDoc, 'whatsapp' | 'siteWhatsapp'> | null,
  /** Los números de este negocio que pidieron la baja, por su hash. */
  optedOut: ReadonlySet<string> = new Set()
): LeadWhatsappDetail {
  const usable = (phone: string | null): string =>
    phone && !optedOut.has(carContactHash(plainPhone(phone))) ? phone : ''
  // El de otro país o el 0800 no traen forma internacional.
  const phone =
    contact.internationalPhone === null ? (contact.phone ?? '') : usable(contact.internationalPhone)
  const hash = carContactHash(plainPhone(phone))
  const site =
    place?.siteWhatsapp?.status === 'yes' && usable(place.siteWhatsapp.number)
      ? place.siteWhatsapp
      : null
  const same = !!site && carContactHash(plainPhone(site.number)) === hash
  // Google puede haber cambiado el teléfono después de la consulta: lo averiguado era de otro número.
  const own = place?.whatsapp?.hash === hash ? place.whatsapp : null
  const known = own ? { ...own, type: own.lineType } : same ? site : null
  const detail = whatsappDetail(phone, known && { ...known, phone }, true, null)
  const other = same ? null : (site?.number ?? null)
  const whatsapp = known?.status === 'yes' ? phone : other
  return {
    ...detail,
    waUrl: whatsapp && waMeUrl(whatsapp, GREETING),
    place: {
      name,
      hours: contact.hours ?? [],
      website: contact.website,
      siteWhatsapp: other,
    },
  }
}
