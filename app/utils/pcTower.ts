// Qué dibuja la torre de `/armar-pc-uruguay` con cada pieza del armado. Puro: la escena de three.js
// (`pcTower/scene.ts`) sólo recibe esto, así que lo que se ve en ella se puede probar sin WebGL.
import { PC_ROLES, pcPartsOf, type PcOffer, type PcRole, type PcSlots } from './pcBuilder'

export type PcTowerShape =
  'atx' | 'aire' | 'doble' | 'chico' | 'liquida' | 'm2' | 'sata' | 'larga' | 'corta'

export interface PcTowerPiece {
  /** `unneeded`: no hace falta (el cooler que viene con el procesador, la placa integrada). */
  state: 'placed' | 'missing' | 'unneeded'
  /** Lo que se lee sobre la pieza, sin la marca: «RTX 4060». */
  text: string
  shape: PcTowerShape
  /** Módulos de memoria. */
  count: number
}
export type PcTowerPieces = Record<PcRole, PcTowerPiece>

const BRAND = /^(?:AMD|Intel(?: Core)?|NVIDIA|Mother|Fuente|SSD|Gabinete)\s+/i
/** «Cooler de aire, torre» no se imprime sobre un cooler. */
const PRINTED: ReadonlySet<PcRole> = new Set(['cpu', 'motherboard', 'ram', 'gpu', 'storage', 'psu'])

function shapeOf(role: PcRole, offer: PcOffer | undefined, slots: PcSlots): PcTowerShape {
  if (role === 'cooler') {
    // Sin cooler aparte se dibuja el que trae el procesador en la caja.
    if (!offer) return slots.cpu?.offer.facts.coolerIncluded ? 'chico' : 'aire'
    if (offer.slug.includes('liquida')) return 'liquida'
    if (offer.slug.includes('doble')) return 'doble'
    return offer.slug.includes('chico') ? 'chico' : 'aire'
  }
  if (role === 'storage') return !offer || offer.facts.driveType === 'nvme' ? 'm2' : 'sata'
  // De acá para arriba las placas son de dos o tres ventiladores.
  if (role === 'gpu') return (offer?.facts.needsWatts ?? 500) >= 500 ? 'larga' : 'corta'
  return 'atx'
}

export function pcTowerPieces(slots: PcSlots, missing: readonly PcRole[]): PcTowerPieces {
  const parts = pcPartsOf(slots)
  return Object.fromEntries(
    PC_ROLES.map(role => {
      const offer = parts[role]
      return [
        role,
        {
          state: offer ? 'placed' : missing.includes(role) ? 'missing' : 'unneeded',
          text: offer && PRINTED.has(role) ? offer.label.replace(BRAND, '').trim() : '',
          shape: shapeOf(role, offer, slots),
          // Los avisos no siempre dicen cuántos módulos son: desde 16 GB se venden de a dos.
          count: role === 'ram' && (offer?.facts.gb ?? 16) >= 16 ? 2 : 1,
        },
      ]
    })
  ) as PcTowerPieces
}
