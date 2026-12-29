// Las piezas por modelo, sobre las mismas ofertas en memoria que el directorio (`pcData.ts`). Se arma
// una vez por lectura de la base: ~5.600 filas, unos 100 ms para las siete piezas.
import type { PcStoredOffer } from '../../utils/pcBuilder'
import type { PcModelRow } from '../../utils/pcModels'
import { pcHubOf, type PcHub } from '../../utils/pcPieces'
import { withFacebookCovers } from './facebookCovers'
import { pcData } from './pcData'

const hubs = new WeakMap<PcStoredOffer[], PcHub>()

/** Tira si la base no contesta; sin ofertas todavía, `offers` viene vacío. */
export async function loadPcHub(): Promise<PcHub> {
  const { offers, generatedAt } = await pcData()
  const known = hubs.get(offers)
  if (known) return known
  const hub = pcHubOf(offers, generatedAt)
  hubs.set(offers, hub)
  return hub
}

/** Las fotos de Marketplace, por la copia propia: la original vence a los pocos días. */
export const withModelPhotos = async (rows: PcModelRow[]): Promise<PcModelRow[]> =>
  (await withFacebookCovers(rows, { link: 'photoUrl', photo: 'photo' })).map(row => ({
    ...row,
    // Ya cumplió: la página no la usa.
    photoUrl: null,
  }))
