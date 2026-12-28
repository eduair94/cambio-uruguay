// El popup «Contactar» de un negocio: el teléfono, el horario y el sitio que Google Maps da en ese momento, con lo
// que el job averiguó de su WhatsApp (classes/negocios/whatsapp.ts).
import { type LeadWhatsappDetail, waMeUrl } from '../../utils/leadWhatsapp'
import type { BusinessPlaceDoc } from '../models/BusinessPlace'
import type { PlaceContactBody } from './googlePlaceContact'
import { whatsappDetail } from './leadWhatsapp'

const GREETING = 'Hola, quería hacer una consulta.'

export function negocioContact(
  name: string,
  contact: PlaceContactBody,
  place: Pick<BusinessPlaceDoc, 'whatsapp' | 'site'> | null
): LeadWhatsappDetail {
  const phone = contact.internationalPhone ?? contact.phone ?? ''
  const checked = place?.whatsapp
  // Google puede haber cambiado el teléfono después de la consulta: lo averiguado era de otro número.
  const own = checked && phone.replace(/\D/g, '').endsWith(checked.ends) ? checked : null
  const detail = whatsappDetail(
    phone,
    own ? { ...own, phone, type: own.lineType } : null,
    true,
    null
  )
  const published = place?.site?.whatsapp ?? null
  const whatsapp = own?.status === 'yes' ? phone : published
  return {
    ...detail,
    waUrl: whatsapp && waMeUrl(whatsapp, GREETING),
    place: {
      name,
      hours: contact.hours ?? [],
      website: contact.website,
      // El de su sitio, cuando es otro: se dice de dónde salió.
      siteWhatsapp:
        published && published.replace(/\D/g, '') !== phone.replace(/\D/g, '') ? published : null,
    },
  }
}
