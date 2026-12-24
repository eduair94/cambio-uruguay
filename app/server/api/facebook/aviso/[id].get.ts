// Las fotos, el texto, el estado y la marca de un aviso de Facebook Marketplace para la vista
// rápida de los directorios (components/directory/QuickView.vue). Lee `fbitemphotos`, que escribe el
// job `currency-fb-photos` (docs/app/FB_FOTOS.md), y devuelve sólo la proyección pública de
// utils/facebookItem.ts.
//
// Un aviso que todavía no se leyó queda pedido (`requestedAt`): el job lee primero lo que alguien
// abrió en la última semana, pero sólo si un directorio lo publica, así que pedir un id cualquiera
// no gasta lecturas de Facebook. Se anota a lo sumo una vez por hora por aviso.
import { connectDb } from '../../../utils/db'
import { facebookItemCollection, readFacebookItem } from '../../../utils/facebookItem'
import { FB_ITEM_ID, publicFacebookItem } from '../../../../utils/facebookItem'

const HOUR = 3_600_000

export default defineEventHandler(async event => {
  const id = String(getRouterParam(event, 'id') || '')
  if (!FB_ITEM_ID.test(id)) throw createError({ statusCode: 400, statusMessage: 'id inválido' })
  setResponseHeader(event, 'x-robots-tag', 'noindex')
  await connectDb()
  const collection = facebookItemCollection()
  if (!collection) {
    setResponseHeader(event, 'cache-control', 'no-store')
    return publicFacebookItem(null)
  }
  const view = await readFacebookItem(id, 5_000)
  if (view.status === 'pending') {
    const hourAgo = new Date(Date.now() - HOUR).toISOString()
    // Upsert condicionado: si otro pedido lo anotó hace menos de una hora, el insert choca con el
    // índice único y no hay nada que hacer.
    await collection
      .updateOne(
        { id, $or: [{ requestedAt: null }, { requestedAt: { $lt: hourAgo } }] },
        { $set: { requestedAt: new Date().toISOString() } },
        { upsert: true }
      )
      .catch(() => undefined)
  }
  // Lo leído cambia una vez por mes; lo pendiente, en la próxima hora.
  setResponseHeader(
    event,
    'cache-control',
    view.status === 'pending'
      ? 'public, max-age=60, s-maxage=60'
      : 'public, max-age=3600, s-maxage=3600'
  )
  return view
})
