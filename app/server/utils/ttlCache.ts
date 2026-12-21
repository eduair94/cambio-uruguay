// Un valor leído de la base y guardado por proceso con TTL, para lo que un job escribe una vez por
// día y muchas rutas leen (resúmenes y logos de las marcas de /descuentos-con-tarjeta-uruguay).
// Nunca tira: si la lectura falla devuelve lo último que tenía (o `empty()`) y vuelve a probar
// en `failureTtlMs`. Dos pedidos simultáneos comparten la misma lectura.

export interface TtlCacheOptions {
  ttlMs?: number
  failureTtlMs?: number
}

export function ttlCached<T>(
  label: string,
  load: () => Promise<T>,
  empty: () => T,
  { ttlMs = 30 * 60 * 1000, failureTtlMs = 60 * 1000 }: TtlCacheOptions = {}
): () => Promise<T> {
  let cache: { value: T; ts: number; ttl: number } | null = null
  let inflight: Promise<T> | null = null
  return () => {
    if (cache && Date.now() - cache.ts < cache.ttl) return Promise.resolve(cache.value)
    if (!inflight) {
      inflight = load()
        .then(value => {
          cache = { value, ts: Date.now(), ttl: ttlMs }
          return value
        })
        .catch(err => {
          console.warn(`[${label}] read failed:`, (err as Error)?.message || err)
          const value = cache?.value ?? empty()
          cache = { value, ts: Date.now(), ttl: failureTtlMs }
          return value
        })
        .finally(() => {
          inflight = null
        })
    }
    return inflight
  }
}
