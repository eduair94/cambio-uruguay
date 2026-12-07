/** Una caja geográfica: sur, oeste, norte, este (grados). */
export type GeoBox = readonly [south: number, west: number, north: number, east: number]

/**
 * Lo que un mapa tiene en pantalla cuando la cámara se detiene (components/map/LocationsMap.vue,
 * evento `view-change`). `user` es false mientras la cámara sigue donde la dejó el encuadre
 * automático: así la página distingue «el mapa encuadró los resultados» de «alguien lo movió».
 */
export interface MapView {
  bounds: GeoBox
  zoom: number
  user: boolean
}

/** ¿Cae el punto dentro de la caja? Los bordes cuentan. */
export function inGeoBox(lat: number, lng: number, box: GeoBox): boolean {
  return lat >= box[0] && lat <= box[2] && lng >= box[1] && lng <= box[3]
}

/** La misma caja con `margin` grados más por cada lado. */
export function expandGeoBox(box: GeoBox, margin: number): GeoBox {
  return [box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin]
}

/**
 * La caja de los puntos que caen dentro de `box`, o `null` si ninguno cae.
 *
 * Es lo que encuadra un mapa que sabe DÓNDE se busca: los puntos de afuera se siguen dibujando,
 * pero no deciden la cámara. Medido en producción el 5/12/2026: de 2.387 alquileres de
 * «Montevideo», tres traían la coordenada en Salto, Durazno y Treinta y Tres (un pin mal puesto en
 * el portal de origen), y encuadrar sobre todos mostraba el país entero con un solo grupo de 2.384
 * sobre la capital.
 */
export function boundsWithin(
  points: ReadonlyArray<{ lat: number; lng: number }>,
  box: GeoBox
): GeoBox | null {
  let south = Infinity
  let west = Infinity
  let north = -Infinity
  let east = -Infinity
  for (const { lat, lng } of points) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inGeoBox(lat, lng, box)) continue
    if (lat < south) south = lat
    if (lat > north) north = lat
    if (lng < west) west = lng
    if (lng > east) east = lng
  }
  return south === Infinity ? null : [south, west, north, east]
}
