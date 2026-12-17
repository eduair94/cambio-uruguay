// 2026-12-17: viviendas-para-jubilados-bps-uruguay. Datos fechados en `utils/viviendasJubiladosBps.ts`.
import type { Guide } from './guides'
import {
  MODALIDADES,
  TOPE_ALQUILER_UR,
  TOPE_INGRESOS_PESOS_BPS,
  TOPE_INGRESOS_UR,
  VIVIENDAS_JUBILADOS_SOURCES,
  VIVIENDAS_JUBILADOS_VERIFIED_AT,
} from './viviendasJubiladosBps'

const tope = `${TOPE_INGRESOS_UR} UR`

export const viviendasJubiladosBpsGuide: Guide = {
  slug: 'viviendas-para-jubilados-bps-uruguay',
  title: 'Viviendas BPS para jubilados: quién accede',
  description: `Jubilados y pensionistas por sobrevivencia con ingresos de hasta ${tope}: vivienda prestada, alquiler pago o cupo cama. Quién queda afuera y cómo anotarse.`,
  tag: 'JUBILACIÓN',
  updatedAt: VIVIENDAS_JUBILADOS_VERIFIED_AT,
  sections: [
    {
      heading: `La respuesta corta: ingresos de hasta ${tope} y no tener vivienda`,
      body: `El BPS tiene un programa de Soluciones Habitacionales para jubilados y pensionistas por sobrevivencia que viven en el país y cuyos ingresos nominales no superan las ${tope}, que el BPS publica como ${TOPE_INGRESOS_PESOS_BPS}. La Unidad Reajustable cambia todos los meses, así que el tope en pesos se mueve con ella. Además no podés ser dueño ni copropietario de una vivienda, promitente comprador, usufructuario o titular del derecho de uso y habitación, ni estar en otro programa de vivienda; y esas condiciones valen también para las personas con las que vayas a vivir. El BPS ofrece tres tipos de solución —vivienda, subsidio de alquiler y cupo cama, con el subsidio en dos variantes— y a todas se entra por la misma inscripción.`,
      table: {
        headers: ['Modalidad', 'Qué es'],
        rows: MODALIDADES.map(m => [m.modalidad, m.queEs]),
      },
      links: [{ label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' }],
    },
    {
      heading: 'Quién queda afuera aunque gane poco',
      body: 'El programa es para jubilaciones y pensiones por sobrevivencia del BPS otorgadas en forma definitiva y vitalicia. El BPS contesta que no a dos grupos que mucha gente da por incluidos: quien cobra la pensión a la vejez o la pensión por invalidez, y quien cobra una jubilación o pensión a término o el subsidio transitorio por incapacidad parcial.',
      links: [
        { label: 'Pensión a la vejez', to: '/pension-a-la-vejez-uruguay' },
        { label: 'Pensión por sobrevivencia', to: '/pension-por-sobrevivencia-uruguay' },
      ],
    },
    {
      heading: 'Qué ingresos cuentan para el tope',
      body: `Se suma todo lo que cobrás de forma regular y permanente, no sólo lo del BPS: si tenés recibos de otras cajas o ingresos del exterior, los tenés que presentar, y lo mismo vale para quien vaya a vivir con vos. Hay cuatro ingresos que el BPS no cuenta: la prima por edad, la renta permanente por accidente de trabajo del Banco de Seguros del Estado, la pensión para hijos de personas fallecidas por violencia doméstica y las prestaciones reparatorias para exiliados y presos políticos. El tope se mira sobre el nominal, antes de descuentos como el IASS.`,
      links: [{ label: 'IASS: impuesto a las jubilaciones', to: '/iass-uruguay' }],
    },
    {
      heading: 'Lo que te dan: una vivienda prestada, no una propia',
      body: `En las tres modalidades de vivienda el BPS entrega la casa en comodato, que quiere decir que te la presta para que vivas ahí: no la comprás ni pasa a tu nombre. Puede ser una vivienda de los complejos del propio BPS o una que el BPS alquila en el mercado para vos. En el nuevo subsidio de alquiler son los dueños o las inmobiliarias quienes ofrecen la casa al BPS, que fija el alquiler por el promedio del mercado y con un tope de ${TOPE_ALQUILER_UR} UR sin gastos comunes; la vivienda tiene que tener al menos un dormitorio, baño propio y entrada independiente. Las fichas del BPS no publican una cuota a cargo del beneficiario ni quién paga los gastos comunes y los servicios: es una de las preguntas para hacer al inscribirte.`,
      links: [{ label: 'Subsidio de alquiler del MVOT', to: '/subsidio-de-alquiler-uruguay' }],
    },
    {
      heading: 'Cupo cama: si ya no podés vivir solo',
      body: 'El cupo cama no es una vivienda sino un subsidio para pagar los servicios de un hogar o residencial de adultos mayores. Pide lo mismo que el resto del programa, más una condición: una evaluación técnica de la Gerencia de Servicios Sociales del BPS tiene que concluir que la persona no es autoválida, o sea que necesita ayuda para la vida diaria.',
      links: [{ label: 'Asistente personal del BPS', to: '/guias/asistente-personal-bps-uruguay' }],
    },
    {
      heading: 'Cómo anotarte',
      body: 'La inscripción es presencial, en las oficinas del BPS, de lunes a viernes de 9:15 a 16. Llevá tu cédula de identidad vigente y en buen estado, los recibos de otras cajas y los comprobantes de ingresos del exterior si los tenés, y, si vas a vivir con alguien, su cédula y su recibo de ingresos. En el nuevo subsidio de alquiler los beneficiarios se eligen entre los inscriptos según el orden del padrón, y el BPS no publica tiempos de espera. Para consultas del programa está el 2400 9196, internos 1700, 1708 y 1771, de 9:15 a 16; y la línea general del BPS, *1997 desde celular o 0800 1997 desde un fijo, de lunes a viernes de 8 a 18.',
    },
  ],
  steps: [
    {
      name: 'Revisá si tu prestación entra',
      text: 'Jubilación o pensión por sobrevivencia del BPS, definitiva y vitalicia. La pensión a la vejez y la de invalidez no entran.',
    },
    {
      name: 'Sumá tus ingresos nominales',
      text: `Todos los regulares, incluidas otras cajas y el exterior, no pueden pasar de ${tope}. Si vas a vivir con alguien, el BPS pide también sus ingresos.`,
    },
    {
      name: 'Confirmá que no tenés vivienda',
      text: 'Ni propia, ni en copropiedad, ni prometida en compra, ni en usufructo o uso y habitación, ni por otro programa.',
    },
    {
      name: 'Inscribite en el BPS',
      text: 'En forma presencial, con la cédula y los recibos de otras cajas o del exterior si los tenés.',
    },
  ],
  faqs: [
    {
      q: '¿Quién puede pedir una vivienda del BPS?',
      a: `Los jubilados y pensionistas por sobrevivencia del BPS que viven en el país, con ingresos nominales de hasta ${tope} y sin vivienda propia ni de otro programa.`,
    },
    {
      q: '¿Cuánto es el tope de ingresos?',
      a: `${tope}. El BPS lo publica como ${TOPE_INGRESOS_PESOS_BPS}; en pesos cambia con el valor mensual de la Unidad Reajustable.`,
    },
    {
      q: '¿Puedo anotarme si cobro la pensión a la vejez?',
      a: 'No. El BPS aclara que los pensionistas por vejez o invalidez no pueden acceder al programa de Soluciones Habitacionales.',
    },
    {
      q: '¿La vivienda pasa a ser mía?',
      a: 'No. Se entrega en comodato: el BPS te la presta para vivir, sea de sus complejos o alquilada por el BPS.',
    },
    {
      q: '¿Dónde me inscribo?',
      a: 'En forma presencial en el BPS, de lunes a viernes de 9:15 a 16, con la cédula vigente. Consultas del programa al 2400 9196, internos 1700, 1708 y 1771.',
    },
  ],
  related: [
    { label: 'Aumento de jubilaciones', to: '/guias/aumento-de-jubilaciones-uruguay' },
    { label: 'Suplemento solidario', to: '/suplemento-solidario-bps' },
    { label: 'Fecha de cobro del BPS', to: '/fecha-de-cobro-bps-uruguay' },
  ],
  sources: VIVIENDAS_JUBILADOS_SOURCES.map(s => ({ ...s })),
}
