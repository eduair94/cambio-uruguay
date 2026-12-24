import {
  createIneRentLookup,
  INE_RENTS_BAKED,
  newestIneRents,
  type IneRentLookup,
  type IneRentSnapshot,
} from '../../utils/ineBarrioRents'
import { IneRentSnapshotModel } from '../models/IneRentSnapshot'
import { connectDb } from './db'

/** El job que la escribe es diario y el dato, mensual: una lectura por hora y por proceso alcanza. */
const CACHE_MS = 60 * 60 * 1000
/** Una base caída no puede dejar la foto horneada pegada una hora. */
const RETRY_MS = 60 * 1000

/**
 * El alquiler firmado por barrio, de la base si el job ya lo escribió y si no de la foto horneada.
 * Nunca rechaza: una lectura fallida vale "la foto horneada", que lleva su propio período.
 */
export function createIneRentReader(find: () => Promise<Partial<IneRentSnapshot> | null>) {
  let cached: { expires: number; lookup: IneRentLookup } | null = null
  let pending: Promise<IneRentLookup> | null = null

  return (now: number = Date.now()): Promise<IneRentLookup> => {
    if (cached && cached.expires > now) return Promise.resolve(cached.lookup)
    if (pending) return pending
    pending = Promise.resolve()
      .then(find)
      .then(doc => ({ snapshot: newestIneRents(doc), ttl: CACHE_MS }))
      .catch(error => {
        console.error('[ine-rents] snapshot unavailable', error)
        return { snapshot: INE_RENTS_BAKED, ttl: RETRY_MS }
      })
      .then(({ snapshot, ttl }) => {
        const lookup = createIneRentLookup(snapshot)
        cached = { expires: now + ttl, lookup }
        return lookup
      })
      .finally(() => {
        pending = null
      })
    return pending
  }
}

export const loadIneRentLookup = createIneRentReader(async () => {
  await connectDb()
  return IneRentSnapshotModel.findOne({ key: 'montevideo' })
    .select({ _id: 0, period: 1, previousPeriod: 1, readAt: 1, montevideo: 1, barrios: 1 })
    .maxTimeMS(2000)
    .lean<IneRentSnapshot>()
})
