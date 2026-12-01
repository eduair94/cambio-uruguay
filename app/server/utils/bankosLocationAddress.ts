// La dirección aproximada de un local del catálogo de descuentos, calculada desde su punto.
//
// POR QUÉ HACE FALTA. El catálogo trae coordenadas y nada más: ni calle ni número. Para quien abre
// la página de un local desde el teléfono, "-34,9175; -56,1590" no dice si es el de la vuelta. La
// geocodificación inversa del proxy de Google del sitio (el mismo de /api/rentals/geocode) la
// contesta en ~0,3 s.
//
// POR QUÉ SE GUARDA. Son ~4.900 locales y cada consulta es una llamada del proxy. La respuesta se
// guarda en Mongo (`bankoslocationaddresses`, compartida por los dos workers y entre deploys) y en
// memoria; un local se geocodifica una vez en la vida salvo que el catálogo mueva su punto. Además
// cada worker tiene un tope por hora, así un rastreador que recorre todos los locales seguidos no
// vacía la cuota de nadie: pasado el tope la página muestra coordenadas y "Cómo llegar".
//
// La dirección es APROXIMADA y la página lo dice: es la calle que Google ubica en ese punto, no la
// que publica el comercio. Nunca se loguea ni la dirección ni la coordenada.
import { BankosLocationAddressModel } from '../models/BankosLocationAddress'
import { connectDb } from './db'
import { GEOCODER_URL } from './rentalGeocode'
import { shortAddress } from '../../utils/bankosBrandDetail'
import { distanceMeters } from '../../utils/bankosNearby'

export interface BankosAddressPoint {
  locationId: string
  lat: number
  lng: number
}

export interface BankosAddressEntry {
  lat: number
  lng: number
  status: 'ok' | 'none' | 'error'
  address: string | null
  fetchedAt: number
}

const DAY = 24 * 60 * 60 * 1000
/** Una falla se reintenta al día; "no hay nada cerca" a los 90 días. */
const RETRY_AFTER = { ok: Infinity, none: 90 * DAY, error: DAY } as const
/** Si el catálogo movió el punto más que esto, la dirección guardada ya no es la del local. */
const MOVED_M = 60
const HOURLY_BUDGET = 300
const MEMORY_MAX = 6000
const DB_TIMEOUT_MS = 1500

const memory = new Map<string, BankosAddressEntry>()
const inFlight = new Map<string, Promise<BankosAddressEntry | null>>()
let budget = { windowStart: Date.now(), used: 0 }

function remember(id: string, entry: BankosAddressEntry) {
  if (memory.size >= MEMORY_MAX) {
    const oldest = memory.keys().next().value
    if (oldest !== undefined) memory.delete(oldest)
  }
  memory.set(id, entry)
}

function usable(entry: BankosAddressEntry | undefined, point: BankosAddressPoint): boolean {
  if (!entry) return false
  if (distanceMeters(entry.lat, entry.lng, point.lat, point.lng) > MOVED_M) return false
  return Date.now() - entry.fetchedAt < RETRY_AFTER[entry.status]
}

function takeBudget(): boolean {
  const now = Date.now()
  if (now - budget.windowStart > 60 * 60 * 1000) budget = { windowStart: now, used: 0 }
  if (budget.used >= HOURLY_BUDGET) return false
  budget.used += 1
  return true
}

/**
 * Las direcciones ya guardadas (memoria y Mongo), sin llamar a Google. Nunca lanza, salvo con
 * `strict` (el sitemap): ahí una base lenta tiene que ser un error y no "ningún local tiene
 * dirección", que sacaría del sitemap todas las páginas de local de una vez.
 */
export async function cachedBankosAddresses(
  points: readonly BankosAddressPoint[],
  opts: { timeoutMs?: number; strict?: boolean } = {}
): Promise<Map<string, BankosAddressEntry>> {
  const out = new Map<string, BankosAddressEntry>()
  const missing: BankosAddressPoint[] = []
  for (const p of points) {
    const hit = memory.get(p.locationId)
    if (usable(hit, p)) out.set(p.locationId, hit!)
    else missing.push(p)
  }
  if (!missing.length) return out
  try {
    await connectDb()
    const docs = await BankosLocationAddressModel.find(
      { locationId: { $in: missing.map(p => p.locationId) } },
      { _id: 0, locationId: 1, lat: 1, lng: 1, status: 1, address: 1, fetchedAt: 1 }
    )
      .maxTimeMS(opts.timeoutMs ?? DB_TIMEOUT_MS)
      .lean()
    const byId = new Map(missing.map(p => [p.locationId, p]))
    for (const doc of docs) {
      const entry: BankosAddressEntry = {
        lat: doc.lat,
        lng: doc.lng,
        status: doc.status,
        address: doc.address ?? null,
        fetchedAt: new Date(doc.fetchedAt).getTime(),
      }
      const point = byId.get(doc.locationId)
      if (point && usable(entry, point)) {
        remember(doc.locationId, entry)
        out.set(doc.locationId, entry)
      }
    }
  } catch (err) {
    if (opts.strict) throw err
    /* Mongo lento o caído: la página sigue con coordenadas */
  }
  return out
}

/** Elige el resultado más preciso: una dirección con número antes que una calle o un barrio. */
function pickFormatted(results: unknown[]): string | null {
  const rank = (types: string[]) =>
    types.includes('street_address') || types.includes('premise')
      ? 0
      : types.includes('route') || types.includes('intersection')
        ? 1
        : types.includes('point_of_interest') || types.includes('establishment')
          ? 2
          : 3
  let best: { r: number; text: string } | null = null
  for (const raw of results) {
    const res = raw as { formatted_address?: unknown; types?: unknown }
    if (typeof res?.formatted_address !== 'string') continue
    const types = Array.isArray(res.types) ? (res.types as string[]) : []
    const r = rank(types)
    if (!best || r < best.r) best = { r, text: res.formatted_address }
  }
  return best?.text ?? null
}

async function geocode(
  point: BankosAddressPoint,
  timeoutMs: number
): Promise<Omit<BankosAddressEntry, 'fetchedAt'>> {
  const url = new URL('/geocode', GEOCODER_URL)
  url.search = new URLSearchParams({
    latlng: `${point.lat},${point.lng}`,
    language: 'es',
  }).toString()
  const base = { lat: point.lat, lng: point.lng }
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'CambioUruguay/1.0 (+https://cambio-uruguay.com)',
      },
    })
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined)
      return { ...base, status: 'error', address: null }
    }
    const body = (await res.json()) as { status?: unknown; results?: unknown }
    if (body?.status === 'ZERO_RESULTS') return { ...base, status: 'none', address: null }
    if (body?.status !== 'OK' || !Array.isArray(body.results)) {
      return { ...base, status: 'error', address: null }
    }
    const address = shortAddress(pickFormatted(body.results))
    return address ? { ...base, status: 'ok', address } : { ...base, status: 'none', address: null }
  } catch {
    return { ...base, status: 'error', address: null }
  }
}

async function store(locationId: string, entry: BankosAddressEntry) {
  remember(locationId, entry)
  try {
    await connectDb()
    await BankosLocationAddressModel.updateOne(
      { locationId },
      {
        $set: {
          lat: entry.lat,
          lng: entry.lng,
          status: entry.status,
          address: entry.address,
          fetchedAt: new Date(entry.fetchedAt),
        },
      },
      { upsert: true }
    )
  } catch {
    /* la memoria alcanza hasta el próximo intento */
  }
}

/**
 * La dirección de UN local: guardada si existe; si no, una consulta a Google (dentro del tope por
 * hora) que se guarda. Null cuando no hay dirección: la página muestra coordenadas. Nunca lanza.
 */
export async function bankosLocationAddress(
  point: BankosAddressPoint,
  timeoutMs = 2500
): Promise<string | null> {
  const cached = (await cachedBankosAddresses([point])).get(point.locationId)
  if (cached) return cached.status === 'ok' ? cached.address : null
  const pending = inFlight.get(point.locationId)
  if (pending) return (await pending)?.address ?? null
  if (!takeBudget()) return null
  const job = (async () => {
    const result = await geocode(point, timeoutMs)
    const entry: BankosAddressEntry = { ...result, fetchedAt: Date.now() }
    await store(point.locationId, entry)
    return entry
  })().finally(() => inFlight.delete(point.locationId))
  inFlight.set(point.locationId, job)
  const entry = await job
  return entry?.status === 'ok' ? entry.address : null
}

/**
 * Completa en segundo plano hasta `max` locales sin dirección guardada, de a uno. La página de una
 * marca lo dispara sin esperarlo: la lista de sus locales gana direcciones visita a visita
 * sin hacer esperar a nadie.
 */
export async function fillBankosAddresses(
  points: readonly BankosAddressPoint[],
  known: ReadonlyMap<string, unknown>,
  max = 8
): Promise<void> {
  let done = 0
  for (const point of points) {
    if (done >= max) break
    if (known.has(point.locationId) || inFlight.has(point.locationId)) continue
    done += 1
    await bankosLocationAddress(point, 4000)
  }
}
