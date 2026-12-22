// Dar de baja un vehículo: qué pide cada intendencia que lo publica, qué dice el SUCIVE y qué dice la
// ley del Registro de Automotores. Leído el 2026-12-22 en las fuentes de abajo.
// Lo compone `utils/guideBajaVehiculo.ts`. Lo que NO se encontró escrito se dice en la guía como tal
// (plazo del trámite, requisitos de los departamentos que no están en la tabla).

export const BAJA_VEHICULO_SLUG = 'dar-de-baja-un-vehiculo-uruguay'
export const BAJA_VEHICULO_VERIFIED_AT = '2026-12-22'

/** Días para avisar en Montevideo un vehículo destruido o hurtado (Digesto, arts. 411 y 412). */
export const DIAS_AVISO_MONTEVIDEO = 90
/** Días de la aseguradora para avisar una destrucción total al Registro (Ley 16.871, art. 24). */
export const DIAS_AVISO_ASEGURADORA = 60
/** Juego de chapas nuevo, si se quiere volver a circular (Texto Ordenado del SUCIVE). */
export const CHAPAS_2026 = 3304.83
export const CHAPAS_2027 = 3459.49

const MONEY = new Intl.NumberFormat('es-UY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export const bajaPesos = (amount: number): string => `$ ${MONEY.format(amount)}`

export interface BajaIntendencia {
  id: 'montevideo' | 'canelones' | 'maldonado' | 'lavalleja' | 'san-jose'
  departamento: string
  /** Cómo llama la intendencia a lo que publica: no todas dicen «baja». */
  tramite: string
  requisitos: string
  costo: string
  url: string
}

export const BAJA_INTENDENCIAS: readonly BajaIntendencia[] = Object.freeze([
  {
    id: 'montevideo',
    departamento: 'Montevideo',
    tramite: 'Baja total del vehículo',
    requisitos:
      'Patente, multas, peajes y convenios al día; entregar chapas y libreta, o la denuncia policial si faltan; formulario firmado por el titular',
    costo: 'Sin costo',
    url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/baja-total-del-vehiculo',
  },
  {
    id: 'canelones',
    departamento: 'Canelones',
    tramite: 'Baja total por hurto, desuso o siniestro',
    requisitos: 'En línea o presencial; el formulario aclara que la baja total es permanente',
    costo: 'Consultar',
    url: 'https://imcanelones.gub.uy/servicios/tr%C3%A1mites-y-servicios/baja-total-vehiculo-canelones-siniestro',
  },
  {
    id: 'maldonado',
    departamento: 'Maldonado',
    tramite: 'Depósito de placas y baja de vehículo',
    requisitos: 'Presencial y sin deudas',
    costo: 'Sin costo',
    url: 'https://www.gub.uy/tramites/deposito-placas-baja-vehiculo-maldonado',
  },
  {
    id: 'lavalleja',
    departamento: 'Lavalleja',
    tramite: 'Baja por restos o desuso',
    requisitos: 'Presencial y sin deudas',
    costo: '$ 145',
    url: 'https://www.gub.uy/tramites/baja-restos-desuso-lavalleja',
  },
  {
    id: 'san-jose',
    departamento: 'San José',
    tramite: 'Entrega de chapas',
    requisitos: 'Presencial; la ficha publicada es de 2023',
    costo: 'Sin costo',
    url: 'https://www.gub.uy/tramites/entrega-chapas-san-jose',
  },
])

export const BAJA_VEHICULO_SOURCES = Object.freeze([
  {
    label:
      'Baja total del vehículo: requisitos, costo, agenda, plazo por hurto o restos y baja de motor',
    publisher: 'Intendencia de Montevideo',
    url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/baja-total-del-vehiculo',
  },
  {
    label:
      'Digesto Departamental, arts. 411 y 412: el vehículo destruido deja de pagar patente desde el mes siguiente, con aviso dentro de los 90 días',
    publisher: 'Intendencia de Montevideo',
    url: 'https://normativa.montevideo.gub.uy/armado/85280',
  },
  {
    label: 'Devolución de importe de patente de rodados',
    publisher: 'Intendencia de Montevideo',
    url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/devolucion-de-importe-de-patente-de-rodados',
  },
  {
    label:
      'Texto Ordenado del SUCIVE 2027: arts. 12 (inactividad), 20 (baja definitiva), 46 (depósito de chapas) y 53 (pagos de más)',
    publisher: 'Congreso de Intendentes',
    url: 'https://www.gub.uy/congreso-intendentes/comunicacion/publicaciones/texto-ordenado-del-sucive-2027',
  },
  ...BAJA_INTENDENCIAS.filter(item => item.id !== 'montevideo').map(item => ({
    label: item.tramite,
    publisher: `Intendencia de ${item.departamento}`,
    url: item.url,
  })),
  {
    label: 'Entrega de chapas de vehículo en depósito (la baja temporal de Canelones)',
    publisher: 'Intendencia de Canelones',
    url: 'https://imcanelones.gub.uy/servicios/tr%C3%A1mites-y-servicios/entrega-chapas-vehiculo-deposito-canelones',
  },
  {
    label:
      'Ley 16.871, art. 24: quien desarma, desguaza o retira definitivamente un automotor lo comunica al Registro con el título',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/16871-1997/24',
  },
  {
    label:
      'Ley 20.353, art. 4: en una destrucción total la aseguradora retira chapa y libreta y las manda a la Intendencia antes de vender los restos',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20353-2024/4',
  },
  {
    label:
      'Ley 18.412, art. 3: el seguro obligatorio no alcanza al vehículo que no se usa para circular',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/18412-2008/3',
  },
])
