// What the daily job currency-property-panel leaves for the panel (docs/app/PROPERTY_PANEL.md).
// Read only: the job owns the collections and their indexes.
import mongoose, { Schema, type Model } from 'mongoose'
import type { PanelEstimate, PanelTime, PanelOperation, PanelZone } from '../../utils/propertyPanel'

export interface StoredPanelRow {
  id: string
  operation: PanelOperation
  source: string
  listingId: string
  page: string
  url: string
  title: string
  department: string
  neighborhood: string
  zone: string
  propertyType: string
  bedrooms: number | null
  areaM2: number | null
  price: { amount: number; currency: 'USD' | 'UYU' }
  currencyInferred?: boolean
  priceUsd: number
  estimate: PanelEstimate | null
  time: PanelTime | null
  /** Of the home, on whichever of its adverts. */
  homeSince: string | null
  homeLastPct: number | null
  homeChangedOn: string | null
  zoneAgeDays: number | null
  late: boolean
  agencyId: string | null
  agencyBasis: 'named' | 'matched' | null
  portals: string[]
  /** The home behind the advert: the same on every portal and agency that publishes it. */
  home: string
  /** False on the adverts of a home that another advert of the same agency already stands for. */
  lead: boolean
}
export interface StoredPanelAgency {
  id: string
  name: string
  names: { node: string; source: string; name: string }[]
  adverts: number
  matched: number
  /** Where most of its adverts are. Absent before the first run that wrote it. */
  place?: { department: string; neighborhood: string } | null
}
export type StoredPanelZone = Omit<PanelZone, 'agencies'> & {
  agencies: { id: string; name: string; homes: number; gapPct: number | null }[]
}
export interface StoredPanelBusiness {
  nodes: string[]
  status: 'linked' | 'ambiguous' | 'none'
  business: {
    main: {
      name: string
      address: string
      status: string | null
      website: string | null
      mapsUrl: string | null
      rating: number | null
      reviews: number
      hours: string[]
    }
    proof: 'phone' | 'website' | 'name'
  } | null
}
export interface StoredPanelMeta {
  key: string
  generatedAt: string
  usdUyu: number
}

const readOnly = <T>(name: string, collection: string): Model<T> =>
  (mongoose.models[name] as Model<T>) ||
  mongoose.model<T>(
    name,
    new Schema<T>({}, { strict: false, autoCreate: false, autoIndex: false }),
    collection
  )

export const PanelRowModel = readOnly<StoredPanelRow>('PropertyPanelRow', 'propertypanelrows')
export const PanelAgencyModel = readOnly<StoredPanelAgency>(
  'PropertyPanelAgency',
  'propertypanelagencies'
)
export const PanelZoneModel = readOnly<StoredPanelZone>('PropertyPanelZone', 'propertypanelzones')
export const PanelBusinessModel = readOnly<StoredPanelBusiness>(
  'PropertyPanelBusiness',
  'propertypanelbusinesses'
)
export const PanelMetaModel = readOnly<StoredPanelMeta>('PropertyPanelMeta', 'propertypanelmetas')
