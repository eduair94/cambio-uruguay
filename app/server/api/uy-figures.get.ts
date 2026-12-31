// Uruguay's key national figures, proxied from the backend (pm2 `currency-figures` generates
// them daily). Sólo se guarda la lectura. La fecha de la respuesta decide qué cifras rigen.
import { defineDatedHandler } from '../utils/datedResponse'
import { uyFiguresFallback, withDatedFigures, type UyFigures } from '../utils/uyFiguresFallback'

export default defineDatedHandler(
  async (): Promise<UyFigures> => {
    const base = useRuntimeConfig().apiBaseServer
    try {
      const res = await $fetch<UyFigures>(`${base}/uy-figures`, { timeout: 8000 })
      return res?.salarioMinimo ? res : uyFiguresFallback()
    } catch {
      return uyFiguresFallback()
    }
  },
  withDatedFigures,
  {
    maxAge: 60 * 60,
    staleMaxAge: 60 * 60 * 24 * 7,
    name: 'uy-figures-v3',
  }
)
