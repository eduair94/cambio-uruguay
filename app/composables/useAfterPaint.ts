import { getCurrentScope, onScopeDispose, readonly, shallowRef, watch, type ShallowRef } from 'vue'

/** Una pestaña de fondo no dibuja cuadros: pasado este tiempo se sigue igual. */
const HIDDEN_TAB_MS = 250

/** Corre `run` después de que el navegador dibujó lo que ya cambió. Devuelve cómo cancelarlo. */
export function afterNextPaint(run: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let done = false
  const cancel = () => {
    done = true
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    clearTimeout(fallback)
  }
  const finish = () => {
    if (done) return
    cancel()
    run()
  }
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(finish)
  })
  const fallback = setTimeout(finish, HIDDEN_TAB_MS)
  return cancel
}

/**
 * El valor de `source`, un cuadro más tarde. Para lo que cuesta calcular a partir de una elección:
 * el botón queda marcado enseguida y la lista y el mapa se rehacen después de dibujarlo.
 */
export function useAfterPaint<T>(source: () => T): Readonly<ShallowRef<T>> {
  const settled = shallowRef(source()) as ShallowRef<T>
  let cancel: (() => void) | undefined
  watch(source, value => {
    cancel?.()
    cancel = afterNextPaint(() => {
      settled.value = value
    })
  })
  if (getCurrentScope()) onScopeDispose(() => cancel?.())
  return readonly(settled) as Readonly<ShallowRef<T>>
}
