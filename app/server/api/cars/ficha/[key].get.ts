import { carKeyValid, type CarDetailResponse, type CarListing } from '../../../../utils/cars'
import { descriptionForFicha } from '../../../utils/advertDescription'
import { carCatalogOf, findClosedCar, findCarRow } from '../../../utils/carCatalogRow'
import { loadCarInsight } from '../../../utils/carInsight'
import {
  carFichaProjection,
  carListingProjection,
  loadCarCatalogMeta,
  loadCarMarket,
  loadCarCare,
  loadCarModelInfo,
  loadCarOpportunities,
  publicCarRow,
} from '../../../utils/cars'
import { connectDb } from '../../../utils/db'
import { withFacebookCovers } from '../../../utils/facebookCovers'
import { facebookItemForFicha } from '../../../utils/facebookItem'
import { carHistory } from '../../../utils/priceHistory'

export default defineEventHandler(async event => {
  const key = String(getRouterParam(event, 'key') || '')
  if (!carKeyValid(key)) throw createError({ statusCode: 404, statusMessage: 'Advert not found' })
  let car: CarListing | null
  let freshDays: number
  try {
    await connectDb()
    freshDays = (await loadCarCatalogMeta())?.freshDays ?? 4
    const row = await findCarRow(key, carFichaProjection)
    // El que ya no se ofrece sigue teniendo su ficha, con qué le pasó, mientras haya copia.
    car = row ? publicCarRow(row) : await findClosedCar(key, carFichaProjection)
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Advert temporarily unavailable',
      cause: error,
    })
  }
  if (!car) throw createError({ statusCode: 404, statusMessage: 'Advert not found' })
  // Market, similar adverts and the opportunity are optional: a slow read never hides the advert.
  const marketRead = loadCarMarket(car.marketSlug).catch(() => null)
  const [
    market,
    similar,
    opportunities,
    priceHistory,
    insight,
    modelInfo,
    care,
    facebook,
    description,
  ] = await Promise.all([
    marketRead,
    carCatalogOf(car)
      .find({
        marketSlug: car.marketSlug,
        key: { $ne: car.key },
        ...(car.condition === 'new' ? {} : { year: { $gte: car.year - 1, $lte: car.year + 1 } }),
        lastSeen: { $gte: new Date(Date.now() - freshDays * 86_400_000).toISOString() },
      })
      .select(carListingProjection)
      .sort({ priceUsd: 1, key: 1 })
      .limit(8)
      .maxTimeMS(3_000)
      .lean()
      .then(rows =>
        withFacebookCovers(
          rows.map(entry => publicCarRow(entry as Record<string, unknown>)),
          { link: 'permalink', photo: 'picture' }
        )
      )
      .catch(() => []),
    loadCarOpportunities().catch(() => null),
    // El historial por aviso es opcional igual que el resto: una lectura lenta nunca esconde la ficha.
    carHistory(key, car.condition).catch(() => null),
    // La comparativa y el modelo explicado tampoco: sin ellos la ficha sigue siendo la ficha.
    marketRead.then(snapshot => loadCarInsight(car, snapshot, freshDays)).catch(() => null),
    loadCarModelInfo(car.marketSlug).catch(() => null),
    loadCarCare(car.marketSlug).catch(() => null),
    // Las fotos copiadas del aviso, si es de Facebook: también opcionales.
    facebookItemForFicha(car.permalink),
    // Lo que escribió el vendedor, sin sus contactos.
    descriptionForFicha(car),
  ])
  // El mercado es de usados: a un 0 km no le sirve de cohorte.
  const used = car.condition === 'new' ? null : market
  const cohort =
    used?.rows.find(
      entry =>
        entry.year === car.year &&
        entry.trim === car.trim &&
        entry.engine === car.engine &&
        entry.transmission === car.transmission
    ) ??
    used?.years.find(entry => entry.year === car.year) ??
    null
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  const response: CarDetailResponse = {
    car,
    cohort,
    market: market
      ? { slug: market.slug, brand: market.brand, model: market.model, listings: market.listings }
      : null,
    similar,
    opportunity:
      (!car.closed && opportunities?.items.find(entry => entry.subject.key === key)) || null,
    priceHistory,
    insight,
    modelInfo,
    care,
    facebook,
    description,
  }
  return response
})
