// Lectura de `bankbenefitsnapshots` (lo escribe el job del backend `currency-bank-benefits`): tope
// y vigencia de los descuentos con tarjeta. El documento crudo por proceso, con TTL de 30 min (el
// job corre una vez por día); lo vigente se decide en cada pedido, así un beneficio que vence hoy a
// medianoche deja de salir sin esperar al job. Si la base falla, vacío: la página sigue andando sin
// topes, nunca se cae por esto.
import { connectDb } from './db'
import { BankBenefitSnapshotModel } from '../models/BankBenefitSnapshot'
import { toBankTermsResponse, type BankTermsResponse } from '../../utils/bankosTerms'

const TTL_MS = 30 * 60 * 1000
const FAILURE_TTL_MS = 60 * 1000
let cache: { doc: unknown; ts: number; ttl: number } | null = null
let inflight: Promise<unknown> | null = null

async function loadDoc(): Promise<unknown> {
  await connectDb()
  return BankBenefitSnapshotModel.findOne({ key: 'latest' }, { _id: 0, generatedAt: 1, terms: 1 })
    .lean()
    .maxTimeMS(8000)
}

/** Las condiciones vigentes AHORA. Nunca tira: sin base, sin condiciones. */
export async function getBankTerms(now: Date = new Date()): Promise<BankTermsResponse> {
  if (!cache || Date.now() - cache.ts >= cache.ttl) {
    if (!inflight) {
      inflight = loadDoc()
        .then(doc => {
          cache = { doc, ts: Date.now(), ttl: TTL_MS }
          return doc
        })
        .catch(err => {
          console.warn('[bankos-terms] read failed:', (err as Error)?.message || err)
          cache = { doc: cache?.doc ?? null, ts: Date.now(), ttl: FAILURE_TTL_MS }
          return cache.doc
        })
        .finally(() => {
          inflight = null
        })
    }
    await inflight
  }
  return toBankTermsResponse(cache?.doc, now)
}
