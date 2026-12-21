// Lactancia en el trabajo: pausas para amamantar y salas de lactancia. Leído en IMPO, el MTSS y la ONSC el 2026-12-21.
// Lo compone `utils/guideLactanciaEnElTrabajo.ts`; el medio horario de cuidados sale de `utils/licenciaParental.ts`.

export const LACTANCIA_VERIFIED_AT = '2026-12-21'

/** Minutos de cada una de las dos pausas diarias (Decreto 234/018, art. 10). */
export const PAUSA_MINUTOS = 30

/** Cantidad de pausas por jornada; se pueden juntar en una sola hora. */
export const PAUSAS_POR_JORNADA = 2

/** Mujeres que trabajan o estudian en el local desde las que es obligatoria la sala (Ley 19.530, art. 2). */
export const SALA_DESDE_MUJERES = 20

/** Empleados en total desde los que es obligatoria la sala (Ley 19.530, art. 2). */
export const SALA_DESDE_EMPLEADOS = 50

/** Meses de reducción de la jornada a la mitad por lactancia en el sector público (Ley 19.121, art. 12). */
export const PUBLICO_REDUCCION_MESES = 9

/** Hasta qué edad del hijo, en años, el MTSS reconoce las pausas (criterio de la OMS, no lo fija la norma). */
export const PAUSAS_HASTA_ANIOS_MTSS = 2

export interface CasoLactancia {
  id: 'privado' | 'publico' | 'sala' | 'espacio'
  quien: string
  derecho: string
  norma: string
}

export const CASOS_LACTANCIA: readonly CasoLactancia[] = Object.freeze([
  {
    id: 'privado',
    quien: 'Trabajadora de la actividad privada',
    derecho: `${PAUSAS_POR_JORNADA} pausas de ${PAUSA_MINUTOS} minutos por jornada, o una de una hora, como trabajo efectivo pago`,
    norma: 'Decreto 234/018, art. 10; MTSS',
  },
  {
    id: 'publico',
    quien: 'Funcionaria pública',
    derecho: `Jornada reducida hasta la mitad por hasta ${PUBLICO_REDUCCION_MESES} meses desde el fin de la licencia maternal; después, las pausas`,
    norma: 'Ley 19.121, art. 12; ONSC',
  },
  {
    id: 'sala',
    quien: `Local con ${SALA_DESDE_MUJERES} o más mujeres o ${SALA_DESDE_EMPLEADOS} o más empleados`,
    derecho: 'Sala de lactancia exclusiva, con heladera o freezer propio y lavatorio cerca',
    norma: 'Ley 19.530, art. 2; Decreto 234/018, art. 2',
  },
  {
    id: 'espacio',
    quien: 'Local más chico con al menos una mujer en lactancia',
    derecho: 'Un espacio para amamantar, extraer y conservar la leche',
    norma: 'Ley 19.530, art. 4; Decreto 234/018, art. 3',
  },
])

export const LACTANCIA_SOURCES = Object.freeze([
  {
    label:
      'Ley 19.530 (24/08/2017): salas de lactancia desde 20 mujeres o 50 empleados, espacio si hay una mujer en lactancia, sanciones del MSP y el MTSS',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19530-2017',
  },
  {
    label:
      'Decreto 234/018 (30/07/2018): requisitos de la sala y, en el art. 10, dos pausas de media hora o una de una hora computadas como trabajo efectivo',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/234-2018',
  },
  {
    label:
      'Ley 19.121, art. 12 (redacción de la Ley 19.535): reducción de la jornada a la mitad por lactancia hasta nueve meses en el sector público',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/19121-2013/12',
  },
  {
    label:
      'Maternidad y paternidad: las pausas las paga el empleador, se piden con certificado médico y el MTSS las reconoce hasta los dos años',
    publisher: 'MTSS',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/maternidad-paternidad',
  },
  {
    label:
      'Licencia maternal, cuidados y lactancia (informe 926/2025): cómo se combinan la licencia, el medio horario y la reducción por lactancia',
    publisher: 'ONSC',
    url: 'https://www.gub.uy/oficina-nacional-servicio-civil/comunicacion/publicaciones/licencia-maternal-cuidados-lactancia',
  },
])
