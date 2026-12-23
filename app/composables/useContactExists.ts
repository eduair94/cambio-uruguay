import type { ContactExists } from '~/utils/advertContact'

/**
 * ¿Hay un número detrás de este aviso? Se pregunta una vez por aviso y por visita, sólo en el
 * navegador, a una ruta `/exists` que nunca devuelve el número. null mientras no se sabe: el botón
 * se dibuja recién con un sí. Sin respuesta no hay botón, y el aviso original sigue enlazado al lado.
 */
export function useContactExists(endpoint: () => string | null): ComputedRef<ContactExists | null> {
  const known = useState<Record<string, ContactExists>>('contact-exists', () => ({}))
  async function ask() {
    const url = endpoint()
    if (!url || url in known.value) return
    known.value[url] = await $fetch<ContactExists>(url, { retry: 0 }).catch(() => ({
      hasContact: false,
    }))
  }
  onMounted(ask)
  watch(endpoint, ask)
  // Por clave: si mientras tanto se pasó a otro aviso, esta respuesta no es la suya.
  return computed(() => known.value[endpoint() ?? ''] ?? null)
}
