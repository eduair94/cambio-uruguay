/**
 * Un rango que llega dado vuelta se da vuelta: «desde 2020 hasta 2015» o «desde US$ 30.000 hasta
 * US$ 1.000» es un error de tipeo que la página puede arreglar sola, y devolver cero resultados
 * por él le decía al lector que no había nada.
 *
 * Lo usan todos los directorios con filtros desde/hasta. Hasta el 21/12/2026 sólo alquileres,
 * motos y computadoras lo hacían, cada uno con su copia; autos (año y precio), ventas (precio y
 * superficie) y cortadoras (precio) devolvían 0.
 */
export function orderedRange(
  min: number | null,
  max: number | null
): [number | null, number | null] {
  return min != null && max != null && min > max ? [max, min] : [min, max]
}
