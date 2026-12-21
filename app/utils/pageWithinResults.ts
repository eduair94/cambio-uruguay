/**
 * La página que pide la URL de un directorio, y adónde va cuando ya no existe.
 *
 * Medido el 21/12/2026: `/autos-usados-uruguay?page=600` mostraba la página 1 (el lector
 * convertía cualquier número mayor a 500 en "sin página"), `/venta-viviendas-uruguay?page=600`
 * mostraba la 500 diciendo «Página 500 de 940», y las páginas 501 a 940 no existían para nadie:
 * unos 10.000 avisos de cada directorio sólo se alcanzaban filtrando. Y `/alquileres-uruguay`
 * pasado el final decía «No encontramos alquileres con estos filtros» sin ningún filtro puesto,
 * con 74.871 avisos en el contador de arriba.
 *
 * El tope de la URL es sólo un límite de cordura sobre lo que se escribe a mano: el servidor ya
 * ordena TODA la búsqueda antes de saltear, así que la página 900 cuesta lo mismo que la 1
 * (medido: 2–5 s las dos en `/api/property-sales`).
 */
export const DIRECTORY_MAX_PAGE = 10_000

/**
 * `?page=` leído de una URL: un entero desde 1, recortado al tope. Lo que no es un entero
 * («abc», «3.5», un objeto) es la página 1; un número mayor al tope es el tope, nunca la 1.
 */
export function directoryPage(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value
  const text = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : ''
  if (!/^\d+$/.test(text)) return 1
  const n = Number(text)
  return n < 1 ? 1 : Math.min(n, DIRECTORY_MAX_PAGE)
}

/** Cuántas páginas tiene una búsqueda (al menos una: la vacía también es una página). */
export function directoryPageCount(total: number, perPage: number): number {
  const safeTotal = Number.isFinite(total) && total > 0 ? total : 0
  const safePer = Number.isFinite(perPage) && perPage > 0 ? perPage : 1
  return Math.min(DIRECTORY_MAX_PAGE, Math.max(1, Math.ceil(safeTotal / safePer)))
}

/**
 * La página que hay que mostrar: la pedida si existe, la última si se pasó del final (un enlace
 * viejo a la página 800 de un catálogo que hoy tiene 600), la primera si no hubo resultados.
 */
export function pageWithinResults(page: number, total: number, perPage: number): number {
  return Math.min(Math.max(1, Math.floor(page) || 1), directoryPageCount(total, perPage))
}
