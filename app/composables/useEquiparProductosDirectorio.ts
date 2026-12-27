import type { ClosedMode } from '~/composables/useClosedMode'
import {
  EQUIPAR_PRODUCTOS_EMPTY_FACETS,
  equiparProductosChips,
  equiparProductosFiltered,
  equiparProductosNormalize,
  equiparProductosParams,
  equiparProductosWithout,
  type EquiparProductosQuery,
  type EquiparProductosResponse,
  type EquiparQueryKey,
  type RetailProductosVertical,
} from '~/utils/equiparProductos'

/**
 * The state behind both directory pages (/equipar-casa-uruguay/productos and
 * /equipar-casa-uruguay/productos/<categoria>): the query read off the URL, the API call that
 * follows it, and the two ways of changing it. `fixedCategoria` is the per-category page's
 * route param — it never travels in the query string, so every URL of that page is that category.
 *
 * `async` because the SSR fetch has to be awaited in setup; the pages `await` this.
 *
 * `options.apiPath` es lo único que separa a este directorio del de movilidad
 * (/monopatines-electricos-uruguay, /bicicletas-electricas-uruguay): las dos colecciones guardan
 * la misma fila y las dos rutas contestan la misma forma (`server/utils/retailProductos.ts`), así
 * que la página elige de cuál come y el estado, los chips y el `noindex` de las URLs filtradas son
 * los mismos. `options.key` tiene que ser distinto por vertical: dos páginas con la misma clave de
 * `useAsyncData` se pisan la respuesta.
 */
export async function useEquiparProductosDirectorio(
  fixedCategoria = '',
  options: {
    apiPath?: string
    key?: string
    vertical?: RetailProductosVertical
    /** La página es de una marca (/productos/lavarropas/james): va siempre en el pedido. */
    marca?: string
    /** La página de lo que ya no se ofrece: suma sus filtros al pedido y a la dirección. */
    closed?: ClosedMode
  } = {}
) {
  const apiPath = options.apiPath ?? '/api/equipar/productos'
  // Contra qué vocabulario se valida la categoría: la de movilidad no existe en el de equipar, y
  // validada contra el equivocado se cae en silencio (bug medido el 22/9/2026).
  const vertical = options.vertical ?? 'equipar'
  const fixedMarca = options.marca ?? ''
  /** Lo que la página ya dice por sí sola: ni chip, ni parámetro, ni motivo para el `noindex`. */
  const fixed = [
    ...(fixedCategoria ? (['categoria'] as const) : []),
    ...(fixedMarca ? (['marca'] as const) : []),
  ]
  const route = useRoute()
  const router = useRouter()

  const query = computed<EquiparProductosQuery>(() =>
    equiparProductosNormalize(
      {
        ...(route.query as Record<string, unknown>),
        categoria: fixedCategoria || (route.query.categoria as unknown),
        ...(fixedMarca ? { marca: fixedMarca } : {}),
      },
      vertical
    )
  )

  const { data, error, pending } = await useAsyncData(
    options.key ??
      ['equipar-productos', fixedCategoria || 'todo', fixedMarca].filter(Boolean).join('-'),
    () =>
      $fetch<EquiparProductosResponse>(apiPath, {
        query: { ...equiparProductosParams(query.value), ...options.closed?.applied() },
      }),
    { watch: [query] }
  )

  const facets = computed(() => data.value?.facets ?? EQUIPAR_PRODUCTOS_EMPTY_FACETS)
  const chips = computed(() =>
    equiparProductosChips(query.value, facets.value, fixedCategoria, fixedMarca)
  )
  /** Any filter beyond the route's own category: those URLs are thin copies and go `noindex`. */
  const filtered = computed(() => equiparProductosFiltered(query.value, fixed))

  function update(next: EquiparProductosQuery) {
    const params = equiparProductosParams({
      ...next,
      ...(fixedCategoria ? { categoria: '' } : {}),
      ...(fixedMarca ? { marca: '' } : {}),
    })
    // Outside the fixed page a variant is only meaningful with its category, and `params` already
    // dropped it; inside, the category is implied by the route and the variant must survive alone.
    if (fixedCategoria && next.variante) params.variante = next.variante
    router.replace({ query: { ...params, ...options.closed?.next() } })
  }

  const remove = (keys: ReadonlyArray<EquiparQueryKey>) =>
    update(equiparProductosWithout(query.value, keys))

  const clear = () => {
    options.closed?.clear()
    update(
      equiparProductosNormalize({ categoria: fixedCategoria, orden: query.value.orden }, vertical)
    )
  }

  return { query, data, error, pending, facets, chips, filtered, update, remove, clear }
}
