import {
  CAR_MARKET_INDEX_MIN,
  carMarketSlugValid,
  normalizeCarsQuery,
  type CarMarketResponse,
} from '../../../../utils/cars'
import {
  carModelPickKeys,
  carModelsIndexed,
  relatedCarModels,
} from '../../../../utils/carModelPage'
import type { PublicCarMarketSnapshot } from '../../../../utils/carsPublic'
import { CarCatalogModel } from '../../../models/CarCatalog'
import {
  carListingProjection,
  loadCarCare,
  loadCarCatalogMeta,
  loadCarMarket,
  loadCarModelInfo,
  loadCarOpportunities,
  publicCarRow,
} from '../../../utils/cars'
import { carModelIndexRow, loadCarModelsIndex } from '../../../utils/carModels'
import { searchCars } from '../../../utils/carsSearch'
import { withFacebookCovers } from '../../../utils/facebookCovers'

/** Los avisos que se ven en la página; los demás están en el directorio, en el mismo orden. */
const LISTINGS_SHOWN = 12

const listingsOf = (rows: Array<Record<string, unknown>>) =>
  withFacebookCovers(rows.map(publicCarRow), { link: 'permalink', photo: 'picture' })

export default defineEventHandler(async event => {
  const slug = String(getRouterParam(event, 'slug') || '')
  if (!carMarketSlugValid(slug))
    throw createError({ statusCode: 404, statusMessage: 'Model not found' })
  let market: PublicCarMarketSnapshot | null
  let freshDays: number
  try {
    market = await loadCarMarket(slug)
    freshDays = (await loadCarCatalogMeta())?.freshDays ?? 4
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Model temporarily unavailable',
      cause: error,
    })
  }
  if (!market) throw createError({ statusCode: 404, statusMessage: 'Model not found' })
  const now = new Date()
  const wanted = carModelPickKeys(market.offer)
  const [listings, picks, related, opportunities, modelInfo, care] = await Promise.all([
    searchCars(normalizeCarsQuery({ brand: market.brandSlug, model: slug }), now, freshDays)
      .then(({ rows }) => listingsOf(rows.slice(0, LISTINGS_SHOWN)))
      .catch(() => []),
    // Entre dos corridas del job un aviso destacado puede salir del catálogo: su lugar queda vacío.
    CarCatalogModel.find({ key: { $in: wanted.map(pick => pick.key) } })
      .select(carListingProjection)
      .maxTimeMS(5_000)
      .lean()
      .then(rows => listingsOf(rows as Array<Record<string, unknown>>))
      .then(cars =>
        wanted.flatMap(({ kind, key }) => {
          const car = cars.find(row => row.key === key)
          return car ? [{ kind, car }] : []
        })
      )
      .catch(() => []),
    loadCarModelsIndex().then(({ models }) =>
      relatedCarModels(carModelsIndexed(models), carModelIndexRow(market))
    ),
    loadCarOpportunities()
      .then(
        snapshot =>
          snapshot?.items.filter(entry => entry.subject.marketSlug === slug).slice(0, 6) ?? []
      )
      .catch(() => []),
    loadCarModelInfo(slug).catch(() => null),
    loadCarCare(slug).catch(() => null),
  ])
  setResponseHeader(event, 'cache-control', 'public, max-age=120, s-maxage=300')
  const response: CarMarketResponse = {
    market,
    listings,
    picks,
    related,
    opportunities,
    indexable: market.listings >= CAR_MARKET_INDEX_MIN,
    modelInfo,
    care,
  }
  return response
})
