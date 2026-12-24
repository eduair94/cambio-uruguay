/**
 * Una llamada al backend que sobrevive a su reload. Durante un deploy la API
 * cambia de worker y por un par de segundos contesta 502/503 o rechaza la
 * conexión; `$fetch` reintenta al instante y vuelve a caer en el mismo hueco
 * (CAMBIO-URUGUAY-BACKEND-3G/3N: /api/precios contestaba 502 en el segundo del
 * deploy). Acá se espera `pauseMs` entre intentos, y sólo ante esa clase de
 * falla: un tiempo agotado no se repite (el backend está colgado, no
 * reiniciándose, y repetir triplicaría la espera del visitante) y un 4xx o un
 * 500 son respuestas, no huecos.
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

export function isRestartGap(error: unknown): boolean {
  const e = error as any
  const status = e?.statusCode ?? e?.status ?? e?.response?.status
  if (typeof status === 'number' && status > 0) return status === 502 || status === 503
  const name = e?.cause?.name ?? e?.name
  if (name === 'TimeoutError' || name === 'AbortError') return false
  // Sin respuesta HTTP y sin tiempo agotado: conexión rechazada o cortada.
  return true
}
