import type { ClosedMode } from '~/composables/useClosedMode'
import { rentalReferenceQuery } from '~/utils/rentalReference'
import { normalizeRentalQuery, rentalQueryToParams, type RentalsResponse } from '~/utils/rentals'
import { shareMatchingOffer } from '~/utils/rentalSharedOffer'
import { landingQuery, type SearchLanding } from '~/utils/searchLandings/core'

/**
 * El estado de /alquileres-uruguay, de sus páginas de búsqueda (`landing`) y de su página de lo que
 * ya no se ofrece (`closed`): la búsqueda de la dirección, el punto de referencia y la respuesta. Lo
 * dibuja components/rentals/Directory.vue.
 */
export async function useRentalsDirectory(
  options: { landing?: SearchLanding; closed?: ClosedMode } = {}
) {
  const { landing, closed = null } = options
  const route = useRoute()
  const availability = useRentalAvailability()
  // The filters come from the address bar and the reference point from session state, read as ONE
  // query. The point never goes back into the URL: GA4, the Google tag and every AdSense ad request
  // read the page URL, and the point can be the visitor's own address (utils/rentalReference.ts).
  const rentalReference = useRentalReference()
  const query = computed(() =>
    normalizeRentalQuery({
      ...landingQuery(landing, route.query),
      ...rentalReferenceQuery(rentalReference.reference.value),
    })
  )
  // The site's own API gets the point's coordinates, to measure and sort by distance, and never its
  // label: the server does not read it, and it can be the address the visitor typed.
  const requestParams = computed(() => ({
    ...rentalQueryToParams(query.value, { includeReference: 'point' }),
    ...closed?.applied(),
  }))
  const requestKey = computed(() => JSON.stringify(requestParams.value))
  /** De dónde salen la lista, los conteos y los puntos: lo publicado o lo que ya no se ofrece. */
  const api = closed ? '/api/rentals/alquilados' : '/api/rentals'
  // matchingOffer llega como copia de una de sus ofertas; compartir la referencia hace que el
  // payload la escriba una sola vez (utils/rentalSharedOffer.ts).
  const { data, pending, error, refresh } = await useAsyncData<RentalsResponse>(
    closed ? 'rental-directory-closed' : `rental-directory:${landing?.path ?? ''}`,
    () =>
      $fetch<RentalsResponse>(api, {
        query: availability.withRevision(requestParams.value),
        // Un 503 es la base frenada unos segundos. El reintento de siempre salía en el acto y
        // encontraba la misma demora (Sentry BACKEND-C, 27/12/2026).
        retry: 1,
        retryDelay: 1500,
      }),
    { watch: [requestKey], transform: (response: RentalsResponse) => shareMatchingOffer(response) }
  )
  return {
    availability,
    rentalReference,
    query,
    requestParams,
    requestKey,
    api,
    data,
    pending,
    error,
    refresh,
  }
}

export type RentalsSearch = Awaited<ReturnType<typeof useRentalsDirectory>>
