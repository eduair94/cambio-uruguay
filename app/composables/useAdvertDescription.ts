import { feedHasDescriptions, type DescriptionSource } from '~/utils/advertDescription'

/**
 * El texto del vendedor del aviso abierto en la vista rápida, leído una vez por aviso y por pestaña
 * (docs/app/DESCRIPCIONES.md). `source` null = no hay qué pedir (cerrada, o un aviso de Facebook, cuyo
 * texto llega con sus fotos). Sólo el navegador escribe en este caché.
 */
const texts = shallowReactive(new Map<string, string | null>())
const inflight = new Set<string>()

const keyOf = ({ feed, id, offer }: DescriptionSource) => `${feed}|${id}|${offer ?? ''}`

function load(source: DescriptionSource) {
  const key = keyOf(source)
  if (texts.has(key) || inflight.has(key)) return
  inflight.add(key)
  $fetch<{ description: string | null }>('/api/avisos/descripcion', {
    query: { rubro: source.feed, id: source.id, aviso: source.offer || undefined },
    retry: 0,
  })
    .then(({ description }) => texts.set(key, description))
    // Sin respuesta la vista sigue con lo demás, y no queda esperando.
    .catch(() => texts.set(key, null))
    .finally(() => inflight.delete(key))
}

export function useAdvertDescription(source: () => DescriptionSource | null) {
  const wanted = computed(() => {
    const value = source()
    return value && value.id && feedHasDescriptions(value.feed) ? value : null
  })
  if (import.meta.client) {
    watch(
      () => (wanted.value ? keyOf(wanted.value) : ''),
      () => {
        if (wanted.value) load(wanted.value)
      },
      { immediate: true }
    )
  }
  return {
    description: computed(() => (wanted.value ? (texts.get(keyOf(wanted.value)) ?? null) : null)),
    pending: computed(() => !!wanted.value && !texts.has(keyOf(wanted.value))),
  }
}
