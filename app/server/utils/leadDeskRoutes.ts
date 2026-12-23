// Las dos rutas de cada mesa de contactos (la lista y la descarga) escritas una vez: el límite por
// IP, el permiso del número completo, la paginación y los tres formatos son de la casa; cada mesa
// pone su consulta, sus columnas y su nombre. Ver docs/app/PROPERTY_LEADS.md.
import type { H3Event } from 'h3'
import { LEAD_PAGE_MAX, leadExportLimits, presentLeadRow } from '../../utils/propertyLeads'
import { carContactRateOk } from './carContacts'
import { connectDb } from './db'
import {
  advertiserCsv,
  advertiserVcf,
  csvDocument,
  exportFormat,
  exportPhone,
  groupAdvertisers,
  sendFile,
  type AdvertiserInput,
} from './leadExport'
import { leadAccess } from './propertyLeadAccess'

type Pipeline = Record<string, unknown>[]
type Facet<Row> = { rows?: Row[]; total?: { n: number }[] }

/** Lo que hace falta de un modelo: correr la tubería de la mesa, que termina en `$facet`. */
interface Aggregates {
  aggregate(pipeline: any[]): { exec(): Promise<any[]> }
}

interface LeadSource {
  model: Aggregates
  /** La MISMA tubería para la tabla y la descarga: lo que se baja es lo que se está mirando. */
  pipeline(event: H3Event, skip: number | null, limit: number): Pipeline
}

export interface LeadExport<Row> {
  /** `inmobiliarios`, `autos`, `productos`: el nombre del archivo. */
  file: string
  /** Lo que acompaña al nombre en la libreta del celular. */
  label: string
  header: readonly string[]
  /** Las celdas de una fila; `phone` y `masked` ya vienen con el permiso aplicado. */
  cells(row: Row, phone: string, masked: string): unknown[]
  advertiser(row: Row): AdvertiserInput
}

type Bucket = Map<string, { count: number; resetAt: number }>

export function leadListRoute<Row extends { phone: string }>(
  source: LeadSource,
  /** Lo que una mesa agrega a la respuesta (los rubros de productos). */
  extra?: () => Promise<Record<string, unknown>>
) {
  const bucket: Bucket = new Map()
  return defineEventHandler(async event => {
    const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
    if (!carContactRateOk(bucket, ip, 120, 60_000)) {
      throw createError({
        statusCode: 429,
        statusMessage: 'Demasiadas consultas; probá en un minuto.',
      })
    }
    const query = getQuery(event)
    const page = Math.max(1, Number(query.page) || 1)
    const perPage = Math.min(LEAD_PAGE_MAX, Math.max(5, Number(query.perPage) || 25))
    const access = await leadAccess(event)

    await connectDb()
    const [[result], more] = await Promise.all([
      source.model
        .aggregate(source.pipeline(event, (page - 1) * perPage, perPage))
        .exec() as Promise<Facet<Row>[]>,
      extra?.(),
    ])
    const total = result?.total?.[0]?.n ?? 0

    setResponseHeader(event, 'cache-control', 'private, no-store')
    return {
      rows: (result?.rows ?? []).map(row => presentLeadRow(row, access.full)),
      total,
      page,
      perPage,
      pages: Math.max(1, Math.ceil(total / perPage)),
      access,
      generatedAt: new Date().toISOString(),
      ...more,
    }
  })
}

export function leadExportRoute<Row extends { phone: string }>(
  source: LeadSource,
  file: LeadExport<Row>
) {
  const downloads: Bucket = new Map()
  return defineEventHandler(async event => {
    const format = exportFormat(getQuery(event).format)
    const access = await leadAccess(event)
    if (format === 'vcf' && !access.full) {
      throw createError({
        statusCode: 403,
        statusMessage: 'La libreta de contactos se descarga con el aporte sin anuncios.',
      })
    }
    const limits = leadExportLimits(access.tier)
    const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'anon'
    // Separate counters per tier: a donor who reaches Empresa mid-hour starts on the bigger budget.
    if (!carContactRateOk(downloads, `${access.tier}:${ip}`, limits.perHour, 3_600_000)) {
      throw createError({
        statusCode: 429,
        statusMessage: 'Demasiadas descargas; probá en una hora.',
      })
    }

    await connectDb()
    const [result] = (await source.model
      .aggregate(source.pipeline(event, null, limits.rows))
      .exec()) as Facet<Row>[]
    const rows = result?.rows ?? []
    const day = new Date().toISOString().slice(0, 10)

    if (format === 'vcf') {
      return sendFile(
        event,
        advertiserVcf(groupAdvertisers(rows.map(file.advertiser)), file.label),
        'text/vcard; charset=utf-8',
        `contactos-${file.file}-${day}.vcf`
      )
    }
    if (format === 'advertisers') {
      return sendFile(
        event,
        advertiserCsv(groupAdvertisers(rows.map(file.advertiser)), access.full),
        'text/csv; charset=utf-8',
        `anunciantes-${file.file}-${day}.csv`
      )
    }
    const body = csvDocument(
      file.header,
      rows.map(row => {
        const { phone, masked } = exportPhone(row.phone, access.full)
        return file.cells(row, phone, masked)
      })
    )
    return sendFile(event, body, 'text/csv; charset=utf-8', `contactos-${file.file}-${day}.csv`)
  })
}
