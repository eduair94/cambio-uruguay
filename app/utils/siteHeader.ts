/** Alto de la barra del sitio (VAppBar), en todos los anchos. En CSS es `--cu-header-height`. */
export const SITE_HEADER_HEIGHT = 64

/** Cuánto hay que bajar de corrido para que se esconda, y cuánto subir para que vuelva. Volver pide
 *  menos a propósito: quien sube está buscando algo. Los dos absorben el temblor del dedo. */
export const HIDE_AFTER = 24
export const SHOW_AFTER = 12

export interface ScrollSample {
  /** `window.scrollY`. En iOS se pasa de los dos extremos mientras rebota. */
  y: number
  /** Alto del documento. */
  page: number
  /** Alto visible. */
  viewport: number
}

export interface HeaderScroll {
  hidden: boolean
  y: number
  page: number
  /** Desde dónde se cuenta el recorrido: el punto más alto con la barra a la vista, el más bajo con
   *  la barra escondida. */
  turn: number
}

export const headerAtRest = (): HeaderScroll => ({ hidden: false, y: 0, page: 0, turn: 0 })

/**
 * El estado de la barra después de un desplazamiento: se esconde al bajar, vuelve al subir y arriba
 * de todo está siempre.
 *
 * Sólo cuenta lo que movió la persona. No cuentan un salto de más de una pantalla en un cuadro (un
 * ancla, «Atrás», cambiar de página) ni la compensación de algo que apareció más arriba (un anuncio,
 * otra tanda de avisos): ahí el documento crece tanto como se corrió la vista.
 */
export function nextHeaderScroll(from: HeaderScroll, sample: ScrollSample): HeaderScroll {
  const { page, viewport } = sample
  const y = Math.min(Math.max(sample.y, 0), Math.max(page - viewport, 0))
  if (y <= SITE_HEADER_HEIGHT) return { hidden: false, y, page, turn: y }

  const travelled = y - from.y
  const grown = page - from.page
  const compensated = grown !== 0 && Math.abs(travelled - grown) < SITE_HEADER_HEIGHT ? grown : 0
  const byHand = travelled - compensated
  const ignored = Math.abs(byHand) > viewport ? travelled : compensated
  const start = from.turn + ignored

  if (from.hidden) {
    const lowest = Math.max(start, y)
    return lowest - y >= SHOW_AFTER
      ? { hidden: false, y, page, turn: y }
      : { hidden: true, y, page, turn: lowest }
  }
  const highest = Math.min(start, y)
  return y - highest >= HIDE_AFTER
    ? { hidden: true, y, page, turn: y }
    : { hidden: false, y, page, turn: highest }
}
