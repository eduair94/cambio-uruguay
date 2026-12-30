// Lo que `components/rentals/zones/Map.client.vue` dibuja además de los barrios.

/** Un lugar sin polígono: se dibuja como un círculo. */
export interface ZoneMapPoint {
  id: string
  lat: number
  lng: number
  /** En píxeles. */
  radius: number
}
