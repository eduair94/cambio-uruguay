// Subir la factura de UTE a la calculadora solar: qué archivos se aceptan, cómo se preparan en el
// navegador y qué se le dice a la persona cuando algo no sale. Lo comparten el componente
// (components/solar/UteBillUpload.vue) y el endpoint (server/api/solar/factura.post.ts).
import { requestErrorReasons } from './proofOfWork'
import { prepareScreenshot, type ShotPrepError, type ShotSteps } from './screenshotPrep'
import { SITE_REVIEW_SHOT_TYPES } from './siteReview'
import type { UteBillDoubtReason, UteBillReading } from './uteBillReading'

export const UTE_BILL_PAGES_MAX = 3
/** El PDF que manda UTE pesa menos de 1 MB; con más que esto es un escaneo pesado. */
export const UTE_BILL_PDF_MAX_BYTES = 4_000_000
/** Tres fotos ya achicadas (reviewShots.ts: 1,5 MB cada una) en base64, y un poco más. */
export const UTE_BILL_BODY_MAX_BYTES = 6_300_000
export const UTE_BILL_ACCEPT = [...SITE_REVIEW_SHOT_TYPES, 'application/pdf'].join(',')

/** Lo que contesta el endpoint. `unavailable`: hoy no se puede leer; `unreadable`: el archivo no se abre. */
export interface UteBillResponse {
  status: 'ok' | 'unavailable' | 'unreadable'
  reading: UteBillReading
}

// ── Preparar los archivos (sólo navegador) ───────────────────────────────────────────────────

export interface UteBillPage {
  kind: 'pdf' | 'image'
  dataUrl: string
}

/** La letra de una factura es chica: más grande que una captura de pantalla. */
const PAGE_STEPS: ShotSteps = [
  [2000, 0.82],
  [2000, 0.7],
  [1600, 0.7],
]

const PAGE_ERRORS: Record<ShotPrepError, string> = {
  type: 'Ese archivo no es una foto (JPG, PNG o WebP) ni un PDF.',
  'too-big': 'La foto pesa más de 10 MB. Probá con una captura de pantalla.',
  unreadable: 'No pudimos abrir ese archivo.',
  'still-big': 'La foto sigue pesando demasiado. Probá con un recorte.',
}

const isPdfFile = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name)

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

/** Una página lista para mandar, o el mensaje de por qué no. */
export async function prepareUteBillPage(file: File): Promise<UteBillPage | string> {
  if (!isPdfFile(file)) {
    const shot = await prepareScreenshot(file, PAGE_STEPS)
    return typeof shot === 'string' ? PAGE_ERRORS[shot] : { kind: 'image', dataUrl: shot.dataUrl }
  }
  if (file.size > UTE_BILL_PDF_MAX_BYTES)
    return 'El PDF pesa más de 4 MB. Probá con una foto o una captura de la primera página.'
  try {
    return { kind: 'pdf', dataUrl: await readAsDataUrl(file) }
  } catch {
    return PAGE_ERRORS.unreadable
  }
}

/** Un PDF o hasta tres fotos: un PDF reemplaza lo elegido, y una foto reemplaza al PDF. */
export function addUteBillPage(pages: readonly UteBillPage[], page: UteBillPage): UteBillPage[] {
  if (page.kind === 'pdf') return [page]
  return [...pages.filter(item => item.kind === 'image'), page].slice(0, UTE_BILL_PAGES_MAX)
}

// ── Qué se dice ──────────────────────────────────────────────────────────────────────────────

const BY_HAND = 'Completá los datos a mano: están en la primera página.'

/** Por qué falló el pedido, dicho para la persona. Siempre termina en escribir los datos. */
export function uteBillFailure(error: unknown): string {
  const { statusCode, response } = (error ?? {}) as {
    statusCode?: number
    response?: { status?: number }
  }
  const status = statusCode ?? response?.status
  const reasons = requestErrorReasons(error)
  const said = (prefix: string) => reasons.some(reason => reason.startsWith(prefix))
  if (status === 429) return `Ya leímos varias facturas desde tu conexión. ${BY_HAND}`
  if (said('bot-check')) return `No pudimos comprobar que no sos un robot. ${BY_HAND}`
  if (status === 413 || said('bill:size')) return `El archivo pesa demasiado. ${BY_HAND}`
  if (said('bill:')) return `No pudimos abrir ese archivo. ${BY_HAND}`
  return `Ahora no podemos leer la factura. ${BY_HAND}`
}

export const UTE_BILL_STATUS_MESSAGE: Record<UteBillResponse['status'], string> = {
  ok: `No encontramos los datos de consumo en ese archivo. ${BY_HAND}`,
  unavailable: `Ahora no podemos leer la factura. ${BY_HAND}`,
  unreadable: `No pudimos abrir el PDF: puede estar dañado o tener contraseña. ${BY_HAND}`,
}

/** Qué revisar en un campo que no cierra con los demás. */
export const UTE_BILL_DOUBT_MESSAGE: Record<UteBillDoubtReason, string> = {
  'bands-sum': 'Las franjas no suman el total de kWh.',
  'missing-band': 'Falta esta franja.',
  'tariff-power': 'Esa tarifa no se ofrece con esta potencia.',
  'period-length': 'El período no es de un mes.',
  amount: 'No coincide con ese consumo. Fijate que no sume deuda anterior.',
  history: 'El último mes no coincide con el total de kWh.',
}
