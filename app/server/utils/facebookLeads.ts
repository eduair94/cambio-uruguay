// Los contactos de Marketplace en las mesas de autos y de viviendas (decisión del dueño del
// 23/12/2026): el número que el vendedor escribió en su propio aviso, guardado en `advertcontacts`.
// Entra al principio de la tubería de cada mesa con la forma de sus otros contactos, así la tabla, las
// descargas, los conteos y el aviso diario lo tratan igual. Ver docs/app/PRODUCT_LEADS.md, «Autos y
// alquileres de Facebook».
import { FACEBOOK_LEAD_ORIGIN } from '../../utils/propertyLeads'
import { AdvertContactModel } from '../models/AdvertContact'

type Stage = Record<string, unknown>

/** Cómo nombra cada mesa un aviso de Marketplace, y sus palabras para el vendedor. */
const DESKS = {
  autos: { prefix: 'fb-', idField: 'key', business: 'dealer', private: 'private', unknown: null },
  alquileres: {
    prefix: 'facebook:',
    idField: 'listingId',
    business: 'inmobiliaria',
    private: 'particular',
    unknown: 'desconocido',
  },
} as const
export type FacebookLeadDesk = keyof typeof DESKS

const scope = (desk: FacebookLeadDesk) => ({
  vertical: desk,
  source: 'facebook' as const,
  phone: { $type: 'string' as const },
})

/** `fb-123` (autos) o `facebook:123` (alquileres) → `fb:123`; null si no es de Marketplace. */
export function facebookAdvertId(desk: FacebookLeadDesk, rowId: string): string | null {
  const { prefix } = DESKS[desk]
  const id = rowId.startsWith(prefix) ? rowId.slice(prefix.length) : ''
  return /^\d{6,20}$/.test(id) ? `fb:${id}` : null
}

/** El id con que la mesa muestra ese aviso: la vuelta de `facebookAdvertId`. */
export const facebookLeadId = (desk: FacebookLeadDesk, advertId: string): string =>
  `${DESKS[desk].prefix}${advertId.slice(3)}`

export interface FacebookLeadFilter {
  /** Los filtros de la mesa que se resuelven antes del cruce con el directorio. */
  origin: string | null
  sellerType: string | null
  /** Un vendedor de Marketplace no trae el nombre de una empresa. */
  agency: string | null
  observedAt?: unknown
  /** Sólo esos avisos de la mesa: el aviso diario de una búsqueda guardada. */
  only?: string[]
}

/** La etapa que suma los contactos de Marketplace, o ninguna si los filtros ya los dejan afuera. */
export function facebookLeadUnion(desk: FacebookLeadDesk, filter: FacebookLeadFilter): Stage[] {
  const { idField, prefix, ...seller } = DESKS[desk]
  if ((filter.origin && filter.origin !== FACEBOOK_LEAD_ORIGIN) || filter.agency) return []
  const match: Stage = scope(desk)
  if (filter.observedAt) match.observedAt = filter.observedAt
  if (filter.only) {
    const ids = filter.only.flatMap(id => facebookAdvertId(desk, id) ?? [])
    if (!ids.length) return []
    match.advertId = { $in: ids }
  }
  const pipeline: Stage[] = [
    { $match: match },
    {
      $set: {
        [idField]: { $concat: [prefix, { $substrCP: ['$advertId', 3, 20] }] },
        origin: FACEBOOK_LEAD_ORIGIN,
        phones: [{ value: '$phone' }],
        // Nunca ausente: un $lookup por un valor que falta recorre todo el directorio (> 20 s).
        propertyKey: { $ifNull: ['$listing.propertyKey', ''] },
        operation: 'rent',
        sellerType: {
          $switch: {
            branches: [
              { case: { $eq: ['$listing.sellerType', 'business'] }, then: seller.business },
              { case: { $eq: ['$listing.sellerType', 'private'] }, then: seller.private },
            ],
            default: seller.unknown,
          },
        },
      },
    },
  ]
  if (filter.sellerType) pipeline.push({ $match: { sellerType: filter.sellerType } })
  return [{ $unionWith: { coll: 'advertcontacts', pipeline } }]
}

/** Los contactos de Marketplace de una mesa, para el inventario de los avisos diarios. */
export async function facebookLeadInventory(
  desk: FacebookLeadDesk,
  from: string,
  maxTimeMs: number
): Promise<{ id: string; observedAt: string }[]> {
  const rows = await AdvertContactModel.find(
    { ...scope(desk), observedAt: { $gte: from } },
    { _id: 0, advertId: 1, observedAt: 1 }
  )
    .maxTimeMS(maxTimeMs)
    .lean()
  return rows.map(row => ({
    id: facebookLeadId(desk, row.advertId),
    observedAt: row.observedAt,
  }))
}

/** El número de una fila de Marketplace, para su popup de WhatsApp. */
export async function facebookLeadPhone(
  desk: FacebookLeadDesk,
  advertId: string
): Promise<string | null> {
  const row = await AdvertContactModel.findOne(
    { ...scope(desk), advertId },
    { _id: 0, phone: 1 }
  ).lean()
  return row?.phone || null
}
