import { computed, inject, provide, ref, watch } from 'vue'
import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { ClosedRubro } from '~/utils/closedListings'
import {
  CLOSED_SCOPE_KEYS,
  closedScopeChips,
  closedScopeOf,
  closedScopeParams,
  type ClosedFacets,
  type ClosedScope,
  type ClosedScopeChip,
  type ClosedScopeSort,
} from '~/utils/closedScope'

/**
 * Un directorio mirando lo que ya no se ofrece (docs/app/AVISOS_VENDIDOS.md). La página
 * (`/autos-usados-uruguay/vendidos`) lo crea y el directorio de siempre, sus filtros, su barra y sus
 * tarjetas lo encuentran con `useClosed()`; sin él, null, y son el directorio de lo publicado.
 *
 *     const closed = useClosedMode('movilidad', () => data.value?.closed)
 */
export interface ClosedMode {
  rubro: ClosedRubro
  /** Lo aplicado: lo que dice la dirección. */
  scope: ComputedRef<ClosedScope>
  /** Lo que se está eligiendo; en la columna de escritorio se aplica solo. */
  draft: Ref<ClosedScope>
  facets: ComputedRef<ClosedFacets | null>
  /** Los filtros propios puestos, para dibujarlos junto a los del directorio. */
  chips: ComputedRef<ClosedScopeChip[]>
  /** Los parámetros aplicados: se suman a cada pedido del directorio. */
  applied: () => Record<string, string>
  /** Los elegidos: se suman a la dirección cuando el directorio aplica sus filtros. */
  next: () => Record<string, string>
  /**
   * Los de un panel que se confirma con un botón: los elegidos al confirmar; en cualquier otro cambio
   * (página, orden, sacar un filtro) los aplicados, con el orden nuevo.
   */
  forNext: (confirmed: boolean) => Record<string, string>
  /** Aplica lo elegido sin tocar los filtros del directorio; vuelve a la primera página. */
  apply: (change?: Partial<ClosedScope>) => void
  /** El próximo pedido usa el orden del directorio y no uno de los de estas páginas. */
  useOwnSort: () => void
  /** Vuelve lo elegido a lo aplicado (se cerró el cajón sin confirmar). */
  reset: () => void
  /** Saca los filtros propios; los aplica el directorio al limpiar los suyos. */
  clear: () => void
}

const CLOSED_MODE: InjectionKey<ClosedMode> = Symbol('closed-mode')
const PAGE_KEYS = ['page', 'pagina']

export function useClosedMode(
  rubro: ClosedRubro,
  facets: () => ClosedFacets | null | undefined
): ClosedMode {
  const route = useRoute()
  const router = useRouter()
  const scope = computed(() => closedScopeOf(route.query as Record<string, unknown>))
  const draft = ref<ClosedScope>({ ...scope.value })
  const reset = () => {
    draft.value = { ...scope.value }
  }
  watch(scope, reset)

  const mode: ClosedMode = {
    rubro,
    scope,
    draft,
    facets: computed(() => facets() ?? null),
    chips: computed(() => closedScopeChips(scope.value, rubro)),
    applied: () => closedScopeParams(scope.value),
    next: () => closedScopeParams(draft.value),
    forNext: confirmed =>
      closedScopeParams(
        confirmed ? draft.value : { ...scope.value, ordenCierre: draft.value.ordenCierre }
      ),
    apply(change = {}) {
      draft.value = { ...draft.value, ...change }
      const own = [...CLOSED_SCOPE_KEYS, ...PAGE_KEYS] as readonly string[]
      const rest = Object.fromEntries(
        Object.entries(route.query).filter(([key]) => !own.includes(key))
      )
      router.replace({ query: { ...rest, ...closedScopeParams(draft.value) } })
    },
    useOwnSort() {
      draft.value = { ...draft.value, ordenCierre: 'directorio' }
    },
    reset,
    clear() {
      draft.value = closedScopeOf({ ordenCierre: draft.value.ordenCierre })
    },
  }
  provide(CLOSED_MODE, mode)
  return mode
}

/** El modo de la página que me contiene; null en un directorio de avisos publicados. */
export const useClosed = (): ClosedMode | null => inject(CLOSED_MODE, null)

interface SortItem {
  title: string
  value: string
  short?: string
}
const CLOSED_SORT_ITEMS: readonly SortItem[] = [
  { title: 'Vendidos primero', value: 'cierre:' },
  { title: 'Se fueron más rápido', value: 'cierre:rapido', short: 'Más rápidos' },
  { title: 'Tardaron más en irse', value: 'cierre:lento', short: 'Más lentos' },
]
const CLOSED_SORT_ITEMS_RENT: readonly SortItem[] = [
  { title: 'Alquilados primero', value: 'cierre:' },
  ...CLOSED_SORT_ITEMS.slice(1),
]

/**
 * El menú de orden de un directorio, con los órdenes de lo cerrado adelante cuando está en ese modo.
 * Elegir uno del directorio lo anuncia en `ordenCierre`, así el valor por defecto del directorio
 * (que no viaja en la dirección) también se puede elegir.
 */
export function useClosedSort<Item extends SortItem>(directory: {
  items: () => readonly Item[]
  value: () => string
  pick: (value: string) => void
}) {
  const closed = useClosed()
  const items = computed<readonly SortItem[]>(() =>
    closed
      ? [
          ...(closed.rubro === 'alquileres' ? CLOSED_SORT_ITEMS_RENT : CLOSED_SORT_ITEMS),
          ...directory.items(),
        ]
      : directory.items()
  )
  const value = computed(() =>
    closed && closed.scope.value.ordenCierre !== 'directorio'
      ? `cierre:${closed.scope.value.ordenCierre}`
      : directory.value()
  )
  function pick(next: string) {
    if (closed && next.startsWith('cierre:'))
      return closed.apply({ ordenCierre: next.slice('cierre:'.length) as ClosedScopeSort })
    closed?.useOwnSort()
    directory.pick(next)
  }
  return { items, value, pick }
}
