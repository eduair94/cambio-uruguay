import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'

/** Pausa después del último cambio antes de buscar: lo que tarda en escribirse un año o un precio. */
export const LIVE_FILTERS_DELAY_MS = 700

/**
 * Los filtros de la columna de escritorio se aplican solos (2026-12-20, pedido del dueño). Antes
 * cada cambio esperaba un «Aplicar» al pie de una columna que scrollea por dentro: con «Más
 * filtros» abierto el botón quedaba lejos del campo recién tocado, y la lista de al lado seguía
 * mostrando la búsqueda anterior sin avisar. El cajón del celular no cambia: tapa los resultados,
 * así que ahí se elige todo y se confirma con «Ver N avisos».
 *
 *   const live = useLiveFilters(() => draft, apply, () => !props.mobile)
 *   watch(() => props.query, next => {
 *     Object.assign(draft, toDraft(next))
 *     live.synced()
 *   })
 *
 * Un cambio dispara `apply` tras `LIVE_FILTERS_DELAY_MS` sin cambios nuevos: elegir en un select
 * busca casi en el acto, escribir «2015» no busca «2», «20» y «201». Lo que llega de afuera (la
 * URL que cambió por un chip, «Limpiar», el botón Atrás) se copia al borrador y se marca con
 * `synced()`, que lo toma como punto de partida: sin eso, cada búsqueda nueva volvería a disparar
 * la misma búsqueda desde el borrador.
 *
 * `source` devuelve todo lo que el formulario aplica: un borrador, o varios (equipar guarda la
 * ficha aparte; las oportunidades, los filtros del aviso). Se compara serializado, así que un
 * cambio adentro de una lista también cuenta.
 */
export function useLiveFilters(
  source: () => unknown,
  apply: () => void,
  enabled: MaybeRefOrGetter<boolean>,
  delay = LIVE_FILTERS_DELAY_MS
) {
  const snapshot = () => JSON.stringify(source())
  let applied = snapshot()
  let timer: ReturnType<typeof setTimeout> | undefined

  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }

  watch(snapshot, now => {
    cancel()
    if (!toValue(enabled) || now === applied) return
    timer = setTimeout(() => {
      timer = undefined
      const current = snapshot()
      if (current === applied) return
      applied = current
      apply()
    }, delay)
  })
  onScopeDispose(cancel)

  return {
    /** El borrador ya tiene lo que vino de afuera: no hay que volver a buscarlo. */
    synced() {
      applied = snapshot()
    },
  }
}
