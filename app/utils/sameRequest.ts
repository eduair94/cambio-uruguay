/**
 * Comparte el pedido en curso cuando se pide lo mismo otra vez antes de que conteste.
 *
 * Para los `useAsyncData` que se disparan dos veces seguidas con el mismo argumento (un
 * `refresh()` en `onMounted` y el `watch` de la misma entrada, en el mismo montaje): la segunda
 * llamada recibe la misma promesa en vez de abrir otro pedido. Un argumento distinto abre uno
 * nuevo, y lo que ya contestó no se guarda: esto no es una caché.
 */
export function sameRequest<T>(fetcher: (key: string) => Promise<T>): (key: string) => Promise<T> {
  let current: { key: string; request: Promise<T> } | null = null
  return key => {
    if (current?.key === key) return current.request
    const request = fetcher(key).finally(() => {
      if (current?.request === request) current = null
    })
    current = { key, request }
    return request
  }
}
