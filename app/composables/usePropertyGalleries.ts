import type { PropertyGallerySource, PropertyPhotoRef } from '~/utils/photoViewer'
import { isPlaceholderPhoto } from '~/utils/photoPlaceholders'
import { rentalPhotoRefs } from '~/utils/rentalPresentation'
import { propertySalePhotoRefs } from '~/utils/propertySalesPhotos'
import { landPhotoRefs } from '~/utils/landQuickView'
import type { LandDetailResponse } from '~/utils/land'
import type { RentalPropertyDetailResponse } from '~/utils/rentals'
import type { PropertySaleDetailResponse } from '~/utils/propertySales'

/**
 * Full property galleries, read once per property and per browser tab.
 *
 * A card carousel that runs past its preview photos and the viewer opened from that same card ask
 * for the same gallery: one read serves both. Only the browser ever writes here — the server
 * renders the cards with the preview the list already sent — so this module-level cache cannot
 * leak from one visitor's request into another's.
 */
const galleries = shallowReactive(new Map<string, PropertyPhotoRef[]>())
const pending = new Map<string, Promise<PropertyPhotoRef[]>>()
/**
 * The rental answer the gallery came from, kept whole: the quick view of the list reads the same
 * `/api/rentals/propiedad/<key>` as the card carousel, and whoever asked first serves the other.
 * Same rule as above: only the browser writes here.
 */
const rentalDetails = shallowReactive(new Map<string, RentalPropertyDetailResponse>())
const pendingRentalDetails = new Map<string, Promise<RentalPropertyDetailResponse>>()
/**
 * Portal "no photo" cards found while loading (`isPlaceholderPhoto`). Shared, so the carousel, the
 * viewer and the property grid drop the same images and keep numbering every photo the same way.
 */
const placeholders = shallowReactive(new Set<string>())

export function propertyGalleryId(source: PropertyGallerySource): string {
  return `${source.kind}:${source.key}`
}

type RentalGallerySource = Extract<PropertyGallerySource, { kind: 'rental' }>

/**
 * One rental property, read once. A failure rejects and is not remembered, so a retry asks again.
 * The read is shared (the card's carousel and the quick view join the same one), so nobody can
 * cancel it: an abort by whoever started it would also fail it for the ones that joined.
 */
function readRentalDetail(source: RentalGallerySource): Promise<RentalPropertyDetailResponse> {
  const id = propertyGalleryId(source)
  const cached = rentalDetails.get(id)
  if (cached) return Promise.resolve(cached)
  const inflight = pendingRentalDetails.get(id)
  if (inflight) return inflight
  const request = $fetch<RentalPropertyDetailResponse>(
    `/api/rentals/propiedad/${encodeURIComponent(source.key)}`,
    { query: source.params, retry: 0 }
  )
    .then(detail => {
      if (!detail?.property) throw new Error('Rental property not found')
      rentalDetails.set(id, detail)
      const refs = rentalPhotoRefs(detail.property)
      // A property without a gallery of its own does not replace the cover with nothing.
      if (refs.length) galleries.set(id, refs)
      return detail
    })
    .finally(() => pendingRentalDetails.delete(id))
  pendingRentalDetails.set(id, request)
  return request
}

async function read(source: PropertyGallerySource): Promise<PropertyPhotoRef[]> {
  if (source.kind === 'rental') return rentalPhotoRefs((await readRentalDetail(source)).property)
  if (source.kind === 'land') {
    const detail = await $fetch<LandDetailResponse>(
      `/api/land/ficha/${encodeURIComponent(source.key)}`,
      { retry: 0 }
    )
    return detail?.land ? landPhotoRefs(detail.land) : []
  }
  const detail = await $fetch<PropertySaleDetailResponse>(
    `/api/property-sales/ficha/${encodeURIComponent(source.key)}`,
    { retry: 0 }
  )
  return detail?.property ? propertySalePhotoRefs(detail.property) : []
}

export function usePropertyGalleries() {
  /**
   * The gallery, from the cache or a single shared read. A failure resolves to an empty list:
   * whoever asked keeps the photos it already had.
   */
  function load(source: PropertyGallerySource): Promise<PropertyPhotoRef[]> {
    const id = propertyGalleryId(source)
    const cached = galleries.get(id)
    if (cached) return Promise.resolve(cached)
    if (import.meta.server) return Promise.resolve([])
    const inflight = pending.get(id)
    if (inflight) return inflight
    const request = read(source)
      .then(refs => {
        // A property without a gallery of its own does not replace the cover with nothing.
        if (refs.length) galleries.set(id, refs)
        return refs
      })
      .catch(() => [] as PropertyPhotoRef[])
      .finally(() => pending.delete(id))
    pending.set(id, request)
    return request
  }

  function cached(source: PropertyGallerySource | null | undefined): PropertyPhotoRef[] | null {
    return source ? (galleries.get(propertyGalleryId(source)) ?? null) : null
  }

  /**
   * The whole answer for a rental (photos, descriptions, contact), from the cache or the shared
   * read. Unlike `load`, a failure rejects: the quick view offers to try again.
   */
  function loadRentalDetail(source: RentalGallerySource): Promise<RentalPropertyDetailResponse> {
    if (import.meta.server) return Promise.reject(new Error('Browser only'))
    return readRentalDetail(source)
  }

  /** Call from an image's `load`: a portal's "no photo" card leaves every list at once. */
  function checkLoaded(url: string, image: HTMLImageElement | null) {
    if (image?.naturalWidth && isPlaceholderPhoto(url, image.naturalWidth, image.naturalHeight)) {
      placeholders.add(url)
    }
  }

  /** The photos worth showing: everything but the placeholders found so far. */
  function real<T extends { url: string }>(photos: readonly T[]): T[] {
    return placeholders.size ? photos.filter(photo => !placeholders.has(photo.url)) : [...photos]
  }

  return { load, cached, loadRentalDetail, checkLoaded, real }
}
