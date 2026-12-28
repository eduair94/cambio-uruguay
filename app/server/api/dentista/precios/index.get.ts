import { uruguayToday } from '../../../../utils/bankosTerms'
import {
  dentalReportMonths,
  dentalReportSummary,
  type DentalReportSummary,
} from '../../../../utils/dentalPrices'
import { DentalPriceReportModel } from '../../../models/DentalPriceReport'
import { connectDb } from '../../../utils/db'

/**
 * Lo que contaron los lectores que pagaron en los últimos 24 meses: sólo agregados, y sólo con cinco
 * personas distintas. Nunca sale una respuesta suelta, ni el departamento, ni quién la dio.
 */
export default defineEventHandler(async (event): Promise<{ items: DentalReportSummary[] }> => {
  try {
    await connectDb()
    const reports = await DentalPriceReportModel.find({
      month: { $gte: dentalReportMonths(uruguayToday()).at(-1)! },
    })
      .select({ _id: 0, person: 1, treatment: 1, amount: 1, currency: 1, place: 1, month: 1 })
      .sort({ month: -1 })
      .limit(20_000)
      .maxTimeMS(3_000)
      .lean()
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=600')
    return { items: dentalReportSummary(reports) }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Dental reports are temporarily unavailable',
      cause: error,
    })
  }
})
