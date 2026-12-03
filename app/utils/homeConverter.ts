// Piezas puras del conversor de la home (`pages/index.vue`), aparte para poder testearlas.

/**
 * Un solo `Intl.NumberFormat` para todo el módulo. La página lo construía en CADA llamada, unas
 * quince por render, y cada toque del conversor re-renderiza la página entera. Los argumentos son
 * fijos, así que compartir la instancia (también entre pedidos del servidor) no cambia nada de lo
 * que imprime. Se crea a la primera llamada y no al importar, para que un entorno sin la moneda
 * caiga en el respaldo de abajo en vez de romper la carga del módulo.
 */
let uyuFormatter: Intl.NumberFormat | null = null

/** `$ 1.234,50`: el símbolo siempre adelante, aunque el motor imprima "UYU". */
export function formatUyuCurrency(value: number): string {
  try {
    uyuFormatter ??= new Intl.NumberFormat('es-UY', {
      style: 'currency',
      currency: 'UYU',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    let formatted = uyuFormatter.format(value)

    // Handle different mobile formats that might show UYU instead of $
    if (formatted.includes('UYU')) {
      formatted = formatted.replace(/UYU/g, '$')
      // If $ is at the end, move it to the front
      if (formatted.endsWith('$')) {
        formatted = '$ ' + formatted.replace(/\$$/, '').trim()
      }
      // Ensure there's always a space after $
      if (formatted.startsWith('$') && !formatted.startsWith('$ ')) {
        formatted = formatted.replace(/^\$/, '$ ')
      }
      formatted = formatted.replace(/\s+/g, ' ').trim()
    }

    return formatted
  } catch {
    return `$ ${value.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
}

/**
 * La moneda que queda en un selector del conversor después de un cambio.
 *
 * Los dos selectores de moneda se pueden vaciar (la cruz de `clearable` emite `null`), y con una
 * moneda vacía el conversor quedaba en un estado que no convierte nada: "Encontrar mejor
 * cotización" copiaba el vacío y el resultado y las listas de casas desaparecían. Vaciar no es
 * elegir: vuelve la moneda anterior, y si tampoco había una, la de respaldo.
 */
export function keepCurrency(
  next: string | null | undefined,
  previous: string | null | undefined,
  fallback: string
): string {
  if (typeof next === 'string' && next.trim()) return next
  if (typeof previous === 'string' && previous.trim()) return previous
  return fallback
}

/**
 * El formulario de la portada pregunta «vendo o compro», qué moneda y cuánto. Por dentro sigue siendo
 * el par de siempre (`from`, `to` y el sentido), que es lo que guardan las URL compartidas y el
 * formulario guardado en el navegador: estas funciones traducen de uno al otro.
 *
 * `forward` es el sentido: de ida se ENTREGA `amount` de `from`; de vuelta se QUIERE `amount` de
 * `from` y la cuenta dice cuánto hay que poner de `to`.
 */
export interface ConverterPair {
  from: string
  to: string
  forward: boolean
}

const PESO = 'UYU'

/** La moneda de la que se habla: la del par que no es el peso. */
export function pairSubject({ from, to }: ConverterPair): string {
  if (from && from !== PESO) return from
  if (to && to !== PESO) return to
  return 'USD'
}

/** Contra qué se cambia: casi siempre pesos. */
export function pairCounter(pair: ConverterPair): string {
  return pair.from === pairSubject(pair) ? pair.to || PESO : PESO
}

/** Si quien lee vende la moneda (la casa paga su `buy`) o la compra. */
export function isSellingPair(pair: ConverterPair): boolean {
  const subject = pairSubject(pair)
  if (pair.from !== subject && pair.to !== subject) return false
  return pair.forward === (pair.from === subject)
}

/** «Vendo» / «Compro», sin tocar la moneda ni en qué moneda está escrito el monto. */
export function withOperation(pair: ConverterPair, selling: boolean): ConverterPair {
  const subject = pairSubject(pair)
  if (pair.from !== subject && pair.to !== subject) {
    return { from: subject, to: PESO, forward: selling }
  }
  return isSellingPair(pair) === selling ? pair : { ...pair, forward: !pair.forward }
}

/** Otra moneda, la misma operación. */
export function withSubject(pair: ConverterPair, code: string): ConverterPair {
  if (pair.to === pairSubject(pair) && pair.from !== pair.to) return { ...pair, to: code }
  const counter = pairCounter(pair)
  return { ...pair, from: code, to: counter === code ? PESO : counter }
}

/** Cambiar contra otra cosa que no sean pesos (un par cruzado, como dólares por euros). */
export function withCounter(pair: ConverterPair, code: string): ConverterPair {
  const subject = pairSubject(pair)
  if (code === subject || code === pairCounter(pair)) return pair
  return pair.from === subject
    ? { ...pair, to: code }
    : { from: subject, to: code, forward: isSellingPair(pair) }
}

/** El monto escrito en la otra moneda del par; la operación es la misma. */
export function withAmountInOtherCurrency(pair: ConverterPair): ConverterPair {
  return { from: pair.to, to: pair.from, forward: !pair.forward }
}

/** `$ 4.054,00`, o `97,80 USD` cuando no son pesos. */
export function formatConverterAmount(value: number, code: string): string {
  const pesos = formatUyuCurrency(value)
  return code === PESO ? pesos : `${pesos.replace('$', '').trim()} ${code}`
}
