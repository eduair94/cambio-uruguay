import { computed, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { useUnitConverter } from '~/composables/useUnitConverter'
import { parseDecimalInput, sameDecimal } from '~/utils/decimalInput'

Object.assign(globalThis, { computed, ref })

describe('conversor de dos campos de /indicadores', () => {
  it('escribir pesos no reescribe lo que se está escribiendo', () => {
    const { unitsInput, pesosInput } = useUnitConverter(ref(1951.01))
    for (const typed of ['2', '20', '200', '2000', '20000', '20000,', '20000,5', '20000,50']) {
      pesosInput.value = parseDecimalInput(typed, true)
      // Lo que mira DecimalField para decidir si pisa el texto del campo.
      expect(sameDecimal(pesosInput.value, typed, true), typed).toBe(true)
    }
    expect(unitsInput.value).toBe(10.2514)
  })
  it('las unidades vuelven a mandar cuando se escriben', () => {
    const { unitsInput, pesosInput } = useUnitConverter(ref(1951.01))
    expect(pesosInput.value).toBe(1951.01)
    pesosInput.value = 1000
    unitsInput.value = 2
    expect(pesosInput.value).toBe(3902.02)
  })
  it('un campo vacío vacía el otro, y sin valor de la unidad no inventa', () => {
    const { unitsInput, pesosInput } = useUnitConverter(ref(1951.01))
    pesosInput.value = null
    expect(unitsInput.value).toBeNull()
    unitsInput.value = null
    expect(pesosInput.value).toBeNull()
    const none = useUnitConverter(ref(0))
    none.pesosInput.value = 100
    expect(none.unitsInput.value).toBeNull()
  })
})
