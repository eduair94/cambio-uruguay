// El proxy de Google Maps del servidor, para lo que se pide en vivo de un negocio.

/** Vacío si el sitio no lo tiene configurado. */
export function googlePlacesBase(): string {
  const { casasReviews, movingReviews } = useRuntimeConfig()
  return String(movingReviews?.gmapsUrl || casasReviews?.gmapsUrl || '').replace(/\/+$/, '')
}

export const fetchPlacePhoto = async (
  base: string,
  reference: string,
  width: number
): Promise<Uint8Array> =>
  new Uint8Array(
    await $fetch<ArrayBuffer>(`${base}/placePhoto`, {
      params: { maxwidth: width, photoreference: reference },
      responseType: 'arrayBuffer',
      timeout: 15_000,
      retry: 0,
    })
  )
