import type { H3Event } from 'h3'
import { findClosedRental } from '../../../utils/closedRentals'
import { publicRentalAdvertisers, rentalDetailStages } from '../../../utils/rentalDetail'
import { RentalListingModel } from '../../../models/RentalListing'
import { RentalMetaModel } from '../../../models/RentalMeta'
import { connectDb } from '../../../utils/db'
import { marketHistory, rentalAdvertId } from '../../../utils/priceHistory'
import { loadRentalIndexAllowlist } from '../../../utils/rentalIndexAllowlist'
import { withRentalIndexHygiene } from '../../../../utils/rentalIndexHygiene'
import {
  resolveIndexableBarrioLink,
  startIndexableRentalBarrioLinks,
} from '../../../utils/rentalBarrio'
import { loadRentalGone } from '../../../utils/rentalGone'
import { propertyHasContact } from '../../../utils/propertyContactStore'
import { rentalContactListing } from '../../../utils/propertyContacts'

import {
  annotateRentalAvailability,
  loadRentalAvailabilityIndex,
} from '../../../utils/rentalAvailability'
import {
  buildRentalPage,
  rentalPageEvidenceStages,
  rentalPageIdentityStages,
  rentalPageMarket,
  rentalPageReprice,
  rentalPageSimilarKeys,
  rentalPageSimilarStages,
  type RentalPageEvidence,
  RENTAL_PAGE_STALE_DAYS,
} from '../../../utils/rentalPage'
import {
  RENTAL_COLLATION,
  normalizeRentalQuery,
  rentalValidKey,
  type RentalPublicProperty,
} from '../../../../utils/rentals'
import type { RentalPageResponse } from '../../../../utils/rentalPage'
import {
  RENTAL_GONE_BARE_CACHE_CONTROL,
  RENTAL_GONE_CACHE_CONTROL,
  type RentalGoneData,
} from '../../../../utils/rentalGone'

const GONE_MESSAGE = 'Rental property is not available'

/** The JSON a thrown 404 would carry, plus what the gone page offers instead of a dead end. */
export interface RentalGoneBody {
  error: true
  statusCode: 404
  statusMessage: string
  message: string
  data?: RentalGoneData
}

/**
 * The 404 is answered, not thrown: Nitro's error handler sets `cache-control: no-cache` on every
 * thrown 404 (nitropack/dist/runtime/internal/error/prod.mjs), so its five edge minutes would never
 * leave the server. `$fetch` still rejects on the status, and the page reads it as an error. Only a
 * 404 that carries its alternatives keeps the five minutes; a bare one (bad key, nothing to offer,
 * or a lookup that failed) keeps thirty seconds, so a transient stall is not cached for everyone.
 */
function goneResponse(event: H3Event, data: RentalGoneData | null): RentalGoneBody {
  setResponseStatus(event, 404, GONE_MESSAGE)
  setResponseHeader(
    event,
    'cache-control',
    data ? RENTAL_GONE_CACHE_CONTROL : RENTAL_GONE_BARE_CACHE_CONTROL
  )
  return {
    error: true,
    statusCode: 404,
    statusMessage: GONE_MESSAGE,
    message: GONE_MESSAGE,
    ...(data ? { data } : {}),
  }
}

/** La ficha de una vivienda que ya no se ofrece: sin índice, sin teléfono y sin comparar su precio. */
async function closedPage(key: string, usdUyu: number): Promise<RentalPageResponse | undefined> {
  const property = await findClosedRental(key, normalizeRentalQuery({}), usdUyu).catch(error => {
    console.error('[api/rentals/ficha] closed copy skipped', error)
    return null
  })
  if (!property) return undefined
  const page = buildRentalPage(property, [], usdUyu, true)
  return { ...page, seo: { ...page.seo, indexable: false, reasons: ['closed'] }, hasContact: false }
}

/** A canonical SSR page deliberately ignores list/map query parameters. */
export default defineEventHandler(async (event): Promise<RentalPageResponse | RentalGoneBody> => {
  const key = String(getRouterParam(event, 'key') ?? '').trim()
  // La forma de una key se conoce (`rentalValidKey`): `null`, mayúsculas o 513 letras no abren Mongo.
  if (!rentalValidKey(key)) return goneResponse(event, null)
  let page: RentalPageResponse | undefined
  // What the gone page needs from the shared reads below, if the property turns out to be absent.
  let rate: number | undefined
  let present: ((row: RentalPublicProperty) => RentalPublicProperty) | undefined
  // Arranca ya, en paralelo con Mongo; nunca rechaza y la espera de abajo tiene tope.
  const barrioLinks = startIndexableRentalBarrioLinks()
  try {
    await connectDb()
    const availability = await loadRentalAvailabilityIndex()
    present = row => annotateRentalAvailability(publicRentalAdvertisers(row), availability)
    const meta = await RentalMetaModel.findOne({ key: 'uy-rentals' }).select({ usdUyu: 1 }).lean()
    const usdUyu = Number(meta?.usdUyu) || 0
    rate = usdUyu
    const rows = await RentalListingModel.aggregate<RentalPublicProperty>(
      rentalDetailStages(key, normalizeRentalQuery({}), RENTAL_PAGE_STALE_DAYS, usdUyu)
    ).collation(RENTAL_COLLATION)
    const property = rows[0]
    if (property) {
      const stages = rentalPageEvidenceStages(property)
      const [peers, otherOwners] = await Promise.all([
        stages
          ? RentalListingModel.aggregate<RentalPageEvidence>(stages).collation(RENTAL_COLLATION)
          : Promise.resolve([]),
        RentalListingModel.aggregate<{ key: string }>(rentalPageIdentityStages(property)).collation(
          RENTAL_COLLATION
        ),
      ])
      const priced = rentalPageReprice(property, usdUyu)
      const evidence = peers.map(peer => rentalPageReprice(peer, usdUyu))
      const market = rentalPageMarket(priced, evidence)
      // Doce candidatas por cercanía de precio: `buildRentalPage` saca las copias y deja seis.
      const similarKeys = rentalPageSimilarKeys(priced, evidence)
      const similar = similarKeys.length
        ? await RentalListingModel.aggregate<RentalPublicProperty>(
            rentalPageSimilarStages(similarKeys)
          ).collation(RENTAL_COLLATION)
        : []
      page = buildRentalPage(property, similar, usdUyu, otherOwners.length > 0, market)
      // Higiene del índice (docs/app/RENTALS.md): una ficha con más de 8 semanas de vida y sin
      // demanda medida en Search Console baja a `noindex, follow`. Es la MISMA función que aplica
      // el sitemap, así la página y el sitemap nunca se contradicen; sin lista, o con una lista
      // vencida, no cambia nada.
      page = withRentalIndexHygiene(page, await loadRentalIndexAllowlist())
      page.barrioLink = await resolveIndexableBarrioLink(
        property.department,
        property.neighborhood,
        { links: barrioLinks }
      )
      page.property = annotateRentalAvailability(
        publicRentalAdvertisers(page.property),
        availability
      )
      page.similar = page.similar.map(row =>
        annotateRentalAvailability(publicRentalAdvertisers(row), availability)
      )
      // El botón «Ver teléfono»: sólo si hay un número vigente de un aviso vigente. Opcional.
      page.hasContact = await propertyHasContact(
        rentalContactListing(page.property.key, page.property.offers)
      )
      // Cada AVISO de esta vivienda lleva su propia variación: una vivienda publicada en tres
      // portales son tres precios pedidos distintos, y una sola línea para la propiedad sería un
      // número que nadie publicó. Opcional: si la lectura falla, la ficha sale igual.
      try {
        const advertIds = page.property.offers
          .map(offer => rentalAdvertId(offer.source, offer.listingId))
          .filter((id): id is string => id !== null)
        const history = await marketHistory('alquiler', advertIds)
        const withHistory = <T extends { source: string; listingId: string }>(offer: T): T => {
          const id = rentalAdvertId(offer.source, offer.listingId)
          return id && history.has(id) ? { ...offer, priceHistory: history.get(id)! } : offer
        }
        page.property.offers = page.property.offers.map(withHistory)
        // `matchingOffer` es OTRO objeto, no una referencia a la fila de `offers`, y es el que la
        // ficha muestra por defecto: sin esto la página traía la serie en el payload y no la dibujaba
        // nunca (medido en producción el 2026-09-22).
        if (page.property.matchingOffer)
          page.property.matchingOffer = withHistory(page.property.matchingOffer)
      } catch (error) {
        console.error('[api/rentals/ficha] price history failed', error)
      }
    }
  } catch (error) {
    console.error('[api/rentals/ficha] failed', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Rental page is temporarily unavailable',
      // The public JSON stays generic; the report keeps what actually failed.
      cause: error,
    })
  }
  // La copia de una que ya se alquiló o se retiró (docs/app/AVISOS_VENDIDOS.md): qué pedía y qué
  // pasó. Sin copia, o si su lectura falla, el 404 de siempre con sus alternativas.
  if (!page) page = await closedPage(key, rate ?? 0)
  if (!page) {
    // Sigue siendo un 404 honesto; las alternativas son un extra: si su lectura falla, el 404 sale
    // igual, sin ellas.
    let gone: RentalGoneData | null = null
    try {
      const found = await loadRentalGone(key, { usdUyu: rate ?? 0, barrioLinks })
      // Live rows only leave through `present` (public advertisers + availability), never raw:
      // without it, a plain 404.
      gone =
        found && present
          ? {
              ...found,
              lookalike: found.lookalike ? present(found.lookalike) : null,
              similar: found.similar.map(present),
            }
          : null
    } catch (error) {
      console.error('[api/rentals/ficha] gone alternatives failed', error)
    }
    return goneResponse(event, gone)
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=30, s-maxage=60')
  return page
})
