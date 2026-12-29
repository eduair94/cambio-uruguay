// Las respuestas de las páginas de piezas por modelo, armadas de una vez sobre todas las ofertas. Las
// sirve `server/utils/pcHub.ts`, y las pruebas de punta a punta contestan con estas mismas funciones.
//
// Módulo PURO: sin Vue ni Nuxt.
import { pcPublicOffer, type PcRole, type PcStoredOffer } from './pcBuilder'
import { pcBetterForModel, pcBetterPool, type PcBetterPool } from './pcBetter'
import {
  PC_PIECES,
  pcAgreed,
  pcModelIndexable,
  pcModelRow,
  pcOffersByModel,
  pcSimilarModels,
  pcUsable,
  pcUsdUyu,
  pcVariants,
  type PcExample,
  type PcModelResponse,
  type PcModelRow,
  type PcPiece,
  type PcPieceResponse,
  type PcPieceRole,
  type PcStockPhotos,
} from './pcModels'

export interface PcPieceHub {
  rows: PcModelRow[]
  offers: Map<string, PcStoredOffer[]>
  example: PcExample | null
}
export interface PcHub {
  generatedAt: string
  /** Todas las ofertas, también los gabinetes. */
  offers: readonly PcStoredOffer[]
  pool: PcBetterPool
  pieces: Map<PcPieceRole, PcPieceHub>
  /** Una foto de cada pieza: la del modelo más publicado que tiene una de producto. */
  photos: Partial<Record<PcRole, string>>
}

const STATES = ['new', 'used'] as const

function pieceHub(
  offers: readonly PcStoredOffer[],
  pool: PcBetterPool,
  role: PcPieceRole,
  stock: PcStockPhotos
): PcPieceHub {
  const byModel = pcOffersByModel(offers, role)
  const rows = [...byModel].map(([key, own]) => {
    const row = pcModelRow(key, own, stock)
    for (const state of STATES) {
      const first = row[state].fromUsd !== null && pcBetterForModel(pool, own, state)?.picks[0]
      row[state].beaten = !!first && first.gain.kind !== 'same'
    }
    return row
  })
  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'))
  // El ejemplo que mejor explica el comparador: el más publicado que tiene una mejor por lo mismo.
  const example = rows
    .flatMap(row => STATES.map(condition => ({ row, condition, count: row[condition] })))
    .filter(({ count }) => count.fromUsd !== null)
    .sort(
      (a, b) => Number(b.count.beaten) - Number(a.count.beaten) || b.count.count - a.count.count
    )
    .find(({ row, condition }) => pcBetterForModel(pool, byModel.get(row.key)!, condition))
  return {
    rows,
    offers: byModel,
    example: example ? { key: example.row.key, condition: example.condition } : null,
  }
}

const isProduct = (offer: PcStoredOffer) => offer.source !== 'facebook' && !!offer.image

export function pcHubOf(
  offers: readonly PcStoredOffer[],
  generatedAt: string,
  stock: PcStockPhotos = {}
): PcHub {
  const pool = pcBetterPool(offers)
  const pieces = new Map(
    PC_PIECES.map(({ role }) => [role, pieceHub(offers, pool, role, stock)] as const)
  )
  const photos: PcHub['photos'] = {}
  for (const [role, { rows, offers: own }] of pieces) {
    const row = rows.find(({ key }) => own.get(key)!.some(isProduct))
    if (row?.photo) photos[role] = row.photo
  }
  const pcCase = offers.find(offer => offer.role === 'case' && isProduct(offer))?.image
  if (pcCase) photos.case = pcCase
  return { generatedAt, offers, pool, pieces, photos }
}

export function pcPieceAnswer(hub: PcHub, piece: PcPiece): PcPieceResponse {
  const { rows, example } = hub.pieces.get(piece.role)!
  return {
    status: rows.length ? 'ok' : 'preparing',
    generatedAt: hub.generatedAt,
    usdUyu: pcUsdUyu(hub.offers),
    total: rows.reduce((sum, row) => sum + row.total, 0),
    models: rows,
    example,
  }
}

/** Los que se ven; los demás están en el directorio. */
const OFFERS_SHOWN = 12
/** Null: hoy no hay avisos de ese modelo. */
export function pcModelAnswer(hub: PcHub, piece: PcPiece, segment: string): PcModelResponse | null {
  const { rows, offers } = hub.pieces.get(piece.role)!
  const model = rows.find(row => row.segment === segment)
  if (!model) return null
  const own = offers.get(model.key)!
  return {
    generatedAt: hub.generatedAt,
    usdUyu: pcUsdUyu(hub.offers),
    model,
    facts: {
      ...own[0]!.facts,
      vramGb: pcAgreed(own.map(offer => offer.facts.vramGb)),
      ramType: pcAgreed(own.map(offer => offer.facts.ramType)),
    },
    variants: pcVariants(own),
    offers: [...own]
      .sort((a, b) => Number(pcUsable(b)) - Number(pcUsable(a)) || a.priceUsd - b.priceUsd)
      .slice(0, OFFERS_SHOWN)
      .map(pcPublicOffer),
    similar: pcSimilarModels(rows, model),
    indexable: pcModelIndexable(model),
  }
}
