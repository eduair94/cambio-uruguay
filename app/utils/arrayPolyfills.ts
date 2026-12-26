/**
 * Array methods newer than some browsers that still visit the site. Vuetify's highlight
 * (`@vuetify/v0` toHighlight, used by every VAutocomplete with a query) calls `toSorted` and
 * `at`: on Safari before 16 (Chrome before 110) the autocomplete threw "is not a function"
 * while typing (CAMBIO-URUGUAY-BACKEND-3X, Safari 15 on /calculadora-de-patente-uruguay).
 * Defined only when missing, non-enumerable like the native ones.
 */
export function installArrayPolyfills(proto: Record<string, unknown> = Array.prototype as never) {
  const define = (name: string, value: (...args: never[]) => unknown) => {
    if (typeof proto[name] === 'function') return
    Object.defineProperty(proto, name, { value, writable: true, configurable: true })
  }
  define('at', function (this: unknown[], index: number) {
    const n = Math.trunc(Number(index)) || 0
    const i = n < 0 ? this.length + n : n
    return i >= 0 && i < this.length ? this[i] : undefined
  })
  define('toSorted', function (this: unknown[], compare?: (a: unknown, b: unknown) => number) {
    return Array.prototype.slice.call(this).sort(compare)
  })
  define('toReversed', function (this: unknown[]) {
    return Array.prototype.slice.call(this).reverse()
  })
  define(
    'findLast',
    function (
      this: unknown[],
      predicate: (value: unknown, index: number, array: unknown[]) => unknown
    ) {
      for (let i = this.length - 1; i >= 0; i -= 1) if (predicate(this[i], i, this)) return this[i]
      return undefined
    }
  )
}
