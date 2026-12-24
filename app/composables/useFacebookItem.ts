import { facebookItemIdFromUrl, type FacebookItemView } from '~/utils/facebookItem'

/**
 * Lo que sabemos de la ficha de un aviso de Facebook Marketplace (fotos copiadas, texto del
 * vendedor, estado, marca: docs/app/FB_FOTOS.md), leído una vez por aviso y por pestaña.
 *
 * Sólo el navegador escribe en este caché: el servidor pinta la lista con lo de la tarjeta, así que
 * nada de un visitante pasa a otro. De un aviso todavía no leído («pending») queda su fecha de
 * publicación, pero al volver a abrirlo se pregunta de nuevo: el pedido mismo lo puso primero en la
 * cola.
 */
const items = shallowReactive(new Map<string, FacebookItemView>())
const inflight = new Map<string, Promise<void>>()

function load(id: string): void {
  const known = items.get(id)
  if ((known && known.status !== 'pending') || inflight.has(id)) return
  const request = $fetch<FacebookItemView>(`/api/facebook/aviso/${id}`, { retry: 0 })
    .then(view => {
      if (view?.status) items.set(id, view)
    })
    // Sin respuesta, la vista rápida sigue con lo de la tarjeta.
    .catch(() => undefined)
    .finally(() => inflight.delete(id))
  inflight.set(id, request)
}

/**
 * La ficha del aviso al que lleva `href`, cuando es de Marketplace y la vista está abierta; null
 * mientras no llegó, o si el enlace es de otro portal.
 */
export function useFacebookItem(
  href: () => string | null | undefined,
  active: () => boolean
): ComputedRef<FacebookItemView | null> {
  const id = computed(() => facebookItemIdFromUrl(href()))
  if (import.meta.client) {
    watch(
      [id, active],
      ([current, on]) => {
        if (current && on) load(current)
      },
      { immediate: true }
    )
  }
  return computed(() => (id.value ? (items.get(id.value) ?? null) : null))
}

/**
 * Lo mismo para todos los avisos de una propiedad (alquileres junta los de cada portal): pide la
 * ficha de cada enlace de Marketplace y devuelve con qué leer cada una por id, null mientras no
 * llegó. Leída dentro de un `computed`, lo vuelve a calcular cuando llega.
 */
export function useFacebookItems(
  hrefs: () => readonly (string | null | undefined)[],
  active: () => boolean
): (id: string) => FacebookItemView | null {
  if (import.meta.client) {
    watch(
      () => (active() ? hrefs().map(facebookItemIdFromUrl).filter(Boolean).join(',') : ''),
      ids => {
        for (const id of ids ? ids.split(',') : []) load(id)
      },
      { immediate: true }
    )
  }
  return id => items.get(id) ?? null
}
