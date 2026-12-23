// Las lecturas de Mongo del teléfono de un aviso de `advertcontacts` (índice único `advertId_1`), que
// comparten el botón de cada aviso (/api/advert-contact/<id>) y las viviendas publicadas en
// Marketplace (propertyContactStore.ts).
import mongoose from 'mongoose'
import type { PublicAdvertContact } from '../../utils/advertContact'
import { facebookUnavailableState } from '../../utils/facebookItem'
import { AdvertContactModel } from '../models/AdvertContact'
import { publicAdvertContact, type AdvertContactRow } from './advertContacts'
import { loadOptedOutPhones } from './contactOptOut'

/** Los avisos con número, tal como están guardados: la baja también los necesita. */
export async function loadAdvertContactRows(ids: readonly string[]): Promise<AdvertContactRow[]> {
  if (!ids.length) return []
  return AdvertContactModel.find({ advertId: { $in: [...ids] }, phone: { $type: 'string' } })
    .select({ _id: 0, advertId: 1, phones: 1, url: 1, observedAt: 1 })
    .limit(20)
    .maxTimeMS(3_000)
    .lean<AdvertContactRow[]>()
}

/** Sin los avisos que Facebook ya da por vendidos, reservados o pausados: nadie quiere esa llamada. */
export async function onlyAvailableAdverts(
  rows: readonly AdvertContactRow[]
): Promise<AdvertContactRow[]> {
  const facebook = rows.filter(row => row.advertId.startsWith('fb:'))
  if (!facebook.length) return [...rows]
  const docs = await mongoose.connection
    .db!.collection('fbitemphotos')
    .find(
      { id: { $in: facebook.map(row => row.advertId.slice(3)) } },
      { projection: { _id: 0, id: 1, state: 1, gone: 1 }, maxTimeMS: 3_000 }
    )
    .toArray()
  const gone = new Set(docs.filter(facebookUnavailableState).map(doc => `fb:${doc.id}`))
  return rows.filter(row => !gone.has(row.advertId))
}

/** El número de un aviso listo para mostrar, o null. Un error de la base sube como excepción. */
export async function findAdvertContact(
  id: string,
  now = new Date()
): Promise<PublicAdvertContact | null> {
  const [row] = await onlyAvailableAdverts(await loadAdvertContactRows([id]))
  if (!row) return null
  return publicAdvertContact(row, { now, optedOut: await loadOptedOutPhones(row.phones) })
}
