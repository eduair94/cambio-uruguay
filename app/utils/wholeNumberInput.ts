import { parseDecimalInput } from '~/utils/decimalInput'

/**
 * «20.000» en un campo de números enteros es veinte mil, no veinte.
 *
 * Los montos del sitio (alquiler, sueldo, presupuesto, precio desde/hasta) son `type="number"`, y
 * el navegador acepta «20.000» como un número válido: el punto es su separador decimal, así que
 * el campo vale 20. En Uruguay el punto separa los miles y así lo escribe la gente. Medido el
 * 21/12/2026 en `/credito-fiscal-por-alquiler-uruguay`: un alquiler de «20.000» daba «Hasta $ 19»
 * de crédito en vez de $ 19.200. Había más de cuarenta campos así.
 *
 * La regla vale sólo donde no hay ambigüedad: un campo que no admite decimales (sin `step`, que
 * por omisión es 1, o con `step` entero). Ahí un punto seguido de tres dígitos sólo puede separar
 * miles. Un campo con `step="any"` o decimal (porcentajes, tasas, cotizaciones, montos en dólares
 * con centavos) no se toca: todo campo que admite decimales tiene que declararlo con `step`.
 *
 * Y teclear el punto no alcanza a llegar a «20.000»: con `v-model.number`, al escribir «20.0» el
 * modelo pasa a 20 y Vue vuelve a escribir «20» en el campo, así que los ceros siguientes daban
 * 2000 (medido en `/salario-vacacional-uruguay`: «45.000» quedaba en 4500). Por eso en un campo
 * de enteros el punto y la coma tecleados no entran: separan miles y el número no los necesita.
 */

/** ¿El campo sólo admite números enteros? Sin `step` el navegador usa 1. */
export function acceptsOnlyWholeNumbers(step: string | null): boolean {
  if (step === null || step.trim() === '') return true
  const n = Number(step)
  return Number.isFinite(n) && n > 0 && Number.isInteger(n)
}

/**
 * «20.000» → «20000», «1.000.000» → «1000000»; cualquier otra cosa → null (no se toca). El primer
 * grupo no empieza con cero: «0.125» no son miles.
 */
export function wholeNumberThousands(value: string): string | null {
  return /^[1-9]\d*(?:\.\d{3})+$/.test(value) ? value.replace(/\./g, '') : null
}

/** Lo que necesita la regla de un campo: es la forma de un `<input>`, sin depender del DOM. */
export interface NumberFieldLike {
  tagName: string
  type: string
  value: string
  getAttribute(name: string): string | null
}

function wholeNumberField(target: unknown): NumberFieldLike | null {
  const el = target as NumberFieldLike | null
  if (!el || el.tagName !== 'INPUT' || el.type !== 'number') return null
  return acceptsOnlyWholeNumbers(el.getAttribute('step')) ? el : null
}

/** Corrige un campo si corresponde. Devuelve true si cambió su valor. */
export function fixWholeNumberField(target: unknown): boolean {
  const el = wholeNumberField(target)
  if (!el) return false
  const fixed = wholeNumberThousands(el.value)
  if (fixed === null) return false
  el.value = fixed
  return true
}

/** Lo que necesita la regla de un `beforeinput`. */
export interface InsertLike {
  target: unknown
  inputType: string
  data: string | null
}

/**
 * ¿Hay que frenar esta tecla? Sólo el punto o la coma tecleados en un campo de enteros. Lo pegado
 * («45.000» entero, `insertFromPaste`) lo arregla `wholeAmountInserted`.
 */
export function blocksSeparatorKey(event: InsertLike): boolean {
  if (event.inputType !== 'insertText' || (event.data !== '.' && event.data !== ',')) return false
  return wholeNumberField(event.target) !== null
}

/**
 * Un monto entero que entra de una vez («10.000,50» o «US$ 1.500,50», pegado o autocompletado) →
 * lo que tiene que quedar en el campo, o null si no hay que tocarlo. El navegador borra lo que no
 * entiende y sigue: «10.000,50» quedaba en 10.0005, o sea diez pesos (medido el 22/12/2026 en la
 * calculadora de plazo fijo). Sólo con un grupo de miles a la vista, que es donde no hay duda; los
 * centavos no entran en un campo de enteros.
 */
export function wholeAmountInserted(event: InsertLike): string | null {
  if (!event.data || !/\d\.\d{3}(?!\d)/.test(event.data) || !wholeNumberField(event.target))
    return null
  const value = parseDecimalInput(event.data, true)
  return value === null ? null : String(Math.trunc(value))
}

/**
 * Escucha en fase de captura, antes que el `v-model` del campo: Vue y Vuetify leen `el.value`
 * en su propio listener, que corre después, y ya leen el número corregido.
 */
export function listenWholeNumberThousands(root: Document): () => void {
  const onInput = (event: Event) => {
    fixWholeNumberField(event.target)
  }
  const onBeforeInput = (event: Event) => {
    if (blocksSeparatorKey(event as InputEvent)) return event.preventDefault()
    const whole = wholeAmountInserted(event as InputEvent)
    if (whole === null) return
    event.preventDefault()
    // `insertText` respeta la selección y dispara el `input` que el v-model escucha; un campo
    // `number` no deja leer dónde está el cursor para hacerlo a mano.
    root.execCommand('insertText', false, whole)
  }
  root.addEventListener('beforeinput', onBeforeInput, true)
  root.addEventListener('input', onInput, true)
  root.addEventListener('change', onInput, true)
  return () => {
    root.removeEventListener('beforeinput', onBeforeInput, true)
    root.removeEventListener('input', onInput, true)
    root.removeEventListener('change', onInput, true)
  }
}
