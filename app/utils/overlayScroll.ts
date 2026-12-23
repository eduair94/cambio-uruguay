/** Vuetify pone esta clase en <html> mientras un popup fija el documento, y al cerrarlo devuelve
 *  el scroll que había: mover la página antes de eso no sirve. */
const BLOCKED_CLASS = 'v-overlay-scroll-blocked'

/** Si un popup tiene fijado el documento: mientras dura, `window.scrollY` vale 0. */
export const isScrollBlocked = () => document.documentElement.classList.contains(BLOCKED_CLASS)

/** Corre `run` cuando ningún popup fija la página: ya, o apenas se cierre. Devuelve cómo cancelarlo. */
export function whenScrollUnblocked(run: () => void): () => void {
  const root = document.documentElement
  if (!isScrollBlocked()) {
    run()
    return () => {}
  }
  const observer = new MutationObserver(() => {
    if (isScrollBlocked()) return
    observer.disconnect()
    run()
  })
  observer.observe(root, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
