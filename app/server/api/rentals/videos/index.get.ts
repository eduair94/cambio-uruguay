// Los canales que comentan alquileres y sus últimos videos, con los avisos de cada video que el
// directorio tiene hoy (components/rentals/RentalReactionChannels.vue, en /alquileres-uruguay).
// Proyección de utils/rentalReactionsPublic.ts; ver docs/app/RENTAL_REACTIONS.md.
import mongoose from 'mongoose'
import { connectDb } from '../../../utils/db'
import {
  feedChannels,
  feedVideos,
  type StoredReactionVideo,
} from '../../../../utils/rentalReactionsPublic'

const LIMIT = 6

export default defineEventHandler(async event => {
  setResponseHeaders(event, {
    'cache-control': 'public, max-age=900, s-maxage=3600',
    'x-robots-tag': 'noindex',
  })
  await connectDb()
  const db = mongoose.connection.db
  if (!db) return { channels: [], videos: [] }
  const docs = (await db
    .collection('rentalreactionvideos')
    .find(
      { ok: true },
      {
        projection: {
          _id: 0,
          videoId: 1,
          url: 1,
          title: 1,
          publishedAt: 1,
          channel: 1,
          'segments.startSec': 1,
          'segments.neighborhood': 1,
          'segments.bedrooms': 1,
          'segments.price': 1,
          'segments.currency': 1,
          'segments.matches.key': 1,
          'segments.matches.listingIds': 1,
        },
      }
    )
    .sort({ publishedAt: -1 })
    .limit(LIMIT)
    .toArray()) as StoredReactionVideo[]

  // La clave guardada puede haber cambiado (el directorio reagrupa avisos): se resuelve a la ficha
  // vigente por clave o por cualquiera de sus publicaciones, y lo que ya no está no se enlaza.
  const keys = new Set<string>()
  const ids = new Set<string>()
  for (const doc of docs) {
    for (const segment of (Array.isArray(doc.segments) ? doc.segments : []) as Array<{
      matches?: unknown
    }>) {
      for (const match of (Array.isArray(segment?.matches) ? segment.matches : []) as Array<{
        key?: unknown
        listingIds?: unknown
      }>) {
        if (typeof match?.key === 'string') keys.add(match.key)
        if (Array.isArray(match?.listingIds))
          for (const id of match.listingIds) if (typeof id === 'string') ids.add(id)
      }
    }
  }
  const live = new Set<string>()
  const byListing = new Map<string, string>()
  if (keys.size || ids.size) {
    const rows = await db
      .collection('rentallistings')
      .find(
        { $or: [{ key: { $in: [...keys] } }, { 'offers.listingId': { $in: [...ids] } }] },
        { projection: { _id: 0, key: 1, 'offers.listingId': 1 } }
      )
      .limit(200)
      .toArray()
    for (const row of rows) {
      const key = String(row.key ?? '')
      if (!key) continue
      live.add(key)
      for (const offer of (row.offers as Array<{ listingId?: unknown }> | undefined) ?? []) {
        if (typeof offer?.listingId === 'string') byListing.set(offer.listingId, key)
      }
    }
  }
  const videos = feedVideos(docs, match => {
    if (live.has(match.key)) return match.key
    for (const id of match.listingIds) {
      const key = byListing.get(id)
      if (key) return key
    }
    return null
  })
  return { channels: feedChannels(videos), videos }
})
