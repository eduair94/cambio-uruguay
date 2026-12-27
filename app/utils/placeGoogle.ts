// Lo que un directorio muestra de la ficha de Google Maps de un negocio: su puntaje, guardado con la fecha
// en que se leyó, y sus opiniones, que se piden en vivo (server/utils/placeGoogleLive.ts).

export interface PlaceReview {
  author: string
  authorUrl: string | null
  rating: number
  /** «Hace 8 meses», como lo escribe Google. */
  when: string
  text: string
}
/** Lo que Google Maps contesta en vivo al tocar el botón de una página: nunca se guarda. */
export interface PlaceGoogleLive {
  rating: number | null
  count: number
  url: string | null
  reviews: PlaceReview[]
  /** Las que subió el propio negocio, como `data:`. */
  photos: string[]
}

/**
 * El puntaje para ordenar: corrido hacia 4,3, el promedio de los directorios, cuando son pocas opiniones.
 * Un 5 con una sola no le gana a un 4,8 con sesenta.
 */
export const placeScore = (rating: number | null | undefined, count: number): number =>
  rating ? (rating * count + 4.3 * 10) / (count + 10) : 0
