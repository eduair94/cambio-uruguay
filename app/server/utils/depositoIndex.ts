import {
  type DepositoIndex,
  type DepositoMetaDoc,
  type StoredDeposito,
  depositoWords,
} from '../../utils/depositos'
import { connectDb } from './db'

/** Con qué el job marca su documento (`DEPOSITO_META_KEY`, classes/depositos/store.ts). */
const META = { key: 'uy' }
/** Cada cuánto un proceso pregunta si hay otra publicación (un documento chico). */
const CHECK_MS = 60_000
/** Varias veces lo que publica una corrida. */
const MAX_ROWS = 6_000

const indexOf = (rows: readonly StoredDeposito[], meta: DepositoMetaDoc): DepositoIndex => ({
  rows,
  texts: new Map(rows.map(row => [row.listingId, depositoWords(row)])),
  meta,
})

let current: DepositoIndex | null = null
let checkedAt = 0
let loading: Promise<DepositoIndex | null> | null = null

async function load(): Promise<DepositoIndex | null> {
  const { connection } = await connectDb()
  const meta = await connection
    .collection('depositometas')
    .findOne<DepositoMetaDoc>(META, { projection: { _id: 0 }, maxTimeMS: 5_000 })
  checkedAt = Date.now()
  if (!meta || current?.meta.generatedAt === meta.generatedAt) return current
  const rows = await connection
    .collection('depositolistings')
    .find<StoredDeposito>({}, { projection: { _id: 0, hash: 0, original: 0 }, maxTimeMS: 15_000 })
    .limit(MAX_ROWS)
    .toArray()
  current = indexOf(rows, meta)
  return current
}

/**
 * El directorio de depósitos en memoria (unas 1.500 propiedades con su texto, 4 MB): se lee una vez por
 * publicación del job y cada búsqueda es una pasada. Nadie espera una publicación nueva: mientras se
 * lee, contesta la anterior. `null` hasta que el job publica por primera vez.
 */
export async function readDepositoIndex(): Promise<DepositoIndex | null> {
  if (import.meta.dev && process.env.DEPOSITOS_PREVIEW_FILE) return preview()
  if (current && Date.now() - checkedAt < CHECK_MS) return current
  loading ??= load().finally(() => {
    loading = null
  })
  if (!current) return loading
  loading.catch(error => {
    // Lo que está en memoria lleva su fecha; el próximo pedido vuelve a probar.
    checkedAt = Date.now()
    console.error('[depositos] no se pudo leer la publicación nueva', error)
  })
  return current
}

/** `sync_depositos.ts --dry-run --json=<archivo>` en lugar de la base, sólo en `nuxt dev`. */
async function preview(): Promise<DepositoIndex> {
  const { readFile } = await import('node:fs/promises')
  const file = JSON.parse(await readFile(process.env.DEPOSITOS_PREVIEW_FILE!, 'utf8')) as {
    meta: DepositoMetaDoc
    items: StoredDeposito[]
  }
  const today = new Date().toISOString().slice(0, 10)
  return indexOf(
    file.items.map(row => ({ ...row, lastSeen: today })),
    file.meta
  )
}
