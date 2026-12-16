// Trabajar estando jubilado: las fichas de compatibilidad del BPS (Ley 20.130), leídas el 2026-12-16.
// Lo compone `utils/guideTrabajarJubilado.ts`.

export const TRABAJAR_JUBILADO_VERIFIED_AT = '2026-12-16'

/** Desde cuándo rige la compatibilidad de la Ley 20.130, según el BPS. */
export const COMPATIBILIDAD_DESDE = '1 de agosto de 2023'

/** Meses desde el cese para volver a la misma empresa o a una de su grupo económico. */
export const MESES_PARA_VOLVER_A_LA_MISMA_EMPRESA = 6

/** Años de actividad nueva que hacen falta para sumarla al cálculo de la jubilación al cesar. */
export const ANOS_PARA_SUMAR_LA_ACTIVIDAD_NUEVA = 2

/** Requisitos del no dependiente que se jubila y sigue, o que sigue sin aportar. */
export const NO_DEPENDIENTE = Object.freeze({
  edadMinima: 65,
  anosComoNoDependiente: 3,
  anosReconocidosParaDejarDeAportar: 30,
})

export interface CasoJubiladoTrabaja {
  id: 'volver-a-trabajar' | 'parcial-flexible' | 'multiempleo' | 'no-dependiente' | 'sin-aportar'
  caso: string
  regla: string
  url: string
}

export const CASOS: readonly CasoJubiladoTrabaja[] = Object.freeze([
  {
    id: 'volver-a-trabajar',
    caso: 'Ya estás jubilado y querés volver a trabajar',
    regla: `Seguís cobrando la jubilación. A la misma empresa o a su grupo económico, recién ${MESES_PARA_VOLVER_A_LA_MISMA_EMPRESA} meses después del cese`,
    url: 'https://www.bps.gub.uy/20819/',
  },
  {
    id: 'parcial-flexible',
    caso: 'Sos dependiente y querés quedarte en tu trabajo con menos horas',
    regla:
      'Jubilación parcial flexible: recortás entre un tercio y la mitad del horario y del sueldo, y cobrás ese porcentaje de la jubilación',
    url: 'https://www.bps.gub.uy/9776/jubilacion-parcial-flexible.html',
  },
  {
    id: 'multiempleo',
    caso: 'Tenés varios empleos y querés jubilarte por uno',
    regla:
      'Te jubilás por algunos y seguís en otros, si llegás a la edad y los años sin contar los empleos que conservás',
    url: 'https://www.bps.gub.uy/20822/',
  },
  {
    id: 'no-dependiente',
    caso: 'Trabajás por tu cuenta y querés jubilarte sin cerrar',
    regla: `Con ${NO_DEPENDIENTE.edadMinima} años, causal, ${NO_DEPENDIENTE.anosComoNoDependiente} años como no dependiente y al menos un empleado`,
    url: 'https://www.bps.gub.uy/20820/',
  },
  {
    id: 'sin-aportar',
    caso: 'Trabajás por tu cuenta y querés seguir sin jubilarte ni aportar',
    regla: `Con ${NO_DEPENDIENTE.edadMinima} años y ${NO_DEPENDIENTE.anosReconocidosParaDejarDeAportar} de trabajo reconocidos dejás los aportes jubilatorios; ese período no se computa`,
    url: 'https://www.bps.gub.uy/20821/',
  },
])

export const TRABAJAR_JUBILADO_SOURCES = Object.freeze([
  {
    label: 'Compatibilidad trabajo, aportes y jubilación (las seis situaciones)',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20818/compatibilidad-trabajo-aportes-y-jubilacion.html',
  },
  {
    label: 'Trabajador que quiere jubilarse y continuar trabajando',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20819/',
  },
  {
    label: 'Trabajador con multiempleo que quiere jubilarse por alguno de sus trabajos',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20822/',
  },
  {
    label: 'Trabajador no dependiente que quiere jubilarse y continuar trabajando',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20820/',
  },
  {
    label: 'Compatibilidad entre actividad no dependiente y jubilación (cese de aportes)',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/20821/',
  },
  {
    label: 'Jubilación parcial flexible',
    publisher: 'BPS',
    url: 'https://www.bps.gub.uy/9776/jubilacion-parcial-flexible.html',
  },
  {
    label: 'Ley 20.130, reforma de la seguridad social',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20130-2023',
  },
])
