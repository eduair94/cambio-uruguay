import { effectScope, shallowRef, watch } from 'vue'
import {
  useScrollStrategies,
  type ScrollStrategyFunction,
} from 'vuetify/lib/components/VOverlay/scrollStrategies.js'

/**
 * Vuetify 4.2.2 inicia «block» un temporizador después de abrir, aunque Suspense todavía
 * no haya montado el overlay (BACKEND-13). Esperamos su raíz y le delegamos el bloqueo
 * original, incluidos los contenedores anidados y la restauración de la posición.
 * Vuetify no exporta «block» por separado. Retirar este adaptador cuando la prueba
 * dialogScroll.test.ts pase con la estrategia de fábrica.
 */
export const blockDialogScroll: ScrollStrategyFunction = (data, props) => {
  watch(
    data.root,
    (root, _, onCleanup) => {
      if (!root || !data.isActive.value) return
      // El bloqueo pertenece a este elemento. Al cerrar o desmontar, Vuetify necesita
      // la misma raíz para soltarlo, aunque Vue ya haya vaciado la referencia.
      const scope = effectScope()
      onCleanup(() => scope.stop())
      scope.run(() =>
        useScrollStrategies(
          { scrollStrategy: 'block', contained: props.contained },
          { ...data, root: shallowRef(root) }
        )
      )
    },
    { immediate: true, flush: 'post' }
  )
}
