import {
  browserStorage,
  isAutomatedClient,
  isMarkedInternal,
  MEASURE_AUTOMATION_KEY,
} from '~/utils/automatedClient'
import type { MostViewedKey } from '~/utils/mostViewed'
import { onConfirmedExit, sameDestination } from '~/utils/outboundExit'
import { adsWaitForGesture, onFirstGesture } from '~/utils/unattendedLanding'

export interface ListingVisitTarget {
  directory: MostViewedKey
  item: string
  /** Sus páginas en otros sitios: seguir a una es «fue al aviso original». */
  links?: readonly (string | null | undefined)[]
}

/** Menos que esto es pasar de largo. */
const LOOKED_MS = 3_000

/** Lo ya contado en esta visita al sitio; el servidor descarta además lo repetido en el día. */
const sent = new Set<string>()

/** Este navegador es una persona: no uno nuestro ni uno manejado por un programa. */
function isReader(): boolean {
  const storage = browserStorage()
  let optedIn = false
  try {
    optedIn = storage?.getItem(MEASURE_AUTOMATION_KEY) === '1'
  } catch {
    // Sin almacenamiento no hay permiso explícito.
  }
  return !isAutomatedClient(navigator, optedIn, isMarkedInternal(storage))
}

let attended: Promise<void> | null = null
/** Una pestaña con la firma del tráfico automatizado cuenta desde su primer gesto. */
function whenAttended(): Promise<void> {
  attended ??= new Promise(resolve => {
    const waits = adsWaitForGesture({
      referrer: document.referrer,
      host: location.host,
      language: navigator.language,
      touchPoints: navigator.maxTouchPoints,
    })
    // El toque que abrió la vista rápida ya fue un gesto, y pasó antes de que esto existiera.
    if (waits && !navigator.userActivation?.hasBeenActive) onFirstGesture(window, resolve)
    else resolve()
  })
  return attended
}

function send(target: ListingVisitTarget, kind: 'visita' | 'salida') {
  const key = [target.directory, target.item, kind].join('|')
  if (sent.has(key)) return
  sent.add(key)
  // `keepalive`: quien sigue al aviso original puede dejar esta página en el mismo toque.
  void fetch('/api/directorios/visita', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ d: target.directory, id: target.item, k: kind }),
  }).catch(() => undefined)
}

/**
 * Cuenta que una persona miró un elemento de un directorio, y si siguió a su sitio original
 * (docs/app/MAS_VISTOS.md). `target` null = no hay nada abierto, o es un aviso que ya no se ofrece.
 */
export function useListingVisit(target: () => ListingVisitTarget | null): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopExits: (() => void) | undefined
  let counting = false
  let gone = false

  function arm() {
    clearTimeout(timer)
    const current = target()
    if (!counting || !current || document.hidden) return
    timer = setTimeout(() => send(current, 'visita'), LOOKED_MS)
  }
  watch(() => [target()?.directory, target()?.item].join('|'), arm)

  onMounted(async () => {
    if (!isReader()) return
    await whenAttended()
    // Mientras se esperaba el gesto, la página pudo irse.
    if (gone) return
    counting = true
    document.addEventListener('visibilitychange', arm)
    stopExits = onConfirmedExit(href => {
      const current = target()
      if (!current?.links?.some(link => link && sameDestination(link, href))) return
      // Quien se va antes de los tres segundos también lo miró.
      send(current, 'visita')
      send(current, 'salida')
    })
    arm()
  })

  onBeforeUnmount(() => {
    gone = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', arm)
    stopExits?.()
  })
}
