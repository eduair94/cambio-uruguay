/**
 * Una lectura cara, en memoria del proceso. Pasado `freshMs` se relee en segundo plano y, mientras tanto,
 * se contesta con la anterior, también si la base no contesta. Espera quien llega con la memoria vacía o
 * con una lectura de más de `keepMs` (base caída, o nadie pidió nada en ese rato): ahí la falla se ve.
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
      .catch((error: unknown) => {
        // Una línea por lectura fallida, no una por cada pedido que se contestó mientras tanto.
        console.warn('[keptFresh] sin releer:', (error as Error)?.name ?? 'Error')
        throw error
      })
      .finally(() => {
        reading = null
      }))
  return () => {
    const age = last ? now() - last.at : Infinity
    if (last && age < freshMs) return Promise.resolve(last.data)
    const next = refresh()
    if (!last || age >= keepMs) return next
    next.catch(() => undefined) // Ya quedó en el log.
    return Promise.resolve(last.data)
  }
}
