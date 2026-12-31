// The table of the panel as a file, with the same filters. Plans Completo and Empresa.
import {
  PANEL_OPERATION_LABEL,
  type PanelHome,
  panelQueryOf,
  panelWeeks,
  panelWeeksRange,
  propertyPanelReportPath,
} from '../../../../utils/propertyPanel'
import { connectDb } from '../../../utils/db'
import { csvDocument, sendFile } from '../../../utils/leadExport'
import { panelSession } from '../../../utils/propertyPanelFollows'
import { panelExport } from '../../../utils/propertyPanelReply'

/** The whole portfolio of the largest agency is 2.569 adverts. */
const MOST = 20_000
const HEADER = [
  'operacion',
  'titulo',
  'departamento',
  'barrio',
  'tipo',
  'dormitorios',
  'superficie_m2',
  'pide',
  'moneda',
  'pide_usd',
  'estimado_usd',
  'desde_usd',
  'hasta_usd',
  'diferencia_pct',
  'parecidas',
  'semanas_publicada',
  'suele_tardar_semanas',
  'ultimo_cambio_pct',
  'fecha_cambio',
  'portales',
  'inmobiliaria',
  'inmobiliaria_deducida',
  'aviso',
  'informe',
]
/** A title that starts like a formula would run when the file is opened in Excel. */
const plain = (text: string): string => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text)

/** Excel in Spanish reads «12.3» as text. */
const decimal = (cell: unknown): unknown =>
  typeof cell === 'number' ? String(cell).replace('.', ',') : cell

const line = (home: PanelHome, site: string): unknown[] => [
  PANEL_OPERATION_LABEL[home.operation],
  plain(home.title),
  plain(home.department),
  plain(home.neighborhood),
  home.propertyType,
  home.bedrooms,
  home.areaM2,
  home.price.amount,
  home.price.currency,
  home.priceUsd,
  home.estimate?.usd,
  home.estimate?.lowUsd,
  home.estimate?.highUsd,
  home.estimate?.gapPct,
  home.estimate?.n,
  home.days === null ? null : panelWeeks(home.days),
  panelWeeksRange(home.time),
  home.lastPct,
  home.changedOn,
  home.portals.join(', '),
  plain(home.agency?.name ?? ''),
  home.agency && (home.agency.deduced ? 'si' : 'no'),
  home.url,
  `${site}${propertyPanelReportPath(home.id)}`,
]

export default defineEventHandler(async event => {
  const { uid, plan } = await panelSession(event)
  if (plan === 'gratis') {
    throw createError({
      statusCode: 403,
      statusMessage: 'La descarga viene con el plan Completo.',
    })
  }
  await connectDb()
  const { homes } = await panelExport(uid, plan, panelQueryOf(getQuery(event)), MOST)
  const body = csvDocument(
    HEADER,
    homes.map(home => line(home, 'https://cambio-uruguay.com').map(decimal))
  )
  const day = new Date().toISOString().slice(0, 10)
  return sendFile(event, body, 'text/csv; charset=utf-8', `panel-inmobiliario-${day}.csv`)
})
