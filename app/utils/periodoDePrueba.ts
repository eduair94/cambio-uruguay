// Período de prueba: qué plazos fija la ley y cuáles no. Leído en IMPO y en el MTSS el 2026-12-20.
// Lo compone `utils/guidePeriodoDePrueba.ts`; las cifras del despido común salen de `utils/despido.ts`.
import { JORNALES_MINIMOS_EN_EL_ANIO, TOPE_SIN_DERECHO_A_JUBILACION } from './despido'

export const PERIODO_DE_PRUEBA_VERIFIED_AT = '2026-12-20'

/** Días corridos desde los que el servicio doméstico cobra despido (Ley 18.065, art. 7). */
export const DIAS_DOMESTICO = 90

/** Prueba de los contratos de promoción de hasta 9 meses (Ley 20.506, art. 10). */
export const PRUEBA_PROMOCION_HASTA_9_MESES = 45

/** Prueba de los contratos de promoción de 12 meses (Ley 20.506, art. 10). */
export const PRUEBA_PROMOCION_12_MESES = 60

/** El tope que tenía la Ley 19.973 (art. 12) para contratos de 12 meses o más, derogado en 2026. */
export const PRUEBA_PROMOCION_DEROGADA = 90

export interface CasoPrueba {
  id: 'mensual' | 'jornalero' | 'domestico' | 'promocion' | 'zafral'
  quien: string
  regla: string
  norma: string
}

export const CASOS_PRUEBA: readonly CasoPrueba[] = Object.freeze([
  {
    id: 'mensual',
    quien: 'Mensual de la industria, el comercio o los servicios privados',
    regla: `La ley no pide antigüedad: un mes de sueldo por año o fracción, tope ${TOPE_SIN_DERECHO_A_JUBILACION}`,
    norma: 'Leyes 10.489 y 10.542; MTSS',
  },
  {
    id: 'jornalero',
    quien: 'Jornalero o destajista',
    regla: `Sin indemnización si no llegó a ${JORNALES_MINIMOS_EN_EL_ANIO} jornales trabajados`,
    norma: 'Ley 12.597; MTSS',
  },
  {
    id: 'domestico',
    quien: 'Trabajo doméstico, mensual o jornalero',
    regla: `Indemnización desde los ${DIAS_DOMESTICO} días corridos de empezar`,
    norma: 'Ley 18.065, art. 7',
  },
  {
    id: 'promocion',
    quien: 'Contrato de promoción de empleo (jóvenes, mayores de 45 y otros grupos)',
    regla: `Prueba de ${PRUEBA_PROMOCION_HASTA_9_MESES} días corridos en contratos de hasta 9 meses y ${PRUEBA_PROMOCION_12_MESES} en los de 12`,
    norma: 'Ley 20.506, art. 10',
  },
  {
    id: 'zafral',
    quien: 'Zafral, tarea transitoria o contrato a término',
    regla: 'No tiene indemnización por despido',
    norma: 'MTSS',
  },
])

export const PERIODO_DE_PRUEBA_SOURCES = Object.freeze([
  {
    label:
      'Ley 20.506 (26/06/2026), art. 10: plazos de 6 a 12 meses y prueba de 45 o 60 días corridos en los contratos de promoción',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20506-2026/10',
  },
  {
    label: 'Ley 20.506, art. 34: deroga los artículos 1 a 28 de la Ley 19.973',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20506-2026/34',
  },
  {
    label: 'Ley 19.973 (2021), art. 12 original: la escala de 45, 60 y 90 días que ya no rige',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes-originales/19973-2021/12',
  },
  {
    label:
      'Ley 18.065, art. 7: el servicio doméstico cobra despido desde los noventa días corridos',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18065-2006/7',
  },
  {
    label:
      'Despido (régimen común): no se exige antigüedad al mensual, cien jornales al jornalero y quiénes no tienen indemnización',
    publisher: 'MTSS',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/derecho-reglamentacion-laboral/derecho-laboral-uruguayo/despido-regimen-comun',
  },
  {
    label: 'Ley 18.091: la acción laboral prescribe al año y la audiencia en el MTSS la interrumpe',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18091-2007',
  },
])
