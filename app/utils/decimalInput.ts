/**
 * Campos que admiten decimales: lo tecleado se guarda como texto y se lee como número.
 *
 * Un `<VTextField v-model.number type="number" step="any">` perdía el punto al teclear: al llegar a
 * «12.0» el modelo pasa a 12, Vue vuelve a escribir «12» en el campo, y el «5» siguiente deja 125.
 * Medido el 21/12/2026 en producción, en la calculadora de importación: «12.05» quedaba en 125 y
 * «1.050» en 150. Y aun tecleado entero, el navegador lee «1.000» como uno (su punto es decimal),
 * cuando en Uruguay el punto separa los miles. Había unos cincuenta campos así.
 *
 * `DecimalField` guarda el texto tal como se escribe y emite el número que este archivo lee:
 *
 * - En un MONTO (`thousands`), «1.000», «15.000» y «1.000.000» son miles: un precio no lleva tres
 *   decimales. «12.05», «12,05» y «1.000,50» son lo que parecen. La regla es la de `parseAmount`
 *   del conversor (`utils/conversion.ts`), sin «0.125» como miles.
 * - En un porcentaje, una tasa o un peso, el punto y la coma son decimales: «12.125 %» es una tasa.
 */

const THOUSANDS = /^[1-9]\d{0,2}(?:\.\d{3})+$/

/**
 * Lo tecleado → número, o null si está vacío o no se lee como número. Un negativo se devuelve tal
 * cual: decide el campo (la página lo marca inválido), no este lector.
 */
export function parseDecimalInput(
  raw: string | null | undefined,
  thousands: boolean
): number | null {
  // Lo pegado con su moneda («US$ 1.500») se lee: fuera todo lo que no es dígito ni separador.
  const cleaned = String(raw ?? '')
    .replace(/[^\d.,\s-]/g, '')
    .trim()
    .replace(/(?<=\d)\s+(?=\d)/g, '')
  const negative = cleaned.startsWith('-')
  const text = negative ? cleaned.slice(1).trim() : cleaned
  if (!text) return null
  let normalized: string
  if (text.includes(',')) {
    // Coma decimal: los puntos de antes son miles en un monto; en otro campo, «1.5,2» no es nada.
    if (!thousands && text.includes('.')) return null
    normalized = text.replace(/\./g, '').replace(',', '.')
  } else if (thousands && THOUSANDS.test(text)) {
    normalized = text.replace(/\./g, '')
  } else {
    normalized = text
  }
  if (!/^\d*(?:\.\d*)?$/.test(normalized) || !/\d/.test(normalized)) return null
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return negative ? -value : value
}

/** Lo que el modelo trae (número, texto de la URL o nada) → número o null, para comparar. */
function modelNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

/** El modelo → texto del campo. En un monto los decimales van con coma, para que vuelva a leerse igual. */
export function formatDecimalInput(value: unknown, thousands: boolean): string {
  if (typeof value === 'string') return value
  const n = modelNumber(value)
  if (n === null) return ''
  return thousands ? String(n).replace('.', ',') : String(n)
}

/** ¿El modelo ya dice lo que el texto tecleado? Si sí, el campo no se reescribe. */
export function sameDecimal(model: unknown, typed: string, thousands: boolean): boolean {
  return modelNumber(model) === parseDecimalInput(typed, thousands)
}
