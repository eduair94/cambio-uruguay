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
import { CarPartsReportModel } from '../models/CarPartsReport'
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
  // Repuestos por año (carpartsreports): opcionales, sin ellos las filas dicen «Sin medir».
  const reports = await CarPartsReportModel.find(
    { marketSlug: { $in: response.columns.map(column => column.slug) } },
    { _id: 0 }
  )
    .maxTimeMS(3_000)
    .lean()
    .catch(error => {
      // Opcionales, pero no mudos: una lectura caída se ve en Sentry Logs.
      console.warn('[cars/compare] repuestos no disponibles:', (error as Error)?.message)
      return []
    })
  const bySlug = new Map(reports.map(report => [report.marketSlug, report]))
  for (const column of response.columns) {
    const years = carComparePartsYears(bySlug.get(column.slug))
    if (years.length) column.partsYears = years
  }
  return response
}
