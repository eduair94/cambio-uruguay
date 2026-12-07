import { pauseScrollRecording, recordScroll, resumeScrollRecording } from '~/utils/scrollRestore'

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
  router.afterEach((_to, _from, failure) => {
    if (failure) resumeScrollRecording()
  })
})
