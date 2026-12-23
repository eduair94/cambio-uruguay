// La frontera pública del teléfono de un aviso de `advertcontacts`: se rearma campo por campo y se
// revalida todo (número, procedencia, antigüedad, bajas) sin confiar en lo que quedó en la base. El
// mismo modelo que autos (carContacts.ts) y viviendas (propertyContacts.ts).
import { ADVERT_CONTACT_ID, type PublicAdvertContact } from '../../utils/advertContact'
import { publicContactPhones } from './carContacts'
import { PROPERTY_CONTACT_MAX_AGE_DAYS } from './propertyContacts'

/** Los mismos 30 días que guarda el job (ADVERT_CONTACT_KEEP_DAYS) y que usa viviendas. */
export const ADVERT_CONTACT_MAX_AGE_DAYS = PROPERTY_CONTACT_MAX_AGE_DAYS

/** El origen con que un teléfono de `advertcontacts` entra a una vivienda: lo escribió el vendedor. */
export const ADVERT_TEXT_ORIGIN = 'advert_text'

export interface AdvertContactRow {
  advertId: string
  phones: string[]
  url?: string
  observedAt: string
}

/** El enlace al aviso: el de Facebook sale del id; el de Mercado Libre, sólo si es de ese mismo aviso. */
function sourceOf(row: AdvertContactRow): { name: string; url: string } | null {
  const [portal, id] = row.advertId.split(':') as [string, string]
  if (portal === 'fb')
    return {
      name: 'Facebook Marketplace',
      url: `https://www.facebook.com/marketplace/item/${id}/`,
    }
  const url = String(row.url ?? '')
  return new RegExp(`^https://moto\\.mercadolibre\\.com\\.uy/MLU-?${id.slice(3)}(?:[-/?#]|$)`).test(
    url
  )
    ? { name: 'Mercado Libre', url }
    : null
}

export function publicAdvertContact(
  row: AdvertContactRow | null | undefined,
  options: { now: Date; optedOut: ReadonlySet<string> }
): PublicAdvertContact | null {
  if (!row || !ADVERT_CONTACT_ID.test(row.advertId)) return null
  const observed = Date.parse(row.observedAt)
  const age = options.now.getTime() - observed
  if (!Number.isFinite(observed) || age < -86_400_000) return null
  if (age > ADVERT_CONTACT_MAX_AGE_DAYS * 86_400_000) return null
  const source = sourceOf(row)
  const phones = publicContactPhones(row.phones, options.optedOut)
  if (!source || !phones.length) return null
  return {
    id: row.advertId,
    phones,
    source: { ...source, observedAt: new Date(observed).toISOString() },
  }
}
