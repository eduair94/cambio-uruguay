import type { CarCostChoice } from '~/utils/vehicleCosts'

/**
 * Con qué seguro y kilómetros venía mirando los costos la persona, para que la ficha siga de ahí sin llevarlos
 * en la URL: cada combinación sería otra copia rastreable de cada aviso.
 *
 * Sólo se escribe en el navegador (el directorio al montarse y el desglose de una tarjeta), así que una
 * entrada directa vale null en los dos lados de la hidratación.
 */
export const useCarCostPreference = () =>
  useState<CarCostChoice | null>('car-cost-preference', () => null)
