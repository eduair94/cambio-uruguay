/**
 * Volver a una lista y encontrar el aviso que se abrió a la misma altura de la pantalla.
 *
 * Restaurar el `scrollY` no alcanza: al volver, lo que está arriba de la lista puede medir otra
 * cosa (un anuncio que todavía no cargó, un bloque que se pide de nuevo) y el mismo número de
 * píxeles cae sobre otros avisos. Medido en producción el 3/12/2026 en /alquileres-uruguay a
 * 390 px: el router devolvía la página a 2.500 px y la tarjeta abierta quedaba 260 px más arriba,
 * fuera de la vista. Por eso se guarda QUÉ aviso se abrió y a qué altura de la pantalla estaba, y
 * al volver se corrige la diferencia contra ese aviso, no contra el documento.
 *
 * Vale para el «atrás» del navegador y para un enlace que vuelve a la misma búsqueda (el «Volver»
 * de una ficha abierta en otra pestaña, por ejemplo): en los dos casos la búsqueda es la misma
 * URL. Una lista que ya no tiene ese aviso en el DOM (otra página, otro filtro) se deja como está.
 */
import {
  listReturnAnchorDelta,
  listReturnAnchorTop,
  parseListReturnAnchor,
  type ListReturnAnchor,
} from '~/utils/listReturnAnchor'

const STORAGE_PREFIX = 'cu_return_anchor:'
/** Cuánto se espera a que el aviso aparezca (la lista se pide de nuevo en una navegación fría). */
const WAIT_MS = 3000

export interface ListReturnAnchorOptions {
  /** Una por lista: dos directorios no comparten el aviso abierto. */
  id: string
  /** La búsqueda que se compara al volver, sin `#` (los filtros y la página, tal cual la URL). */
  path: () => string
  /** El elemento del aviso en la lista, o null si no está dibujado. */
  find: (key: string) => HTMLElement | null
}

export function useListReturnAnchor(options: ListReturnAnchorOptions) {
  const storageKey = `${STORAGE_PREFIX}${options.id}`
  const nuxtApp = useNuxtApp()

  function read(): ListReturnAnchor | null {
    try {
      return parseListReturnAnchor(window.sessionStorage.getItem(storageKey))
    } catch {
      return null
    }
  }

  function clear() {
    try {
      window.sessionStorage.removeItem(storageKey)
    } catch {
      /* Sin almacenamiento no hay nada guardado. */
    }
  }

  /** Antes de salir hacia la ficha: qué aviso y dónde estaba en la pantalla. */
  function remember(key: string) {
    if (!import.meta.client) return
    const element = options.find(key)
    if (!element) return
    const box = element.getBoundingClientRect()
    const anchor: ListReturnAnchor = {
      path: options.path(),
      key,
      top: listReturnAnchorTop(box.top, box.height, window.innerHeight),
      at: Date.now(),
    }
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(anchor))
    } catch {
      /* La navegación sigue sin esto. */
    }
  }

  // El router de Nuxt pone la posición guardada (o la del `#ancla`) un cuadro después de
  // `page:finish`: la corrección tiene que llegar después, o el router la pisa.
  let pageFinished = nuxtApp.isHydrating
  if (import.meta.client && !pageFinished) {
    nuxtApp.hooks.hookOnce('page:finish', () => {
      pageFinished = true
    })
  }

  onMounted(() => {
    const anchor = read()
    if (!anchor) return
    if (!listReturnAnchorDelta(anchor, options.path(), Date.now(), 0).matches) {
      // Otra búsqueda o un recuerdo viejo: no sirve para nada más.
      clear()
      return
    }
    const started = Date.now()
    const tick = () => {
      const element = pageFinished ? options.find(anchor.key) : null
      if (element) {
        // Dos cuadros: el del router y el de la lista ya pintada.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const { delta } = listReturnAnchorDelta(
              anchor,
              options.path(),
              Date.now(),
              element.getBoundingClientRect().top
            )
            if (delta) window.scrollBy({ top: delta, behavior: 'instant' })
            clear()
          })
        )
        return
      }
      if (Date.now() - started < WAIT_MS) window.setTimeout(tick, 100)
      else clear()
    }
    tick()
  })

  return { remember }
}
