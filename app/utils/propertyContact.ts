// El teléfono del anunciante de UNA vivienda (alquiler o venta), pedido con un clic desde la ficha,
// la vista rápida o el panel del mapa: el mismo modelo que autos (components/cars/SellerPhone.vue).
// Nunca viaja con la página ni con la lista: sale de `propertycontacts` (y de `advertcontacts` si el
// aviso es de Marketplace), las dos privadas, por
// /api/property-contact/<operación>/<key>. La mesa de contactos (docs/app/PROPERTY_LEADS.md) sigue
// siendo el producto pago: muchos números juntos, filtros y descargas. Ver
// docs/app/PROPERTY_ADVERTISERS.md, «El teléfono de un aviso».
import type { PublicCarContactPhone } from './carsPublic'

export const PROPERTY_CONTACT_OPERATIONS = ['rent', 'sale'] as const
export type PropertyContactOperation = (typeof PROPERTY_CONTACT_OPERATIONS)[number]

export const propertyContactOperation = (value: unknown): PropertyContactOperation | null =>
  value === 'rent' || value === 'sale' ? value : null

/** Un número del anunciante: el mismo formato que en autos, WhatsApp sólo para celulares. */
export type PublicPropertyContactPhone = PublicCarContactPhone

/** De dónde salió: el aviso propio del anunciante, con la fecha en que lo leímos. */
export interface PublicPropertyContactSource {
  url: string
  /** "InfoCasas", "Mercado Libre" o "Facebook Marketplace". */
  name: string
  observedAt: string
}

export interface PublicPropertyContact {
  key: string
  operation: PropertyContactOperation
  phones: PublicPropertyContactPhone[]
  sources: PublicPropertyContactSource[]
  /** La inmobiliaria del aviso, si el portal la nombra. */
  agency: string | null
}

/** La ruta de la API, la misma para el pedido, la consulta de si hay número y la baja. */
export const propertyContactEndpoint = (
  operation: PropertyContactOperation,
  key: string,
  action: '' | 'exists' | 'optout' = ''
): string =>
  `/api/property-contact/${operation}/${encodeURIComponent(key)}${action ? `/${action}` : ''}`
