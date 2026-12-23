// El teléfono que el vendedor escribió en UN aviso de Marketplace o de motos de Mercado Libre, para el
// botón «WhatsApp o llamar» (components/directory/AdvertPhone.vue). Nunca viaja con la página ni con
// la lista: sale de la colección privada `advertcontacts` por /api/advert-contact/<id>. Ver
// docs/app/PRODUCT_LEADS.md, «El botón de cada aviso».
import type { PublicCarContactPhone } from './carsPublic'
import { facebookItemIdFromUrl } from './facebookItem'

const MOTO_URL = /^https:\/\/moto\.mercadolibre\.com\.uy\/MLU-?(\d{6,14})(?:[-/?#]|$)/

/** `fb:<id>` o `ml:MLU<id>`: con qué guarda `advertcontacts` un aviso (`advertId`). */
export const ADVERT_CONTACT_ID = /^(?:fb:\d{6,20}|ml:MLU\d{6,14})$/

/**
 * El aviso de `advertcontacts` al que lleva un enlace, o null si es de una fuente que esa colección no
 * guarda: así la página sólo pregunta donde puede haber un número.
 */
export function advertContactId(url: string | null | undefined): string | null {
  const facebook = facebookItemIdFromUrl(url)
  if (facebook) return `fb:${facebook}`
  const moto = url ? MOTO_URL.exec(url)?.[1] : null
  return moto ? `ml:MLU${moto}` : null
}

export interface PublicAdvertContact {
  id: string
  phones: PublicCarContactPhone[]
  source: { name: string; url: string; observedAt: string }
}

/** Lo que contesta `/exists`: si hay número y si alguno es celular. Nunca el número. */
export interface ContactExists {
  hasContact: boolean
  whatsapp?: boolean
}

/** La ruta de la API: el pedido del número y la consulta de si hay uno. */
export const advertContactEndpoint = (id: string, action: '' | 'exists' = ''): string =>
  `/api/advert-contact/${encodeURIComponent(id)}${action ? `/${action}` : ''}`

/** La baja de su número: la misma ruta para el botón del aviso y para la mesa de contactos. */
export const advertContactOptOut = (id: string): string =>
  `/api/product-leads/${encodeURIComponent(id)}/optout`
