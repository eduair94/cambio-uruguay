// Los locales donde se cobran en persona las prestaciones del BPS. `?lugar=` lleva uno o varios departamentos,
// barrios o localidades; sin él responde sólo cuántos hay en cada uno.
import raw from '../../data/bpsPaymentPlaces.json'
import { type BpsPlacesResponse, bpsPlaces } from '../../../utils/bpsPaymentPlaces'

const DOCUMENT = {
  listedOn: raw.listedOn,
  places: (raw.places as [string, string, string, string][]).map(
    ([department, area, network, address]) => ({ department, area, network, address })
  ),
}

export default defineEventHandler((event): BpsPlacesResponse => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400'
  )
  return bpsPlaces(DOCUMENT, getQuery(event).lugar)
})
