// Programa de Soluciones Habitacionales del BPS: las fichas del programa, leídas el 2026-12-17.
// Lo compone `utils/guideViviendasJubiladosBps.ts`.

export const VIVIENDAS_JUBILADOS_VERIFIED_AT = '2026-12-17'

/** Tope de ingresos nominales para inscribirse, en Unidades Reajustables. */
export const TOPE_INGRESOS_UR = 12

/** El mismo tope en pesos, tal como lo publica la ficha del BPS (sin fecha del valor de la UR). */
export const TOPE_INGRESOS_PESOS_BPS = '$ 23.412,12'

/** Tope del alquiler que el BPS paga por una vivienda del nuevo subsidio, sin gastos comunes. */
export const TOPE_ALQUILER_UR = 18

export interface ModalidadVivienda {
  id: 'vivienda' | 'subsidio-alquiler' | 'desalojo' | 'cupo-cama'
  modalidad: string
  queEs: string
  url: string
}

export const MODALIDADES: readonly ModalidadVivienda[] = Object.freeze([
  {
    id: 'vivienda',
    modalidad: 'Vivienda en un complejo del BPS',
    queEs:
      'Te prestan una vivienda de sus complejos en comodato: es para usarla, no pasa a ser tuya',
    url: 'https://www.bps.gub.uy/3493/vivienda.html',
  },
  {
    id: 'subsidio-alquiler',
    modalidad: 'Nuevo subsidio de alquiler',
    queEs:
      'El BPS alquila una vivienda en el mercado y te la da en comodato; se elige por el orden del padrón de inscriptos',
    url: 'https://www.bps.gub.uy/21331/nuevo-subsidio-de-alquiler.html',
  },
  {
    id: 'desalojo',
    modalidad: 'Subsidio de alquiler por desalojo o lanzamiento',
    queEs: 'Lo mismo, para quien ya tiene un desalojo o lanzamiento iniciado',
    url: 'https://www.bps.gub.uy/10675/',
  },
  {
    id: 'cupo-cama',
    modalidad: 'Cupo cama',
    queEs:
      'Un subsidio para pagar un hogar o residencial, si una evaluación técnica del BPS dice que no podés valerte solo',
    url: 'https://www.bps.gub.uy/10668/cupo-cama.html',
  },
])

export const VIVIENDAS_JUBILADOS_SOURCES = Object.freeze([
  {
    label: 'Inscripción al programa de Soluciones habitacionales: requisitos y documentos',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/11425/soluciones-habitacionales.html',
  },
  {
    label: 'Vivienda en los complejos del BPS',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/3493/vivienda.html',
  },
  {
    label: 'Nuevo subsidio de alquiler',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/21331/nuevo-subsidio-de-alquiler.html',
  },
  {
    label: 'Subsidio de alquiler por desalojo o lanzamiento',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/10675/',
  },
  {
    label: 'Cupo cama',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/10668/cupo-cama.html',
  },
  {
    label: '¿Los pensionistas por vejez o invalidez pueden acceder al programa?',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20880/',
  },
  {
    label: 'Registro de propiedades para el subsidio de alquiler (tope de 18 UR)',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20882/',
  },
])
