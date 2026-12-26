// Un enlace a otro sitio que la persona de verdad siguió: el aviso de salida lo confirmó
// (components/ExternalNavigationDialog.vue) o no hubo aviso (plugins/track-clicks.client.ts). Quien lo
// necesita (composables/useListingVisit.ts) lo escucha acá, sin poner su propio oyente de clics.
type ExitListener = (href: string) => void
const listeners = new Set<ExitListener>()

export function announceExit(href: string): void {
  for (const listener of listeners) listener(href)
}

export function onConfirmedExit(listener: ExitListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Si dos enlaces llevan a la misma página: sin mirar la consulta, el ancla ni la barra final. PURA. */
export function sameDestination(a: string, b: string): boolean {
  const place = (href: string) => {
    try {
      const { host, pathname } = new URL(href)
      return `${host.replace(/^www\./, '')}${pathname.replace(/\/+$/, '')}`
    } catch {
      return null
    }
  }
  const from = place(a)
  return from !== null && from === place(b)
}
