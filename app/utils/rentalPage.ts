import type { RentalPropertyType, RentalPublicProperty } from './rentals'

export interface RentalMarketScope {
  department: string
  neighborhood: string
  propertyType: RentalPropertyType
  bedrooms: number
}

/** Asking rents from other currently visible properties, excluding common expenses. */
export interface RentalPageMarket {
  status: 'available' | 'insufficient' | 'not_comparable'
  minimumSample: number
  sampleSize: number
  medianRentUyu: number | null
  p25RentUyu: number | null
  p75RentUyu: number | null
  differencePercent: number | null
  scope: RentalMarketScope | null
}

export interface RentalPageResponse {
  property: RentalPublicProperty
  usdUyu: number
  canonicalPath: string
  seo: {
    indexable: boolean
    reasons: string[]
    /** Omitted from sitemap/structured data until real content-change tracking exists. */
    contentUpdatedAt: null
  }
  market: RentalPageMarket
  similar: RentalPublicProperty[]
  /**
   * `/alquiler/<departamento>/<barrio>` and the barrio's display name, only when that page is
   * indexable; filled by the ficha endpoint. The label is the page's own ("Pocitos"), never the
   * advert's raw spelling ("POCITOS").
   */
  barrioLink: { path: string; label: string } | null
  /**
   * ¿Hay un teléfono del anunciante para revelar con un clic (components/property/PhoneReveal.vue)?
   * Sólo el booleano: el número se pide aparte. Lo llena el endpoint de la ficha.
   */
  hasContact?: boolean
}
