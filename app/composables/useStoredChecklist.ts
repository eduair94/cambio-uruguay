// Casillas que se guardan en ESTE navegador (localStorage). Nada llega a un servidor.
//
// El SSR dibuja la lista vacía y `ready` se prende recién después de leer lo guardado: así no hay
// diferencia de hidratación. Y nunca se escribe antes de leer: los controles de Vuetify emiten al
// montar, y un guardado temprano pisaba la lista real con la vacía (pasó con la watchlist y con
// los favoritos de Bankos). Todo acceso va en try/catch: el modo privado o la cuota llena
// degradan a "la lista se olvida", nunca a una página rota.
//
// `sanitize` recibe lo que había guardado, venga como venga, y devuelve sólo ids que existen hoy.

export function useStoredChecklist(storageKey: string, sanitize: (raw: unknown) => string[]) {
  const checked = useState<string[]>(storageKey, () => [])
  const ready = useState(`${storageKey}-ready`, () => false)
  const storageFailed = ref(false)

  onMounted(() => {
    if (ready.value) return
    try {
      checked.value = sanitize(JSON.parse(localStorage.getItem(storageKey) || '[]'))
    } catch {
      /* modo privado o dato corrupto: la lista arranca vacía */
    }
    ready.value = true
  })

  function save(next: string[]) {
    checked.value = next
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      storageFailed.value = false
    } catch {
      storageFailed.value = true
    }
  }

  function toggle(id: string) {
    if (!ready.value) return
    save(
      checked.value.includes(id)
        ? checked.value.filter(item => item !== id)
        : sanitize([...checked.value, id])
    )
  }

  /** Unticks those ids, or everything without a list. */
  function clear(ids?: readonly string[]) {
    if (ready.value) save(ids ? checked.value.filter(id => !ids.includes(id)) : [])
  }

  return { checked, ready, storageFailed, toggle, clear }
}
