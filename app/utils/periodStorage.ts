// El período que el lector eligió la última vez en /historico, guardado en
// localStorage. Con los datos del sitio bloqueados, el getter
// `window.localStorage` tira una SecurityError (DOMException) y, en onMounted,
// eso cortaba el arranque de la página (Sentry CAMBIO-URUGUAY-BACKEND-17,
// Chrome 144). Leer y guardar nunca tiran: sin almacenamiento, no hay recuerdo.

export const PERIOD_STORAGE_KEY = 'cambio-uruguay-period'

export function readSavedPeriod(): string | null {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage.getItem(PERIOD_STORAGE_KEY)
  } catch {
    return null
  }
}

export function writeSavedPeriod(period: number): void {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(PERIOD_STORAGE_KEY, period.toString())
  } catch {
    // Sin almacenamiento disponible: el período sigue en la URL.
  }
}
