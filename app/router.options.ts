import type { RouterConfig } from 'nuxt/schema'
import type { RouteLocationNormalized } from 'vue-router'
import { START_LOCATION } from 'vue-router'
import {
  beginScrollRestore,
  endScrollRestore,
  holdScrollAnchoring,
  poppedScroll,
  recordedScroll,
  resumeScrollRecording,
  waitForRoom,
} from '~/utils/scrollRestore'

/**
 * El `scrollBehavior` de Nuxt (nuxt/dist/pages/runtime/router.options.js) con un solo cambio: al
 * volver con «atrás» o «adelante» la posición guardada se repone cuando la página ya tiene alto
 * para ella, con el anclaje de Chrome apagado mientras tanto. Lo que pasaba y por qué, en
 * `utils/scrollRestore.ts`. Ir a otra página sigue yendo arriba y un `#ancla` sigue igual.
 */
export default <RouterConfig>{
  scrollBehavior(to, from, savedPosition) {
    const nuxtApp = useNuxtApp()
    const hashBehavior = useRouter().options?.scrollBehaviorType ?? 'auto'
    // Se consume en toda navegación, así un `popstate` viejo no se confunde con éste.
    const popped = poppedScroll(window.history.state)
    if (to.path.replace(/\/$/, '') === from.path.replace(/\/$/, '')) {
      resumeScrollRecording()
      // Sólo cambió un filtro: el `#ancla` con el que se entró no vuelve a tirar de la página.
      if (to.hash && to.hash === from.hash && to.fullPath !== from.fullPath) return false
      if (from.hash && !to.hash) return { left: 0, top: 0 }
      if (to.hash) return { el: to.hash, top: hashScrollMarginTop(to.hash), behavior: hashBehavior }
      return false
    }
    const allowsTop =
      typeof to.meta.scrollToTop === 'function'
        ? to.meta.scrollToTop(to, from)
        : to.meta.scrollToTop
    if (allowsTop === false || from === START_LOCATION) resumeScrollRecording()
    if (allowsTop === false) return false
    if (from === START_LOCATION) return position(to, from, savedPosition, hashBehavior)

    // La posición medida por nosotros gana a la de vue-router, que lee 0 con un popup abierto, y
    // la reemplaza cuando no hay ninguna: un Atrás hacia una entrada guardada en modo 'auto'.
    const recorded = savedPosition ? recordedScroll(window.history.state) : popped
    const saved =
      recorded !== undefined ? { left: savedPosition?.left ?? 0, top: recorded } : savedPosition
    beginScrollRestore(Boolean(saved))
    const release = saved ? holdScrollAnchoring() : null
    return new Promise(resolve => {
      const done = (value: ReturnType<typeof position> | false) => {
        resolve(value)
        release?.()
        endScrollRestore()
      }
      const restore = () =>
        requestAnimationFrame(async () => {
          if (!saved) return done(position(to, from, saved, hashBehavior))
          const room = await waitForRoom(saved.top ?? 0)
          done(room ? saved : false)
        })
      nuxtApp.hooks.hookOnce('page:loading:end', () => {
        const transition = (nuxtApp as unknown as Record<string, Promise<void> | undefined>)[
          '~transitionPromise'
        ]
        if (transition) void transition.then(restore)
        else restore()
      })
    })
  },
}

function hashScrollMarginTop(selector: string): number {
  try {
    const element = document.querySelector(selector)
    if (element)
      return (
        (Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0) +
        (Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)
      )
  } catch {
    /* Un `#` que no es un selector válido no lleva margen. */
  }
  return 0
}

function position(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  savedPosition: { left?: number; top?: number } | null,
  hashBehavior: ScrollBehavior
) {
  if (savedPosition) return savedPosition
  if (to.hash)
    return {
      el: to.hash,
      top: hashScrollMarginTop(to.hash),
      behavior: to.path !== from.path ? hashBehavior : ('instant' as ScrollBehavior),
    }
  return { left: 0, top: 0 }
}
