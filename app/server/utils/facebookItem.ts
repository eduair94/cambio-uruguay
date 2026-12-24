// Lo que el job `currency-fb-photos` leyó de la ficha de UN aviso de Facebook Marketplace
// (docs/app/FB_FOTOS.md), por el índice único `id` de `fbitemphotos`. Lo leen la ruta de la vista
// rápida (/api/facebook/aviso/<id>) y las fichas de autos, motos y computadoras, que lo mandan con el
// aviso: así la galería sale entera en el HTML en vez de completarse con la página ya a la vista.
//
// Leer desde acá nunca pide el aviso al job: `requestedAt` lo escribe sólo la ruta, cuando un
// navegador la llama, para que un crawler que recorre fichas no llene la cola de lecturas.
import mongoose from 'mongoose'
import {
  facebookItemIdFromUrl,
  publicFacebookItem,
  type FacebookItemView,
} from '../../utils/facebookItem'
import { facebookPublishedAt } from './facebookDates'

/** En una ficha la lectura acompaña al aviso: pasado este tiempo, la página sale sin ella. */
const FICHA_MAX_TIME_MS = 1_500

const PROJECTION = {
  _id: 0,
  readAt: 1,
  found: 1,
  gone: 1,
  // El motivo (vendido, reservado, pausado): la vista rápida lo nombra. Un documento anterior a los
  // estados sólo trae `gone`.
  state: 1,
  'photos.name': 1,
  'photos.width': 1,
  'photos.height': 1,
  description: 1,
  conditionLabel: 1,
  brand: 1,
}

export const facebookItemCollection = () => mongoose.connection.db?.collection('fbitemphotos')

/**
 * La vista pública de un aviso por id, con su fecha de publicación; «pending» si no se leyó (la fecha
 * se sabe igual, por la tarjeta de búsqueda). Tira si la base no contesta.
 */
export async function readFacebookItem(id: string, maxTimeMS: number): Promise<FacebookItemView> {
  const [doc, dates] = await Promise.all([
    facebookItemCollection()?.findOne({ id }, { projection: PROJECTION, maxTimeMS }),
    facebookPublishedAt([id]),
  ])
  return publicFacebookItem(doc, dates.get(id) ?? null)
}

/**
 * La del aviso al que lleva `href`, para mandarla con su ficha; null si el enlace es de otro portal
 * o si la lectura falló o tardó, y ahí la pide el navegador como siempre (useFacebookItem).
 */
export async function facebookItemForFicha(
  href: string | null | undefined
): Promise<FacebookItemView | null> {
  const id = facebookItemIdFromUrl(href)
  return id ? readFacebookItem(id, FICHA_MAX_TIME_MS).catch(() => null) : null
}
