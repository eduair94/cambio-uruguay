import type { Ref } from 'vue'

/**
 * El conversor de dos campos de `/indicadores/<unidad>`: unidades ↔ pesos.
 *
 * El campo en el que se escribe manda y se muestra tal cual. Hasta el 27/12/2026 los pesos salían
 * siempre de las unidades redondeadas a cuatro decimales, así que el campo se reescribía con cada
 * tecla: escribir 20000 en la página de la UR terminaba en 1.950.030.010.019,97.
 */
export function useUnitConverter(unitValue: Ref<number>) {
  const units = ref<number | null>(1)
  /** Lo escrito en pesos; `undefined` mientras lo último escrito sean unidades. */
  const typedPesos = ref<number | null | undefined>(undefined)

  const unitsInput = computed<number | null>({
    get: () => units.value,
    set: value => {
      typedPesos.value = undefined
      units.value = value
    },
  })
  const pesosInput = computed<number | null>({
    get: () => {
      if (typedPesos.value !== undefined) return typedPesos.value
      return units.value === null ? null : Math.round(units.value * unitValue.value * 100) / 100
    },
    set: value => {
      typedPesos.value = value
      units.value =
        value === null || unitValue.value <= 0
          ? null
          : Math.round((value / unitValue.value) * 10000) / 10000
    },
  })
  return { unitsInput, pesosInput }
}
