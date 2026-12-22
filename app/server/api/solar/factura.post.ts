// La factura de UTE que alguien sube a la calculadora solar (components/solar/UteBillUpload.vue): hasta
// tres fotos o un PDF, y vuelven sólo los datos de consumo (utils/uteBillReading.ts).
//
// Una factura trae nombre, dirección, cuenta y documento. Acá no se guarda, no se manda por correo ni
// por Telegram y no se registra: pasa al backend (classes/utebill/), que la lee en memoria, y la
// respuesta vuelve por la lista de permitidos. Un error del backend contesta «no disponible» en vez de
// un 5xx, así ni Sentry ni los registros reciben nada de este pedido.
//
// Es público y anónimo, y una foto gasta crédito de IA: las mismas guardas que site-review (límite por
// IP y tope de cuerpos a la vez ANTES de leer nada, campo trampa, prueba de trabajo de un solo uso) y,
// en el backend, un tope de lecturas con IA por día.
import { apiAdminFetch } from '../../utils/apiAdmin'
import { requireProofOfWork } from '../../utils/botCheck'
import { readBoundedJsonBody } from '../../utils/boundedJsonBody'
import { carContactRateOk } from '../../utils/carContacts'
import { decodeDataUrl, validateReviewShot } from '../../utils/reviewShots'
import { emptyUteBillReading, sanitizeUteBillReading } from '../../../utils/uteBillReading'
import {
  UTE_BILL_BODY_MAX_BYTES,
  UTE_BILL_PAGES_MAX,
  UTE_BILL_PDF_MAX_BYTES,
  type UteBillResponse,
} from '../../../utils/uteBillUpload'

const perMinute = new Map<string, { count: number; resetAt: number }>()
const perDay = new Map<string, { count: number; resetAt: number }>()

/** Facturas en curso en este proceso: cada una ocupa memoria hasta que el backend contesta. */
const MAX_ACTIVE = 4
let active = 0

/** Lo que tarda el backend como mucho: abrir el PDF (8 s) y la lectura con IA (40 s). */
const BACKEND_TIMEOUT_MS = 52_000

/** Los archivos en base64, revisados por sus bytes y las fotos sin metadatos, o por qué no. */
function billFiles(input: unknown): { files: string[] } | { error: string } {
  if (!Array.isArray(input) || !input.length || input.length > UTE_BILL_PAGES_MAX)
    return { error: 'count' }
  const pdf = decodeDataUrl(input[0], UTE_BILL_PDF_MAX_BYTES)
  if (pdf?.toString('latin1', 0, 5) === '%PDF-')
    return input.length === 1 ? { files: [pdf.toString('base64')] } : { error: 'count' }
  const files: string[] = []
  for (const value of input) {
    const shot = validateReviewShot(value)
    if ('error' in shot) return { error: shot.error }
    files.push(shot.data.toString('base64'))
  }
  return { files }
}

async function readBill(files: string[]): Promise<UteBillResponse> {
  try {
    const answer = await apiAdminFetch<{ status?: unknown; reading?: unknown }>('/admin/ute-bill', {
      method: 'POST',
      body: { files },
      timeoutMs: BACKEND_TIMEOUT_MS,
    })
    const status =
      answer.status === 'ok' || answer.status === 'unreadable' ? answer.status : 'unavailable'
    return { status, reading: sanitizeUteBillReading(answer.reading) }
  } catch {
    return { status: 'unavailable', reading: emptyUteBillReading() }
  }
}

export default defineEventHandler(async (event): Promise<UteBillResponse> => {
  setResponseHeaders(event, {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
    'referrer-policy': 'no-referrer',
  })
  // Primero el encabezado de Cloudflare: el cliente no lo puede escribir, y X-Forwarded-For sí.
  const ip =
    String(getRequestHeader(event, 'cf-connecting-ip') || '').trim() ||
    getRequestIP(event, { xForwardedFor: true }) ||
    'unknown'
  if (!carContactRateOk(perMinute, ip, 4, 60_000) || !carContactRateOk(perDay, ip, 20, 86_400_000))
    throw createError({ statusCode: 429, statusMessage: 'Too many bills' })
  if (active >= MAX_ACTIVE) throw createError({ statusCode: 503, statusMessage: 'Busy, try again' })

  active++
  try {
    const body = (await readBoundedJsonBody(event, {
      maxBytes: UTE_BILL_BODY_MAX_BYTES,
      timeoutMs: 30_000,
      fail: status =>
        createError({
          statusCode: status,
          statusMessage: status === 413 ? 'bill:size' : 'Invalid bill',
        }),
    })) as Record<string, unknown> | null
    if (!body || typeof body !== 'object' || Array.isArray(body))
      throw createError({ statusCode: 400, statusMessage: 'Invalid bill' })
    // Campo trampa: una persona no lo ve.
    if (body.website) return { status: 'unavailable', reading: emptyUteBillReading() }
    const bill = billFiles(body.files)
    if ('error' in bill) throw createError({ statusCode: 400, statusMessage: `bill:${bill.error}` })
    // Después de revisar los archivos: un archivo rechazado no gasta la prueba.
    await requireProofOfWork(body.pow)
    return await readBill(bill.files)
  } finally {
    active--
  }
})
