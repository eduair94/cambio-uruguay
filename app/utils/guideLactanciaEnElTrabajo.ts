// 2026-12-21: lactancia-en-el-trabajo-uruguay. Datos fechados en `utils/lactanciaEnElTrabajo.ts`.
import type { Guide } from './guides'
import {
  MEDIO_HORARIO_HASTA_MESES,
  MEDIO_HORARIO_HORAS_MAX,
  MEDIO_HORARIO_PORCENTAJE,
} from './licenciaParental'
import {
  CASOS_LACTANCIA,
  LACTANCIA_SOURCES,
  LACTANCIA_VERIFIED_AT,
  PAUSA_MINUTOS,
  PAUSAS_HASTA_ANIOS_MTSS,
  PAUSAS_POR_JORNADA,
  PUBLICO_REDUCCION_MESES,
  SALA_DESDE_EMPLEADOS,
  SALA_DESDE_MUJERES,
} from './lactanciaEnElTrabajo'

const pausas = `${PAUSAS_POR_JORNADA === 2 ? 'dos' : PAUSAS_POR_JORNADA} pausas de ${PAUSA_MINUTOS} minutos`

export const lactanciaEnElTrabajoGuide: Guide = {
  slug: 'lactancia-en-el-trabajo-uruguay',
  title: 'Lactancia en el trabajo: pausas y sala',
  description: `Al volver al trabajo tenés ${pausas} por día, o una hora junta, pagas por la empresa. Sala de lactancia desde ${SALA_DESDE_MUJERES} mujeres o ${SALA_DESDE_EMPLEADOS} empleados.`,
  tag: 'TRABAJO',
  updatedAt: LACTANCIA_VERIFIED_AT,
  sections: [
    {
      heading: `La respuesta corta: ${pausas} por jornada, pagas`,
      body: `Si volvés a trabajar y seguís amamantando, podés interrumpir la jornada ${PAUSAS_POR_JORNADA === 2 ? 'dos' : PAUSAS_POR_JORNADA} veces, media hora cada vez, o una sola vez durante una hora. Elegís vos, y es tiempo pago.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**La norma:** artículo 10 del Decreto 234/018, que modificó el decreto de 1954 que ya daba ese derecho.',
            '**Trabajo efectivo:** así lo cuenta el decreto. El Ministerio de Trabajo (MTSS) escribe que «este tiempo deberá ser pago por el empleador».',
            '**Descanso intermedio:** las pausas van aparte, no lo reemplazan.',
            '**Sala de lactancia:** si el local es grande, la empresa tiene que tener una.',
          ],
        },
        { type: 'text', text: 'La tabla junta lo que rige hoy.' },
      ],
      table: {
        headers: ['Quién', 'Qué le corresponde', 'Norma'],
        rows: CASOS_LACTANCIA.map(c => [c.quien, c.derecho, c.norma]),
      },
    },
    {
      heading: 'Cuándo empiezan y hasta cuándo duran',
      body: `Las pausas corren cuando terminás la licencia maternal, o el medio horario de cuidados si lo usaste. Ninguna norma fija una edad límite para las pausas: el decreto dice que la duración la fija tu médico, y el MTSS las reconoce hasta los ${PAUSAS_HASTA_ANIOS_MTSS} años del niño.`,
      blocks: [
        {
          type: 'text',
          text: 'Con esa edad, el MTSS sigue el criterio de la Organización Mundial de la Salud.',
        },
        {
          type: 'table',
          caption: 'Medio horario y pausas: son alternativas, no se suman',
          headers: [{ title: 'Caso' }, { title: 'Medio horario' }, { title: 'Pausas' }],
          rows: [
            [
              'Quién paga',
              `El BPS: ${MEDIO_HORARIO_PORCENTAJE} % del jornal de tu subsidio, con un tope de ${MEDIO_HORARIO_HORAS_MAX} horas de trabajo por día`,
              'La empresa',
            ],
            [
              'Hasta cuándo',
              `${MEDIO_HORARIO_HASTA_MESES} meses del bebé`,
              `Lo que fije tu médico; el MTSS las reconoce hasta los ${PAUSAS_HASTA_ANIOS_MTSS} años`,
            ],
          ],
        },
      ],
      links: [
        {
          label: 'Licencia por maternidad y medio horario',
          to: '/licencia-por-maternidad-y-paternidad-uruguay',
        },
      ],
    },
    {
      heading: 'Cómo se piden',
      body: 'Presentale a la empresa un certificado de tu médico tratante (pediatra, ginecólogo o médico de familia) que diga que estás amamantando. Si vas a juntar las dos medias horas en una, acordá por escrito si la tomás al empezar o al terminar la jornada: entrar una hora después o salir una hora antes te deja más tiempo con el bebé. Guardá una copia del certificado y del acuerdo.',
    },
    {
      heading: `La sala de lactancia: desde ${SALA_DESDE_MUJERES} mujeres o ${SALA_DESDE_EMPLEADOS} empleados`,
      body: `Es obligatoria en todo edificio o local, público o privado, donde trabajen o estudien ${SALA_DESDE_MUJERES} mujeres o más, o trabajen ${SALA_DESDE_EMPLEADOS} empleados o más. Con menos, si hay al menos una mujer en lactancia, la empresa igual tiene que darle un espacio.`,
      blocks: [
        {
          type: 'text',
          text: 'La obligación es de la Ley 19.530 de 2017. El Decreto 234/018 dice cómo tiene que ser la sala:',
        },
        {
          type: 'list',
          items: [
            '**Ubicación:** separada de los baños y con privacidad.',
            '**Horario:** abierta en todo el horario de trabajo.',
            '**Asiento:** un sillón o silla con respaldo lavable.',
            '**Agua:** un lavatorio con agua corriente a no más de 10 metros.',
            '**Frío:** una heladera o freezer de uso exclusivo para guardar la leche.',
          ],
        },
        { type: 'text', text: 'Si el local es chico o compartido:' },
        {
          type: 'list',
          items: [
            '**Edificio compartido:** si hay varias empresas y ninguna llega sola al número, tienen que tener una sala común.',
            '**Local que no llega al número:** el espacio tiene que ser para amamantar, extraerse y conservar la leche.',
          ],
        },
      ],
    },
    {
      heading: 'En el sector público es distinto',
      body: `Las funcionarias públicas pueden reducir la jornada hasta la mitad por lactancia, con certificado, durante un máximo de ${PUBLICO_REDUCCION_MESES} meses desde que termina la licencia maternal.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**La norma:** es un régimen propio, el del artículo 12 de la Ley 19.121.',
            '**Terminado ese plazo:** vuelven a la jornada habitual y pueden usar las mismas dos pausas de media hora o una de una hora.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'El plazo no se corre',
          text: 'La Oficina Nacional del Servicio Civil aclaró en 2025 que los meses se cuentan desde el fin de la licencia maternal aunque en el medio se use la licencia de cuidados del recién nacido.',
        },
      ],
    },
    {
      heading: 'Si no te dejan tomarlas',
      body: 'El empleador está obligado a autorizar las pausas y a garantizar el tiempo, y quien controla es la Inspección General del Trabajo del MTSS, que recibe denuncias, también anónimas. Una sala que falta o que es un depósito se denuncia ahí o en el Ministerio de Salud Pública: los dos pueden multar. Y si te despiden al volver de la licencia, la ley manda pagar seis meses de sueldo además de la indemnización común.',
      links: [
        { label: 'Despido por embarazo', to: '/guias/despido-por-embarazo-uruguay' },
        { label: 'Cómo denunciar en el MTSS', to: '/denunciar-trabajo-en-negro-uruguay' },
      ],
    },
  ],
  steps: [
    {
      name: 'Pedí el certificado de lactancia',
      text: 'A tu pediatra, ginecólogo o médico de familia, y entregalo en la empresa antes de volver.',
    },
    {
      name: 'Elegí cómo usar el tiempo',
      text: 'Dos medias horas o una hora junta; si es una hora, acordá por escrito si va al principio o al final.',
    },
    {
      name: 'Preguntá dónde está la sala',
      text: `Es obligatoria desde ${SALA_DESDE_MUJERES} mujeres o ${SALA_DESDE_EMPLEADOS} empleados; en un local más chico, un espacio con lugar para guardar la leche.`,
    },
  ],
  faqs: [
    {
      q: '¿Cuánto tiempo de lactancia me corresponde en el trabajo?',
      a: `En la actividad privada, ${pausas} por jornada o una hora seguida, a tu elección (Decreto 234/018, art. 10).`,
    },
    {
      q: '¿Me las tienen que pagar?',
      a: 'Sí. El decreto las computa como trabajo efectivo y el MTSS dice que el tiempo lo paga el empleador.',
    },
    {
      q: '¿Hasta qué edad del bebé?',
      a: `La norma no fija una edad: la duración la indica tu médico. El MTSS las reconoce hasta los ${PAUSAS_HASTA_ANIOS_MTSS} años del niño.`,
    },
    {
      q: '¿Puedo usar las pausas y el medio horario a la vez?',
      a: `No. El medio horario de cuidados, pago por el BPS hasta los ${MEDIO_HORARIO_HASTA_MESES} meses, y las pausas son alternativas: las pausas empiezan cuando termina la licencia o el medio horario.`,
    },
    {
      q: '¿Qué empresas tienen que tener sala de lactancia?',
      a: `Las que tienen en el local ${SALA_DESDE_MUJERES} mujeres o más trabajando o estudiando, o ${SALA_DESDE_EMPLEADOS} empleados o más (Ley 19.530).`,
    },
  ],
  related: [
    {
      label: 'Licencia por maternidad y paternidad',
      to: '/licencia-por-maternidad-y-paternidad-uruguay',
    },
    { label: 'Licencias especiales', to: '/licencias-especiales-uruguay' },
    { label: 'Despido por embarazo', to: '/guias/despido-por-embarazo-uruguay' },
  ],
  sources: LACTANCIA_SOURCES.map(s => ({ ...s })),
}
