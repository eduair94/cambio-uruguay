import {
  CAR_ECONOMY_UNIT_STORAGE_KEY,
  DEFAULT_CAR_ECONOMY_UNIT,
  normalizeCarEconomyUnit,
  type CarEconomyUnit,
} from '~/utils/carEconomyUnits'

// Una sola preferencia para la vista rápida, la ficha y las tarjetas: quien pidió L/100 km en una
// los espera en las otras. Estado de módulo como `useListMode`: el servidor nunca la escribe
// (siempre pinta km/L) y en el cliente es una sola por pestaña.
const unit = ref<CarEconomyUnit>(DEFAULT_CAR_ECONOMY_UNIT)
let loaded = false

/**
 * km/L o L/100 km (km/kWh o kWh/100 km en un eléctrico), recordado en `localStorage`.
 *
 * Se lee al montar, nunca en el servidor: el HTML sale en km/L y la preferencia se aplica después
 * de hidratar, sin desajuste.
 */
export function useCarEconomyUnit() {
  onMounted(() => {
    if (loaded) return
    loaded = true
    try {
      unit.value = normalizeCarEconomyUnit(
        window.localStorage.getItem(CAR_ECONOMY_UNIT_STORAGE_KEY)
      )
    } catch {
      // Modo privado o almacenamiento bloqueado: se queda km/L.
    }
  })

  function set(next: CarEconomyUnit) {
    if (!import.meta.client || next === unit.value) return
    unit.value = next
    try {
      window.localStorage.setItem(CAR_ECONOMY_UNIT_STORAGE_KEY, next)
    } catch {
      // Se pierde al recargar; la página sigue andando.
    }
  }

  return { unit: readonly(unit), set }
}
