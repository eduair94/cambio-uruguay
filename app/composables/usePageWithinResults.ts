import { pageWithinResults } from '~/utils/pageWithinResults'

/**
 * Un directorio paginado parado en una página que su búsqueda no tiene (un enlace viejo, una URL
 * escrita a mano, un catálogo que achicó) pasa a la última que sí existe, o a la primera si la
 * búsqueda quedó vacía. Por defecto reemplaza la URL, así «Atrás» no vuelve a la página que no
 * existe; un directorio que maneja su página de otra manera pasa `go`.
 *
 * `total` tiene que ser el de la búsqueda de AHORA: mientras llega la respuesta de otra
 * búsqueda devolvé `null`, o una página válida de los filtros nuevos se mandaría al final de
 * los viejos. Sólo en el navegador: en el servidor no hay a quién reemplazarle la URL.
 */
export function usePageWithinResults(options: {
  page: () => number
  total: () => number | null | undefined
  perPage: () => number
  /** El nombre del parámetro de la URL (`page`, o `pagina` en computadoras y cortadoras). */
  param?: string
  go?: (page: number) => void
}) {
  if (import.meta.server) return
  const route = useRoute()
  const router = useRouter()
  const param = options.param ?? 'page'
  watch(
    () => [options.page(), options.total(), options.perPage()] as const,
    ([page, total, perPage]) => {
      if (total === null || total === undefined) return
      const target = pageWithinResults(page, total, perPage)
      if (target === page) return
      if (options.go) return options.go(target)
      const { [param]: _dropped, ...rest } = route.query
      const query = target <= 1 ? rest : { ...rest, [param]: String(target) }
      router.replace({ path: route.path, query, hash: route.hash })
    },
    { immediate: true }
  )
}
