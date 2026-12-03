// Passthrough cacheado de GET /salario-real del API público, con la foto horneada si no responde o
// si todavía no hay foto guardada: la página se renderiza en SSR con números siempre.
//
// Seis horas de caché: el INE publica una vez por mes, y el `staleMaxAge` de un día cubre un
// reinicio del backend sin que la página caiga a la foto horneada.
import type { SalarioRealSnapshot } from '../../utils/salarioReal'
import { SALARIO_REAL_FALLBACK } from '../utils/salarioRealFallback'

export default defineCachedEventHandler(
  async (): Promise<SalarioRealSnapshot> => {
    const base = useRuntimeConfig().apiBaseServer
    try {
      const res = await $fetch<SalarioRealSnapshot | null>(`${base}/salario-real`, {
        timeout: 12000,
      })
      // Un 200 flaco (null o sin serie) se quedaría seis horas en caché con la página en guiones:
      // la forma se valida antes de aceptarlo.
      return res &&
        /^\d{4}-\d{2}$/.test(res.latest) &&
        Array.isArray(res.months) &&
        res.months.length > 100
        ? res
        : SALARIO_REAL_FALLBACK
    } catch {
      return SALARIO_REAL_FALLBACK
    }
  },
  {
    maxAge: 60 * 60 * 6,
    staleMaxAge: 60 * 60 * 24,
    name: 'salario-real',
    getKey: () => 'salario-real',
  }
)
