/** El aviso que se abrió desde una lista y dónde estaba (ver composables/useListReturnAnchor.ts). */
export interface ListReturnAnchor {
  /** La búsqueda, sin `#`. */
  path: string
  key: string
  /** Distancia del aviso al borde de arriba de la pantalla, en px. */
  top: number
  /** Cuándo se abrió, en ms. */
  at: number
}

/** Media hora: más tarde, volver a la búsqueda ya no es «volver adonde estaba». */
export const LIST_RETURN_ANCHOR_MAX_AGE_MS = 30 * 60 * 1000
/** Menos que esto es redondeo de subpíxeles: moverlo se vería como un tirón. */
const TOLERANCE_PX = 4

/** Bajo la cabecera fija y la barra de filtros del teléfono. */
export const LIST_RETURN_ANCHOR_OFFSCREEN_TOP = 128

/**
 * La altura que se guarda. Un aviso que no está en pantalla no puede volver «adonde estaba»: pasa
 * cuando se llega a él con las flechas de la vista rápida, con la lista quieta detrás. Ése vuelve
 * cerca del borde de arriba, a la vista.
 */
export function listReturnAnchorTop(top: number, height: number, viewportHeight: number): number {
  const onScreen = top + height > 0 && top < viewportHeight
  return onScreen ? Math.round(top) : LIST_RETURN_ANCHOR_OFFSCREEN_TOP
}

export function parseListReturnAnchor(raw: string | null): ListReturnAnchor | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<ListReturnAnchor>
    if (
      typeof value.path !== 'string' ||
      typeof value.key !== 'string' ||
      !value.key ||
      typeof value.top !== 'number' ||
      !Number.isFinite(value.top) ||
      typeof value.at !== 'number' ||
      !Number.isFinite(value.at)
    )
      return null
    return { path: value.path, key: value.key, top: value.top, at: value.at }
  } catch {
    return null
  }
}

/**
 * Si la lista de ahora es la misma búsqueda y cuánto hay que desplazar para que el aviso vuelva a
 * su altura (`top` actual menos el guardado). `delta` es 0 cuando no corresponde moverse.
 */
export function listReturnAnchorDelta(
  anchor: ListReturnAnchor,
  currentPath: string,
  now: number,
  currentTop: number
): { matches: boolean; delta: number } {
  const matches =
    anchor.path === currentPath.split('#')[0] &&
    now - anchor.at >= 0 &&
    now - anchor.at <= LIST_RETURN_ANCHOR_MAX_AGE_MS
  if (!matches) return { matches, delta: 0 }
  const delta = Math.round(currentTop - anchor.top)
  return { matches, delta: Math.abs(delta) > TOLERANCE_PX ? delta : 0 }
}
