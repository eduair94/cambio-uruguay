// La foto de la tarjeta de un negocio: la que él mismo subió a Google Maps. El job guarda sólo la referencia; la
// imagen se le pide a Google la primera vez del día que alguien la mira, y al otro día se borra. Google cobra cada
// pedido (US$ 7 los mil después de los primeros mil del mes): los topes son de todo el sitio.
import { BusinessPlaceModel } from '../models/BusinessPlace'
import { PlacePhotoModel } from '../models/PlacePhoto'
import { RentalAlertQuotaModel } from '../models/RentalAlertQuota'
import { connectDb } from './db'
import { fetchPlacePhoto, googlePlacesBase } from './googlePlaces'

const PER_DAY = 200
const PER_MONTH = 3_000
const WIDTH = 640
const MAX_BYTES = 1_000_000
const HOUR = 3_600_000

export interface PlacePhoto {
  bytes: Uint8Array
  type: string
}

/** El tipo que dicen los primeros bytes; null si no es una foto que un navegador dibuje. */
export function imageType(bytes: Uint8Array): string | null {
  const starts = (...head: number[]) => head.every((byte, index) => bytes[index] === byte)
  if (starts(0xff, 0xd8)) return 'image/jpeg'
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp'
  return null
}

/** Google no reconoce la referencia. El proxy contesta 500 y pone el estado de Google en el texto. */
export function isUnknownReference(error: unknown): boolean {
  const { data } = (error ?? {}) as { data?: unknown }
  const text =
    data instanceof ArrayBuffer ? new TextDecoder().decode(data) : JSON.stringify(data ?? '')
  return /status code 40[04]/.test(text)
}

async function underCap(now: Date): Promise<boolean> {
  const month = now.toISOString().slice(0, 7)
  const day = now.toISOString().slice(0, 10)
  for (const [period, cap, hours] of [
    [day, PER_DAY, 48],
    [month, PER_MONTH, 24 * 32],
  ] as const) {
    const used = await RentalAlertQuotaModel.findOneAndUpdate(
      { _id: `place-photo:${period}` },
      {
        $inc: { attempts: 1 },
        $setOnInsert: { expiresAt: new Date(now.getTime() + hours * HOUR) },
      },
      { upsert: true, returnDocument: 'after' }
    ).lean()
    if (!used || used.attempts > cap) return false
  }
  return true
}

async function readPhoto(
  rubro: string,
  placeId: string,
  mayAsk: () => boolean
): Promise<PlacePhoto | 'later' | null> {
  await connectDb()
  const _id = `${rubro}/${placeId}`
  const now = new Date()
  // El vencimiento de Mongo pasa cada un minuto: lo ya vencido no cuenta.
  const kept = await PlacePhotoModel.findOne({ _id, expiresAt: { $gt: now } })
  if (kept) return kept.bytes && kept.type ? { bytes: kept.bytes, type: kept.type } : null

  const place = await BusinessPlaceModel.findOne({ rubro, placeId })
    .select({ 'details.photo': 1 })
    .lean()
  const reference = place?.details?.photo
  const base = googlePlacesBase()
  if (!reference || !base) return null
  if (!mayAsk()) return 'later'
  if (!(await underCap(now))) return null

  let photo: PlacePhoto | null = null
  try {
    const bytes = await fetchPlacePhoto(base, reference, WIDTH)
    const type = imageType(bytes)
    if (type && bytes.length <= MAX_BYTES) photo = { bytes, type }
  } catch (error) {
    if (isUnknownReference(error))
      await BusinessPlaceModel.updateOne(
        { rubro, placeId, 'details.photo': reference },
        { $unset: { 'details.photo': 1 } }
      )
    else console.warn(`[negocios] Google no dio la foto de ${_id}`)
  }
  await PlacePhotoModel.updateOne(
    { _id },
    {
      $set: {
        bytes: photo ? Buffer.from(photo.bytes) : null,
        type: photo?.type ?? null,
        expiresAt: new Date(now.getTime() + (photo ? 24 : 1) * HOUR),
      },
    },
    { upsert: true }
  )
  return photo
}

const pending = new Map<string, Promise<PlacePhoto | 'later' | null>>()
/**
 * null si no tiene, si Google no la dio o si se llegó al tope del sitio; `later` si `mayAsk` no deja preguntarle a
 * Google ahora. Una copia guardada sale siempre. Dos pedidos a la vez son uno.
 */
export function negocioPhoto(
  rubro: string,
  placeId: string,
  mayAsk: () => boolean
): Promise<PlacePhoto | 'later' | null> {
  const key = `${rubro}/${placeId}`
  const running =
    pending.get(key) ?? readPhoto(rubro, placeId, mayAsk).finally(() => pending.delete(key))
  pending.set(key, running)
  return running
}
