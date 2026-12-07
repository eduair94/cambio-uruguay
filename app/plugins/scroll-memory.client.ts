import {
  notePopstate,
  pauseScrollRecording,
  recordScroll,
  resumeScrollRecording,
} from '~/utils/scrollRestore'

/**
 * La posición real de cada entrada del historial, para que «atrás» vuelva adonde estaba la persona
 * aunque al salir un popup tuviera el documento fijo (`utils/scrollRestore.ts`). La lee
 * `router.options.ts`.
 */
export default defineNuxtPlugin(() => {
  const router = useRouter()
  const root = document.documentElement
  window.addEventListener(
    'scroll',
    () =>
      recordScroll(
        window.history.state,
        window.scrollY,
        root.classList.contains('v-overlay-scroll-blocked')
      ),
    { passive: true }
  )
  // Desde que empieza una navegación a otra página hasta que su scroll quedó puesto (lo reanuda
  // `router.options.ts`), lo que se scrollee es de la página que se va.
  router.beforeEach((to, from) => {
    if (to.path !== from.path) pauseScrollRecording()
  })
  window.addEventListener('popstate', event => notePopstate(event.state))
  /*
   * vue-router anota la posición de la entrada que se deja sólo en modo 'manual', y Nuxt deja
   * 'auto' hasta la segunda navegación interna; un popup que se cierra también lo devuelve a
   * 'auto' (`utils/overlayHistory.ts`). `beforeResolve` corre después de todas las guardas
   * —también la que desapila los popups— y justo antes de escribir el historial.
   */
  router.beforeResolve(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  })
  router.afterEach((_to, _from, failure) => {
    if (failure) resumeScrollRecording()
  })
})
