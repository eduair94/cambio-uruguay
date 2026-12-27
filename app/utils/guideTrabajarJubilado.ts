// 2026-12-16: trabajar-estando-jubilado-uruguay. Datos fechados en `utils/trabajarJubilado.ts`.
import type { Guide } from './guides'
import {
  ANOS_PARA_SUMAR_LA_ACTIVIDAD_NUEVA,
  CASOS,
  COMPATIBILIDAD_DESDE,
  MESES_PARA_VOLVER_A_LA_MISMA_EMPRESA,
  NO_DEPENDIENTE,
  TRABAJAR_JUBILADO_SOURCES,
  TRABAJAR_JUBILADO_VERIFIED_AT,
} from './trabajarJubilado'

const meses = MESES_PARA_VOLVER_A_LA_MISMA_EMPRESA
const anos = ANOS_PARA_SUMAR_LA_ACTIVIDAD_NUEVA

export const trabajarJubiladoGuide: Guide = {
  slug: 'trabajar-estando-jubilado-uruguay',
  title: 'Trabajar jubilado: sí, y seguís cobrando',
  description: `Desde la Ley 20.130 volvés a trabajar sin perder la jubilación: a la misma empresa, a los ${meses} meses. Qué perdés, qué sumás y los casos del BPS.`,
  tag: 'JUBILACIÓN',
  updatedAt: TRABAJAR_JUBILADO_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: sí, y la jubilación se sigue cobrando',
      body: `Sí. Desde el ${COMPATIBILIDAD_DESDE}, el BPS deja jubilarse y seguir trabajando, o volver a trabajar ya jubilado, sin dejar de cobrar la jubilación.`,
      blocks: [
        {
          type: 'text',
          text: 'El cambio viene de la reforma de la Ley 20.130. El BPS tiene una ficha por caso; la tabla las junta. El camino depende de:',
        },
        {
          type: 'list',
          items: [
            '**Tipo de trabajo:** en relación de dependencia o por tu cuenta.',
            '**Mismo trabajo u otro:** si te quedás en el que tenés o empezás uno nuevo.',
            '**Cantidad de empleos:** si tenés uno o varios.',
          ],
        },
      ],
      table: {
        headers: ['Tu caso', 'Qué dice el BPS'],
        rows: CASOS.map(c => [c.caso, c.regla]),
      },
    },
    {
      heading: 'Ya jubilado, volver a trabajar: quién puede',
      body: `La ficha del BPS para jubilados de Industria y Comercio, Construcción, Rural o Servicio Doméstico lo permite, salvo regímenes incompatibles. Para volver a la misma empresa, o a una de su grupo económico, tienen que haber pasado al menos ${meses} meses desde el cese.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**Qué jubilación vale:** según esa ficha, una jubilación o retiro de cualquier régimen salvo los incompatibles.',
            '**Cómo podés trabajar:** como dependiente o por tu cuenta, incluso en la misma afiliación de la que cesaste.',
            '**Si no querés irte nunca:** el camino es otro, la jubilación parcial flexible. Se acuerda con el empleador antes de jubilarte.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Volver a la misma empresa',
          text: 'El plazo mínimo desde el cese es la condición que más gente no conoce.',
        },
      ],
      links: [{ label: 'Jubilación parcial flexible', to: '/guias/jubilacion-parcial-uruguay' }],
    },
    {
      heading: 'Lo que perdés mientras trabajás',
      body: 'Perdés el ajuste a la jubilación mínima, si lo tenías, y no tenés derecho a dos prestaciones de actividad. Miralo antes de aceptar el trabajo.',
      blocks: [
        {
          type: 'text',
          text: 'Si tu jubilación estaba ajustada a los montos mínimos por decreto del Poder Ejecutivo, el BPS dice que ese ajuste no se mantiene mientras dure la actividad. Cobrás tu jubilación sin el ajuste, más el sueldo.',
        },
        {
          type: 'text',
          text: 'El nuevo empleo te da derecho a las prestaciones de actividad, salvo estas dos:',
        },
        {
          type: 'list',
          items: [
            '**Subsidio por desempleo** (el seguro de paro).',
            '**Subsidio transitorio** por incapacidad parcial.',
          ],
        },
      ],
      links: [
        { label: 'Seguro de paro', to: '/seguro-de-paro-uruguay' },
        { label: 'Suplemento solidario', to: '/suplemento-solidario-bps' },
      ],
    },
    {
      heading: `Lo que sumás: los aportes nuevos, después de ${anos} años`,
      body: `Los aportes del trabajo nuevo no se pierden, pero tampoco se suman solos. Si seguís en actividad al menos ${anos} años, cuando cesás podés pedir que ese período se incluya en el cálculo de tu jubilación. Es un pedido tuyo al BPS, no un recálculo automático, y con menos de ${anos} años de actividad nueva la ficha no prevé esa inclusión.`,
      links: [
        { label: 'Tu historia laboral en el BPS', to: '/guias/historia-laboral-bps-uruguay' },
      ],
    },
    {
      heading: 'Quiénes no pueden',
      body: 'El BPS excluye a quien cobra una de tres prestaciones por incapacidad o inactividad compensada. Salvo docentes, tampoco admite trabajos de la misma naturaleza que las actividades bonificadas contadas para tu jubilación, ni civiles si esta incluye años de aportación civil.',
      blocks: [
        {
          type: 'text',
          text: 'Las tres prestaciones que te dejan afuera existen justamente porque no podés trabajar:',
        },
        {
          type: 'list',
          items: [
            'Jubilación por **incapacidad total**.',
            'Subsidio transitorio por **incapacidad parcial**.',
            'Subsidio especial de **inactividad compensada**.',
          ],
        },
        {
          type: 'text',
          text: 'La excepción de los docentes vale sólo para los dos límites al trabajo nuevo, no para estas prestaciones.',
        },
      ],
      links: [{ label: 'Jubilación por incapacidad', to: '/jubilacion-por-incapacidad-uruguay' }],
    },
    {
      heading: 'Con varios empleos: jubilarte por uno y seguir en otro',
      body: 'Si tenés más de una actividad de la misma aportación (Industria y Comercio, Construcción, Rural o Servicio Doméstico), podés jubilarte por alguna y seguir en otras. La condición es llegar a la edad y a los años de trabajo que pide la jubilación SIN contar los empleos que conservás, porque esos no entran en el cálculo. Cuando dejás el que te quedó, podés pedir que se incluya.',
      links: [{ label: '¿Cuándo me puedo jubilar?', to: '/cuando-me-puedo-jubilar-uruguay' }],
    },
    {
      heading: 'Si trabajás por tu cuenta: dos opciones desde los 65',
      body: `Si sos no dependiente de Industria y Comercio o Rural, desde los ${NO_DEPENDIENTE.edadMinima} años podés jubilarte y seguir en la misma actividad, o no jubilarte y dejar de aportar a la jubilación. Cada opción tiene más requisitos.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Requisitos de las dos**: ser de Industria y Comercio o Rural y haber sido no dependiente al menos los últimos ${NO_DEPENDIENTE.anosComoNoDependiente} años.`,
            '**Fichas**: hay una por opción.',
            '**Qué seguís pagando en las dos**: Fondo de Reconversión Laboral, Fonasa y los aportes de tus empleados.',
          ],
        },
        {
          type: 'table',
          caption: 'Requisitos y aportes jubilatorios de cada opción',
          headers: [
            { title: 'Qué mirar' },
            { title: 'Jubilarte y seguir' },
            { title: 'No jubilarte y dejar de aportar' },
          ],
          rows: [
            [
              'Qué más te piden',
              'Tener causal, tener al menos un trabajador dependiente y mantener la cantidad de trabajadores y de horas declaradas del año anterior',
              `${NO_DEPENDIENTE.anosReconocidosParaDejarDeAportar} años de trabajo reconocidos`,
            ],
            [
              'Aportes personales jubilatorios',
              'Los seguís pagando. Van sólo a la AFAP y no cuentan para causal en el BPS',
              'No los pagás. El período sin aportes no se computa para la jubilación',
            ],
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si te jubilás y seguís',
          text: 'Si dejás de tener ese trabajador dependiente, el BPS puede suspender la jubilación y reclamar lo cobrado.',
        },
      ],
      links: [{ label: 'Facturar en monotributo', to: '/facturar-en-monotributo-uruguay' }],
    },
    {
      heading: 'Si tu caso no entra en ninguno',
      body: 'El BPS atiende estas consultas por el servicio en línea «Consúltenos», con el motivo «Compatibilidad de jubilación y actividad». Por teléfono, al *1997 desde celular o al 0800 1997 desde un fijo, de lunes a viernes de 8 a 18. Las fichas no dan cifras en pesos: tu jubilación y lo que perdés del mínimo dependen de tu historia laboral, así que lo que conviene preguntar es tu caso con tus números.',
      links: [{ label: 'Usuario personal del BPS', to: '/guias/usuario-personal-bps-uruguay' }],
    },
  ],
  steps: [
    {
      name: 'Ubicá tu caso',
      text: 'Ya jubilado que vuelve a trabajar, dependiente que quiere quedarse con menos horas, varios empleos, o trabajo por cuenta propia: cada uno tiene su ficha en el BPS.',
    },
    {
      name: 'Revisá si es compatible',
      text: 'No pueden quienes cobran jubilación por incapacidad total, el subsidio transitorio por incapacidad parcial o el de inactividad compensada, ni hacer el mismo tipo de trabajo bonificado que se contó para jubilarse (salvo docentes).',
    },
    {
      name: 'Si volvés a tu empresa, contá los meses',
      text: `A la misma empresa o a su grupo económico se vuelve recién ${meses} meses después del cese.`,
    },
    {
      name: 'Al dejar el trabajo nuevo, pedí la inclusión',
      text: `Con al menos ${anos} años de actividad nueva, pedile al BPS que la sume al cálculo de tu jubilación.`,
    },
  ],
  faqs: [
    {
      q: '¿Puedo trabajar estando jubilado en Uruguay?',
      a: `Sí. Desde el ${COMPATIBILIDAD_DESDE}, con la Ley 20.130, quien se jubiló por Industria y Comercio, Construcción, Rural o Servicio Doméstico puede volver a trabajar, incluso en la misma afiliación, y seguir cobrando la jubilación.`,
    },
    {
      q: '¿Puedo volver a la misma empresa?',
      a: `Sí, pero recién cuando pasaron al menos ${meses} meses desde el cese; la regla vale también para las empresas del mismo grupo económico. Para no irte nunca, el camino es la jubilación parcial flexible.`,
    },
    {
      q: '¿Pierdo algo de la jubilación si trabajo?',
      a: 'Si tu jubilación estaba ajustada a los mínimos por decreto, ese ajuste no se mantiene mientras trabajes. Y el trabajo nuevo no te da derecho a seguro de paro ni al subsidio transitorio por incapacidad parcial.',
    },
    {
      q: '¿Los aportes nuevos me suben la jubilación?',
      a: `Pueden: si trabajás al menos ${anos} años, al cesar podés pedir que ese período se incluya en el cálculo de la jubilación. No es automático.`,
    },
    {
      q: '¿Y si trabajo por mi cuenta?',
      a: `Con ${NO_DEPENDIENTE.edadMinima} años o más y ${NO_DEPENDIENTE.anosComoNoDependiente} como no dependiente podés jubilarte y seguir, si tenés al menos un empleado; o, con ${NO_DEPENDIENTE.anosReconocidosParaDejarDeAportar} años reconocidos, seguir sin jubilarte y dejar de aportar a la jubilación.`,
    },
  ],
  related: [
    { label: 'Jubilación parcial flexible', to: '/guias/jubilacion-parcial-uruguay' },
    { label: '¿Cuándo me puedo jubilar?', to: '/cuando-me-puedo-jubilar-uruguay' },
    { label: 'IASS: impuesto a las jubilaciones', to: '/iass-uruguay' },
  ],
  sources: TRABAJAR_JUBILADO_SOURCES.map(s => ({ ...s })),
}
