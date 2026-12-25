// Cuáles de estos avisos de Facebook Marketplace ya no están a la venta (vendido, reservado,
// pausado, retirado). Lo pregunta la lista de guardados de un directorio (composables/useFacebookAvailability.ts):
// los guardados viven sólo en el navegador, así que es el navegador el que manda los ids. Lee
// `fbitemphotos`, que escribe el job `currency-fb-photos` (docs/app/FB_FOTOS.md).
//
// Sólo devuelve lo que ya no está a la venta: un id que sigue vivo, que no conocemos o que no es un
// id de Marketplace no aparece, y «no aparece» no afirma nada. No lleva cookies ni identidad, no se
// registra qué ids se pidieron y la respuesta nunca trae fotos ni texto del aviso.
import mongoose from 'mongoose'
import { connectDb } from '../../utils/db'
import {
  FB_ESTADO_MAX,
  FB_ITEM_ID,
  UNAVAILABLE_STATES,
  facebookUnavailableState,
  type FacebookUnavailable,
} from '../../../utils/facebookItem'

/** Un id mide hasta 20 dígitos: más que esto no es una lista de ids sino otra cosa. */
const QUERY_MAX_LENGTH = 2_000
const MAX_TIME_MS = 5_000

const query = (value: unknown): string =>
  (Array.isArray(value) ? value.join(',') : typeof value === 'string' ? value : '').trim()

export default defineEventHandler(async event => {
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  // Cinco minutos alcanzan: el job relee un aviso como mucho cada pocas horas, y la misma lista
  // recargada (o la misma página abierta en dos pestañas) no tiene por qué volver a la base.
  setResponseHeader(event, 'cache-control', 'public, max-age=300')
  const raw = query(getQuery(event).ids)
  if (raw.length > QUERY_MAX_LENGTH)
    throw createError({ statusCode: 400, statusMessage: 'demasiados ids' })
  const asked = raw.split(',').filter(id => id.trim())
  // Más ids que los guardados que caben en una lista no los manda ninguna página nuestra.
  if (asked.length > FB_ESTADO_MAX)
    throw createError({ statusCode: 400, statusMessage: 'demasiados ids' })
  const ids = [...new Set(asked.map(id => id.trim()).filter(id => FB_ITEM_ID.test(id)))]
  if (!ids.length) return { items: {} }

  await connectDb()
  const collection = mongoose.connection.db?.collection('fbitemphotos')
  if (!collection) return { items: {} }
  const docs = await collection
    .find(
      {
        id: { $in: ids },
        // Un documento anterior a los estados sólo trae `gone`; `state: null` coincide con el
        // campo ausente. Lo mismo que lee la ficha del aviso (utils/facebookItem.ts).
        $or: [{ state: { $in: [...UNAVAILABLE_STATES] } }, { gone: true, state: null }],
      },
      { projection: { _id: 0, id: 1, state: 1, stateSince: 1, gone: 1 }, maxTimeMS: MAX_TIME_MS }
    )
    .toArray()

  const items: Record<string, FacebookUnavailable> = {}
  for (const doc of docs) {
    const state = facebookUnavailableState(doc)
    if (state && typeof doc.id === 'string')
      items[doc.id] = { state, since: doc.stateSince ? String(doc.stateSince) : null }
  }
  return { items }
})
