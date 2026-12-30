// Lo que `components/rentals/zones/Map.client.vue` dibuja además de los barrios.

/** Un lugar sin polígono: se dibuja como un círculo. */
export interface ZoneMapPoint {
  id: string
  lat: number
  lng: number
  /** En píxeles. */
  radius: number
}

/** Los puntos numerados en el orden en que llegan. Dos en el mismo lugar comparten la marca, con los dos números. */
export function numberedPins(
  pins: readonly { lat: number; lng: number }[]
): { lat: number; lng: number; numbers: number[] }[] {
  const places = new Map<string, { lat: number; lng: number; numbers: number[] }>()
  pins.forEach(({ lat, lng }, index) => {
    const key = `${lat},${lng}`
    const place = places.get(key)
    if (place) place.numbers.push(index + 1)
    else places.set(key, { lat, lng, numbers: [index + 1] })
  })
  return [...places.values()]
}
