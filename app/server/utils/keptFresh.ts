/**
 * Una lectura cara, en memoria del proceso. Pasado `freshMs` se relee en segundo plano y, mientras tanto,
 * se contesta con la anterior: sólo espera quien llega con la memoria vacía. Si la base no contesta se
 * sigue mostrando la última hasta `keepMs`; después se espera, y la falla se ve.
 */
export function keptFresh<T>(
  read: () => Promise<T>,
  { freshMs, keepMs }: { freshMs: number; keepMs: number },
  now: () => number = Date.now
): () => Promise<T> {
  let last: { at: number; data: T } | null = null
  let reading: Promise<T> | null = null
  const refresh = () =>
    (reading ??= read()
      .then(data => {
        last = { at: now(), data }
        return data
      })
      .finally(() => {
        reading = null
      }))
  return () => {
    const age = last ? now() - last.at : Infinity
    if (last && age < freshMs) return Promise.resolve(last.data)
    const next = refresh()
    if (!last || age >= keepMs) return next
    next.catch((error: unknown) =>
      console.warn('[keptFresh] sin releer:', (error as Error)?.name ?? 'Error')
    )
    return Promise.resolve(last.data)
  }
}
