// Lo que el tasador de motos (/api/motos/tasar y /api/motos/tasar-opciones) necesita de la base:
// los avisos vigentes del catálogo, en filas livianas, y lo que se calcula UNA vez sobre todos
// ellos (los coeficientes de año y km, la prueba de precisión y las opciones del formulario).
//
// POR QUÉ SE LEE EL CATÁLOGO ENTERO Y NO UNA CONSULTA POR PEDIDO. El tasador de autos pregunta por
// un modelo; el de motos no puede: su segundo escalón es «la misma marca con una cilindrada a
// ±10 %», y los coeficientes se miden con todos los modelos juntos. El catálogo son ~1.200 avisos
// (medido el 2026-11-30), unas pocas decenas de KB con esta proyección, así que se lee entero y se
// guarda en memoria del proceso 15 minutos: el catálogo se publica una vez por hora y cada pedido
// del formulario se contesta sin leer el catálogo (la ruta sólo busca, con tope de 1,5 s, la foto
// copiada de los avisos de Facebook que muestra). Si la base no responde y hay una copia vencida, se
// sirve esa: un tasador con datos de hace una hora es mejor que uno caído.
import {
  MOTO_FRESH_DAYS_FALLBACK,
  MOTO_META_ID,
  motoCoverageOf,
  motoFreshFloor,
} from '../../utils/motos'
import type { MotoPublicCatalogMetaDoc } from '../../utils/motosPublic'
import {
  motoValuationAccuracy,
  motoValuationCoefficients,
  motoValuationOptions,
  type MotoValuationAccuracy,
  type MotoValuationBasis,
  type MotoValuationBrandOption,
  type MotoValuationCoefficients,
  type MotoValuationRow,
} from '../../utils/motoValuation'
import { MotoCatalogModel } from '../models/MotoCatalog'
import { MotoCatalogMetaModel } from '../models/MotoCatalogMeta'
import { connectDb } from './db'

const CACHE_MS = 15 * 60_000
/** Techo de filas: el catálogo real es un quinto de esto; es un fusible, no un presupuesto. */
const MAX_ROWS = 6_000

const PROJECTION = {
  _id: 0,
  key: 1,
  brand: 1,
  brandSlug: 1,
  model: 1,
  modelSlug: 1,
  marketSlug: 1,
  title: 1,
  year: 1,
  km: 1,
  price: 1,
  currency: 1,
  priceUsd: 1,
  currencyInferred: 1,
  displacement: 1,
  fuel: 1,
  sellerType: 1,
  picture: 1,
  department: 1,
  flags: 1,
  risks: 1,
} as const

export interface MotoValuationData {
  rows: MotoValuationRow[]
  coefficients: MotoValuationCoefficients
  accuracy: Record<MotoValuationBasis, MotoValuationAccuracy>
  options: MotoValuationBrandOption[]
  usdUyu: number | null
  generatedAt: string
  nowYear: number
}

let cache: { expires: number; data: MotoValuationData } | null = null
let pending: Promise<MotoValuationData> | null = null

function rowOf(doc: Record<string, unknown>): MotoValuationRow {
  const number = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? value : null
  const text = (value: unknown): string => (typeof value === 'string' ? value : '')
  return {
    key: text(doc.key),
    brand: text(doc.brand),
    brandSlug: text(doc.brandSlug),
    model: text(doc.model),
    modelSlug: text(doc.modelSlug),
    marketSlug: text(doc.marketSlug),
    title: text(doc.title).slice(0, 160),
    year: Number(doc.year) || 0,
    km: number(doc.km),
    price: Number(doc.price) || 0,
    currency: doc.currency === 'USD' ? 'USD' : 'UYU',
    priceUsd: Number(doc.priceUsd) || 0,
    currencyInferred: doc.currencyInferred === true,
    displacement: number(doc.displacement),
    fuel: (doc.fuel as MotoValuationRow['fuel']) ?? null,
    sellerType: (doc.sellerType as MotoValuationRow['sellerType']) ?? null,
    picture:
      typeof doc.picture === 'string' && doc.picture.startsWith('https://') ? doc.picture : null,
    department: typeof doc.department === 'string' ? doc.department : null,
    flags: Array.isArray(doc.flags) ? doc.flags.filter(flag => typeof flag === 'string') : [],
    // Para tasar sólo importa SI declara algo; la cita del vendedor no viaja en estas filas.
    risks: Array.isArray(doc.risks) && doc.risks.length ? [true] : [],
  }
}

async function read(): Promise<MotoValuationData> {
  await connectDb()
  const metaDoc = (await MotoCatalogMetaModel.findOne({ key: MOTO_META_ID })
    .select({ _id: 0, key: 1, generatedAt: 1, meta: 1 })
    .maxTimeMS(5_000)
    .lean()) as unknown as MotoPublicCatalogMetaDoc | null
  const coverage = motoCoverageOf(metaDoc?.meta ?? null)
  const floor = motoFreshFloor(
    new Date().toISOString().slice(0, 10),
    coverage?.freshDays ?? MOTO_FRESH_DAYS_FALLBACK
  )
  const docs = await MotoCatalogModel.find(floor ? { lastSeen: { $gte: floor } } : {})
    .select(PROJECTION)
    .limit(MAX_ROWS)
    .maxTimeMS(8_000)
    .lean()
  const rows = docs.map(doc => rowOf(doc as unknown as Record<string, unknown>))
  const nowYear = new Date().getUTCFullYear()
  const coefficients = motoValuationCoefficients(rows, nowYear)
  return {
    rows,
    coefficients,
    accuracy: motoValuationAccuracy(rows, coefficients, nowYear),
    options: motoValuationOptions(rows),
    usdUyu: coverage?.usdUyu ?? null,
    generatedAt: coverage?.generatedAt ?? '',
    nowYear,
  }
}

/**
 * Los datos del tasador, de memoria si tienen menos de 15 minutos. Las lecturas simultáneas
 * comparten una sola ida a la base, y una lectura vacía no pisa una copia buena.
 */
export async function loadMotoValuationData(): Promise<MotoValuationData> {
  if (cache && cache.expires > Date.now()) return cache.data
  pending ??= read()
    .then(data => {
      if (data.rows.length || !cache) cache = { data, expires: Date.now() + CACHE_MS }
      return cache.data
    })
    .finally(() => {
      pending = null
    })
  try {
    return await pending
  } catch (error) {
    if (cache) return cache.data
    throw error
  }
}
