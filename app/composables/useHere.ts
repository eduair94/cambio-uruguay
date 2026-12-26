/**
 * «¿Cuál me queda más cerca?»: la posición de quien visita, pedida recién cuando toca el botón. Vive en
 * el navegador y no viaja a ningún lado; `error` dice por qué no se pudo, con qué hacer en su lugar.
 */
export function useHere() {
  const here = shallowRef<{ lat: number; lng: number } | null>(null)
  const locating = ref(false)
  const error = ref('')

  function locate() {
    error.value = ''
    if (!import.meta.client || !('geolocation' in navigator)) {
      error.value = 'Este navegador no permite compartir la ubicación. Acercá el mapa a tu zona.'
      return
    }
    locating.value = true
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        locating.value = false
        here.value = { lat: coords.latitude, lng: coords.longitude }
      },
      failure => {
        locating.value = false
        error.value =
          failure.code === failure.PERMISSION_DENIED
            ? 'No diste permiso para usar tu ubicación. Acercá el mapa a tu zona para verlos.'
            : 'No se pudo leer tu ubicación (probá con el GPS encendido). Acercá el mapa a tu zona.'
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    )
  }
  return { here, locating, error, locate }
}
