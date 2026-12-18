// Despido durante el embarazo, la licencia o el reintegro: las normas en IMPO y la ficha del MTSS,
// leídas el 2026-12-18. Lo compone `utils/guideDespidoEmbarazo.ts`.

export const DESPIDO_EMBARAZO_VERIFIED_AT = '2026-12-18'

/** Indemnización especial de la trabajadora despedida embarazada o al volver (Ley 11.577, art. 17). */
export const MESES_ESPECIAL_MADRE = 6

/** Indemnización especial del padre despedido al volver de la licencia (Ley 19.161, art. 8 bis). */
export const MESES_ESPECIAL_PADRE = 3

/** Días desde el reintegro en que el padre no puede ser despedido (Ley 19.161, art. 8 bis). */
export const DIAS_PROTECCION_PADRE = 30

/** Días desde el reintegro que la ley fija para la trabajadora doméstica (Ley 18.065, art. 8). */
export const DIAS_PROTECCION_DOMESTICA = 180

export interface CasoDespidoEmbarazo {
  id: 'trabajadora' | 'domestica' | 'padre' | 'cambio-de-tareas'
  quien: string
  extra: string
  norma: string
}

export const CASOS: readonly CasoDespidoEmbarazo[] = Object.freeze([
  {
    id: 'trabajadora',
    quien: 'Trabajadora despedida embarazada o después de volver de la licencia',
    extra: `${MESES_ESPECIAL_MADRE} meses de sueldo, más la indemnización común`,
    norma: 'Ley 11.577, arts. 16 y 17',
  },
  {
    id: 'domestica',
    quien: 'Trabajadora doméstica, embarazada y hasta 180 días después de reintegrarse',
    extra: `${MESES_ESPECIAL_MADRE} meses de sueldo, más la indemnización común`,
    norma: 'Ley 18.065, art. 8',
  },
  {
    id: 'padre',
    quien: `Padre despedido antes de los ${DIAS_PROTECCION_PADRE} días de volver de la licencia por paternidad o adopción`,
    extra: `${MESES_ESPECIAL_PADRE} meses de salario, más la indemnización común`,
    norma: 'Ley 19.161, art. 8 bis (redacción de la Ley 20.364)',
  },
  {
    id: 'cambio-de-tareas',
    quien: 'Embarazada o en lactancia que pidió un cambio temporario de tareas',
    extra: 'No puede ser suspendida ni despedida por esa sola causa',
    norma: 'Ley 17.215, art. 2',
  },
])

export const DESPIDO_EMBARAZO_SOURCES = Object.freeze([
  {
    label:
      'Ley 11.577, arts. 16 y 17: el empleo se conserva y el despido cuesta seis meses de sueldo más la indemnización legal',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/11577-1950',
  },
  {
    label:
      'Ley 18.065, art. 8: la trabajadora doméstica despedida embarazada y hasta 180 días desde su reintegro',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18065-2006',
  },
  {
    label:
      'Ley 19.161, art. 8 bis (redacción de la Ley 20.364): 30 días de protección y tres meses de salario para el padre',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19161-2013',
  },
  {
    label: 'Ley 17.215: cambio temporario de tareas durante el embarazo o la lactancia',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/17215-1999',
  },
  {
    label:
      'Maternidad y paternidad: el despido de la trabajadora embarazada (Derecho Laboral Uruguayo)',
    publisher: 'MTSS',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/maternidad-paternidad',
  },
])
