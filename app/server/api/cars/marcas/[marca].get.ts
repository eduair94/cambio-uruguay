// GET /api/cars/marcas/<marca>: los modelos usados de una marca y sus primeros avisos, para
// /autos-usados-uruguay/marcas/<marca>.
import {
  carBrandIndexable,
  carBrandSummary,
  type CarBrandResponse,
} from '../../../../utils/carBrandPage'
import { normalizeCarsQuery } from '../../../../utils/cars'
import { loadCarCatalogMeta, publicCarRow } from '../../../utils/cars'
import { loadCarModelsIndex } from '../../../utils/carModels'
import { searchCars } from '../../../utils/carsSearch'
import { withFacebookCovers } from '../../../utils/facebookCovers'

/** Los que se ven; los demás están en el directorio, en el mismo orden. */
const LISTINGS_SHOWN = 8

export default defineEventHandler(async (event): Promise<CarBrandResponse> => {
  const slug = String(getRouterParam(event, 'marca') || '')
  const { generatedAt, brands, small } = await loadCarModelsIndex()
  if (!brands.length) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Car brands temporarily unavailable' })
  }
  const found = brands.find(brand => brand.slug === slug)
  if (!found) throw createError({ statusCode: 404, statusMessage: 'Brand not found' })
  const listings = await loadCarCatalogMeta()
    .then(meta => searchCars(normalizeCarsQuery({ brand: slug }), new Date(), meta?.freshDays ?? 4))
    .then(({ rows }) =>
      withFacebookCovers(rows.slice(0, LISTINGS_SHOWN).map(publicCarRow), {
        link: 'permalink',
        photo: 'picture',
      })
    )
    .catch(() => [])
  setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=900')
  const brand = carBrandSummary(found)
  return {
    generatedAt,
    brand,
    models: found.models,
    small: small.get(slug) ?? [],
    listings,
    others: brands.filter(other => other.slug !== slug).map(carBrandSummary),
    indexable: carBrandIndexable(brand),
  }
})
