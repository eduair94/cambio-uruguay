// Los videos de canales de redes donde apareció ESTE aviso (components/rentals/RentalReactionVideos.vue).
// Lee `rentalreactionvideos` (escrita por `currency-rental-reactions`, docs/app/RENTAL_REACTIONS.md)
// y devuelve sólo la proyección de utils/rentalReactionsPublic.ts.
//
// Aparte de /api/rentals/ficha a propósito, como /api/rentals/fotos: la ficha la pinta el servidor y
// su HTML está dentro de una ventana de medición (docs/seo/experiments.json); este bloque lo pide el
// navegador después, así que no cambia lo que se mide.
import mongoose from 'mongoose'
import { connectDb } from '../../../utils/db'
import { videosForListing, type StoredReactionVideo } from '../../../../utils/rentalReactionsPublic'

const KEY = /^[a-z0-9-]{3,200}$/

export default defineEventHandler(async event => {
  setResponseHeaders(event, {
    'cache-control': 'public, max-age=600, s-maxage=3600',
    'x-robots-tag': 'noindex',
  })
  const key = String(getRouterParam(event, 'key') || '').slice(0, 200)
  if (!KEY.test(key)) return { videos: [] }
  await connectDb()
  const db = mongoose.connection.db
  if (!db) return { videos: [] }
  const property = await db
    .collection('rentallistings')
    .findOne({ key }, { projection: { _id: 0, key: 1, 'offers.listingId': 1 } })
  if (!property) return { videos: [] }
  const listingIds = ((property.offers as Array<{ listingId?: unknown }> | undefined) ?? [])
    .map(offer => offer?.listingId)
    .filter((id): id is string => typeof id === 'string' && !!id)
  const docs = await db
    .collection('rentalreactionvideos')
    .find(
      {
        ok: true,
        $or: [
          { matchedKeys: key },
          ...(listingIds.length ? [{ matchedListingIds: { $in: listingIds } }] : []),
        ],
      },
      {
        projection: {
          _id: 0,
          videoId: 1,
          url: 1,
          title: 1,
          publishedAt: 1,
          channel: 1,
          'segments.startSec': 1,
          'segments.matches.key': 1,
          'segments.matches.listingIds': 1,
        },
      }
    )
    .limit(10)
    .toArray()
  return { videos: videosForListing(docs as StoredReactionVideo[], { key, listingIds }) }
})
