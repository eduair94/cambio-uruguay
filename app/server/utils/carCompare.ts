// El comparador de modelos, del lado del servidor: las columnas salen de la tabla del asesor
// (caradvisorsnapshots). Lo comparten /api/cars/compare y las preguntas «¿A o B?».
import {
  buildCarCompareResponse,
  type CarComparePick,
  type CarCompareResponse,
} from '../../utils/carCompare'
import { carComparePartsYears } from '../../utils/carParts'
import type { PublicCarAdvisorSnapshot } from '../../utils/carsPublic'
import { latinNcapResults } from '../../utils/latinNcap'
import { carReviewRow } from '../../utils/carReviews'
import { CarPartsReportModel } from '../models/CarPartsReport'
import { CarReviewReportModel } from '../models/CarReviewReport'
import { loadCarFuelPrices } from './carFuelPrices'

export async function loadCarComparison(
  snapshot: PublicCarAdvisorSnapshot,
  picks: readonly CarComparePick[]
): Promise<CarCompareResponse> {
  const fuel = await loadCarFuelPrices()
  const response = buildCarCompareResponse(snapshot, picks, {
    fuel: { asOf: fuel.asOf, super95: fuel.latest.super95!, gasoil50s: fuel.latest.gasoil50s! },
    ncapOf: slug => latinNcapResults(slug, 6),
  })
  const ofColumns = { marketSlug: { $in: response.columns.map(column => column.slug) } }
  // Opcionales, pero no mudos: una lectura caída se ve en Sentry Logs.
  const without = (what: string) => (error: unknown) => {
    console.warn(`[cars/compare] ${what} no disponibles:`, (error as Error)?.message)
    return []
  }
  const [reports, reviews] = await Promise.all([
    // Repuestos por año (carpartsreports): sin ellos las filas dicen «Sin medir».
    CarPartsReportModel.find(ofColumns, { _id: 0 })
      .maxTimeMS(3_000)
      .lean()
      .catch(without('repuestos')),
    // El puntaje de dueños (carreviewreports): sin ninguno, el grupo no aparece.
    CarReviewReportModel.find(ofColumns, { _id: 0, marketSlug: 1, score: 1, people: 1 })
      .maxTimeMS(3_000)
      .lean()
      .catch(without('opiniones')),
  ])
  const bySlug = new Map(reports.map(report => [report.marketSlug, report]))
  const grades = new Map(reviews.map(report => [report.marketSlug, carReviewRow(report)]))
  for (const column of response.columns) {
    column.review = grades.get(column.slug) ?? null
    const years = carComparePartsYears(bySlug.get(column.slug))
    if (years.length) column.partsYears = years
  }
  return response
}
