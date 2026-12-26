import { publicCarReviewReport } from '../../../../utils/carReviews'
import { carMarketSlugValid } from '../../../../utils/cars'
import type { PublicCarReviewReport } from '../../../../utils/carsPublic'
import { CarReviewReportModel } from '../../../models/CarReviewReport'
import { connectDb } from '../../../utils/db'

/**
 * GET /api/cars/opiniones/<marketSlug> — lo que opinan de un modelo quienes lo tienen o lo tuvieron, para
 * el bloque «Opiniones de sus dueños» (components/cars/OwnerReviews.vue). Un documento por modelo en
 * `carreviewreports`. Un modelo sin opiniones contesta `report: null`, no un 404: el bloque se muestra
 * igual para pedir la primera.
 */
export default defineEventHandler(
  async (event): Promise<{ report: PublicCarReviewReport | null }> => {
    const slug = String(getRouterParam(event, 'slug') || '')
    if (!carMarketSlugValid(slug))
      throw createError({ statusCode: 404, statusMessage: 'Not found' })
    try {
      await connectDb()
      const doc = await CarReviewReportModel.findOne({ marketSlug: slug }, { _id: 0 })
        .maxTimeMS(5_000)
        .lean()
      setResponseHeader(event, 'cache-control', 'public, max-age=600, s-maxage=3600')
      return { report: publicCarReviewReport(doc) }
    } catch (error) {
      setResponseHeader(event, 'cache-control', 'no-store')
      throw createError({ statusCode: 503, statusMessage: 'Temporarily unavailable', cause: error })
    }
  }
)
