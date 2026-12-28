import { upstreamTimedOut } from './rateAnalyticsProxy'

/**
 * Una llamada al backend que sobrevive a su reload. Durante un deploy la API
 * cambia de worker y por un par de segundos contesta 502/503 o rechaza la
 * conexión; `$fetch` reintenta al instante y vuelve a caer en el mismo hueco
 * (CAMBIO-URUGUAY-BACKEND-3G/3N: /api/precios contestaba 502 en el segundo del
 * deploy). Acá se espera `pauseMs` entre intentos, y sólo ante esa clase de
 * falla: un 4xx o un 500 son respuestas, no huecos, y un tiempo agotado no se
 * repite salvo que se pida con `timeoutsMs` (ver `fetchBackend`).
 */
export async function fetchAcrossRestart<T>(
  fetcher: () => Promise<T>,
  { attempts = 3, pauseMs = 1_500 }: { attempts?: number; pauseMs?: number } = {}
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetcher()
    } catch (error) {
      if (attempt >= attempts || !isRestartGap(error)) throw error
      await new Promise(resolve => setTimeout(resolve, pauseMs))
    }
  }
}

/**
 * Un GET chico al backend con un tope por intento. Un tiempo agotado suelto es un pedido perdido y
 * no un backend colgado: CAMBIO-URUGUAY-BACKEND-3G y -Y (28/12/2026) fueron un único 502 y un único
 * 500, fuera de todo deploy, de rutas que contestan en medio segundo. Se repite UNA vez por cada
 * tope que queda en `timeoutsMs`, así la espera total está acotada por su suma. Un reload se sigue
 * esperando aparte, como en `fetchAcrossRestart`.
 */
export async function fetchBackend<T>(
  fetcher: (timeout: number) => Promise<T>,
  { timeoutsMs, pauseMs }: { timeoutsMs: readonly [number, ...number[]]; pauseMs?: number }
): Promise<T> {
  for (let i = 0; ; i++) {
    const timeout = timeoutsMs[i]!
    try {
      return await fetchAcrossRestart(() => fetcher(timeout), { pauseMs })
    } catch (error) {
      if (i + 1 >= timeoutsMs.length || !upstreamTimedOut(error)) throw error
    }
  }
}

export function isRestartGap(error: unknown): boolean {
  const e = error as any
  const status = e?.statusCode ?? e?.status ?? e?.response?.status
  if (typeof status === 'number' && status > 0) return status === 502 || status === 503
  const name = e?.cause?.name ?? e?.name
  if (name === 'TimeoutError' || name === 'AbortError') return false
  // Sin respuesta HTTP y sin tiempo agotado: conexión rechazada o cortada.
  return true
}
