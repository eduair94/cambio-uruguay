// La serie del coeficiente de alquileres: el catálogo leído decreto por decreto más los meses que la
// tabla de IMPO sumó después. IMPO sale con un decreto por mes, sin fecha fija: doce horas alcanzan.
import {
  IMPO_VALUES_URL,
  RENT_ADJUSTMENT_MONTHS,
  mergeRentAdjustments,
  parseImpoValues,
  type RentAdjustmentMonth,
} from '../../utils/rentAdjustment'

export default defineCachedEventHandler(
  async (): Promise<{ months: readonly RentAdjustmentMonth[] }> => {
    try {
      const bytes = await $fetch<ArrayBuffer>(IMPO_VALUES_URL, {
        responseType: 'arrayBuffer',
        timeout: 8000,
        retry: 0,
        headers: { 'user-agent': 'CambioUruguay/1.0 (+https://cambio-uruguay.com)' },
      })
      // La tabla que se lee es ASCII; latin1 evita fallar por la codificación del resto de la página.
      return {
        months: mergeRentAdjustments(parseImpoValues(Buffer.from(bytes).toString('latin1'))),
      }
    } catch {
      return { months: RENT_ADJUSTMENT_MONTHS }
    }
  },
  {
    maxAge: 60 * 60 * 12,
    staleMaxAge: 60 * 60 * 24 * 7,
    name: 'rent-adjustment',
    getKey: () => 'rent-adjustment',
  }
)
