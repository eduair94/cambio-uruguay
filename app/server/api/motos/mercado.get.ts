import { MotoMarketSnapshotModel } from '../../models/MotoMarketSnapshot'
import { connectDb } from '../../utils/db'
import { MOTO_REPORT_ID } from '../../../utils/motos'
import { motoMarketReportOf, type MotoMarketReport } from '../../../utils/motosReport'

/**
 * El informe ENTERO del mercado de motos usadas, para `/mercado-de-motos-usadas-uruguay`.
 *
 * `/api/motos/informe` sirve el recorte que dibuja el bloque «El mercado en números» del
 * directorio (cilindradas, tipos y tramos). Esta ruta sirve el informe completo —marcas,
 * combustible, quién vende, depreciación por modelo, los modelos de cada tramo y los `caveats` que
 * escribe el propio job—, proyectado campo por campo por `motoMarketReportOf`.
 *
 * Es una ruta aparte y no un parámetro de la otra a propósito: el directorio pide su recorte en
 * paralelo con el listado y con un tope de 2,5 s, y no tiene por qué pagar el peso del informe
 * entero para dibujar tres listas.
 *
 * Un fallo devuelve `null` con `no-store` y la página dibuja «se está calculando»: es el único
 * estado que existe el día del deploy, antes de que el job corra por primera vez.
 */
export default defineEventHandler(async (event): Promise<MotoMarketReport | null> => {
  try {
    await connectDb()
    const doc = (await MotoMarketSnapshotModel.findOne({ key: MOTO_REPORT_ID })
      .select({ _id: 0, snapshot: 1, generatedAt: 1 })
      .lean()
      .maxTimeMS(5_000)) as { generatedAt?: string; snapshot?: { report?: unknown } } | null
    const report = motoMarketReportOf(doc?.snapshot?.report ?? null)
    // El informe trae su propia fecha; la del documento es el respaldo si el job no la escribió.
    const payload =
      report && report.generatedAt === ''
        ? { ...report, generatedAt: String(doc?.generatedAt ?? '') }
        : report
    setResponseHeader(
      event,
      'cache-control',
      payload ? 'public, max-age=600, s-maxage=600, stale-while-revalidate=86400' : 'no-store'
    )
    return payload
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return null
  }
})
