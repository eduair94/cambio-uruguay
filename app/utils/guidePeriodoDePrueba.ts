// 2026-12-20: periodo-de-prueba-uruguay. Datos fechados en `utils/periodoDePrueba.ts`.
import type { Guide } from './guides'
import { PRESCRIPCION_ACCION_ANIOS } from './despido'
import {
  CASOS_PRUEBA,
  DIAS_DOMESTICO,
  PERIODO_DE_PRUEBA_SOURCES,
  PERIODO_DE_PRUEBA_VERIFIED_AT,
  PRUEBA_PROMOCION_12_MESES,
  PRUEBA_PROMOCION_DEROGADA,
  PRUEBA_PROMOCION_HASTA_9_MESES,
} from './periodoDePrueba'

const escala = `${PRUEBA_PROMOCION_HASTA_9_MESES} días corridos en los contratos de hasta 9 meses y ${PRUEBA_PROMOCION_12_MESES} en los de 12`

export const periodoDePruebaGuide: Guide = {
  slug: 'periodo-de-prueba-uruguay',
  title: 'Período de prueba: qué plazos fija la ley',
  description: `No hay una prueba general: al mensual no se le pide antigüedad para cobrar despido. Los plazos que sí existen: doméstico ${DIAS_DOMESTICO} días, promoción ${PRUEBA_PROMOCION_HASTA_9_MESES} o ${PRUEBA_PROMOCION_12_MESES}.`,
  tag: 'TRABAJO',
  updatedAt: PERIODO_DE_PRUEBA_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: la ley no fija un período de prueba general',
      body: `En la actividad privada, la indemnización por despido del trabajador mensual no exige antigüedad: el Ministerio de Trabajo (MTSS) lo escribe así, «no se exige antigüedad», y la ley paga un mes de sueldo por cada año o fracción trabajada. Ninguna ley general dice que los primeros 30, 60 o 90 días sean de prueba. Los plazos que sí están escritos en una ley son pocos y para casos concretos: el jornalero tiene que haber llegado a un mínimo de jornales, el servicio doméstico cobra despido recién a los ${DIAS_DOMESTICO} días corridos, y los contratos de promoción de empleo tienen una prueba de ${escala}. Esta tabla junta lo que rige hoy.`,
      table: {
        headers: ['Quién', 'Qué dice la norma', 'Norma'],
        rows: CASOS_PRUEBA.map(c => [c.quien, c.regla, c.norma]),
      },
      links: [
        {
          label: 'Cuánto es la indemnización por despido',
          to: '/indemnizacion-por-despido-uruguay',
        },
      ],
    },
    {
      heading: 'Si te dicen que estás «a prueba», preguntá dónde está escrito',
      body: 'Como la ley de despido no la prevé para el mensual, una prueba tiene que salir de algo que se pueda leer: tu contrato escrito o el convenio colectivo de tu grupo en los Consejos de Salarios. Pedí que te muestren la cláusula y guardá una copia, con la fecha en que empezaste a trabajar. Si nada lo dice, lo que tenés para mostrar es la regla del MTSS de arriba. Y fijate que tu ingreso esté registrado en el BPS desde el primer día: un período «a prueba» sin registrar no es una prueba, es trabajo en negro, y esos meses no generan historia laboral por sí solos.',
      links: [{ label: 'Trabajo en negro', to: '/guias/trabajo-en-negro-uruguay' }],
    },
    {
      heading: `Los contratos de promoción: ${PRUEBA_PROMOCION_HASTA_9_MESES} o ${PRUEBA_PROMOCION_12_MESES} días, y ya no ${PRUEBA_PROMOCION_DEROGADA}`,
      body: `Es el único régimen con un período de prueba escrito en la ley. La Ley 20.506, promulgada el 26 de junio de 2026, promueve la contratación de jóvenes de 15 a 29 años, mayores de 45, mujeres jefas de hogares monoparentales, personas afrodescendientes, trans, en situación de discapacidad y otros grupos. Sus contratos duran entre 6 y 12 meses, los autoriza el MTSS, y la prueba es de ${escala}. Si la empresa prescinde de la persona después de la prueba pero antes de que termine el plazo, corresponde la indemnización por despido tarifada. Esa ley derogó el régimen anterior, el de la Ley 19.973 de 2021, que permitía una prueba de hasta ${PRUEBA_PROMOCION_DEROGADA} días en los contratos de un año o más: si leíste «90 días» en otro lado, probablemente venga de ahí.`,
    },
    {
      heading: 'Lo que te pagan aunque estés a prueba',
      body: 'Termine como termine la relación, y aunque no corresponda indemnización, el empleador tiene que liquidar lo que ya generaste: los días trabajados del mes, el aguinaldo proporcional (la doceava parte de lo cobrado desde el último pago) y la licencia generada y no gozada con su salario vacacional, también en proporción. Pedí la liquidación por escrito y desglosada.',
      links: [
        { label: 'Calculadora de aguinaldo', to: '/herramientas/calculadora-aguinaldo' },
        { label: 'Salario vacacional', to: '/salario-vacacional-uruguay' },
        { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      ],
    },
    {
      heading: 'Dos casos que pagan aunque haya prueba',
      body: 'Si te despiden embarazada o al volver de la licencia, la indemnización especial de seis meses de sueldo se paga aunque la común no corresponda; el MTSS menciona expresamente el período de prueba. Y la notoria mala conducta, la única causa que borra la indemnización común, la tiene que probar el empleador: que figure escrita como motivo del cese no alcanza.',
      links: [{ label: 'Despido por embarazo', to: '/guias/despido-por-embarazo-uruguay' }],
    },
    {
      heading: 'Cómo reclamar',
      body: `Si te despidieron y creés que te corresponde indemnización, pedí la audiencia de conciliación en el MTSS. Las acciones laborales prescriben a los ${PRESCRIPCION_ACCION_ANIOS === 1 ? 'un año' : `${PRESCRIPCION_ACCION_ANIOS} años`} del día siguiente al cese, y pedir la audiencia interrumpe ese plazo (Ley 18.091). Llevá el contrato si lo hay, los recibos y la constancia de tu historia laboral del BPS. Si el trabajo fue corto, mirá también si llegás al seguro de paro antes de dar por perdido el ingreso.`,
      links: [
        { label: 'Seguro de paro', to: '/seguro-de-paro-uruguay' },
        { label: 'Abogado gratis', to: '/guias/abogado-gratis-uruguay' },
      ],
    },
  ],
  steps: [
    {
      name: 'Pedí ver dónde está escrita la prueba',
      text: 'En tu contrato o en el convenio de tu grupo. La ley de despido no le pide antigüedad al mensual.',
    },
    {
      name: 'Controlá que estés registrado en el BPS',
      text: 'Desde el primer día. Se mira en tu historia laboral, con el usuario personal o la app BPS Personas.',
    },
    {
      name: 'Si te despiden, pedí la liquidación desglosada',
      text: 'Días trabajados, aguinaldo proporcional, licencia no gozada y salario vacacional, aunque no corresponda indemnización.',
    },
  ],
  faqs: [
    {
      q: '¿Cuánto dura el período de prueba en Uruguay?',
      a: `No hay un plazo general en la ley. Sólo los contratos de promoción de empleo de la Ley 20.506 tienen uno: ${escala}. Fuera de eso, la prueba sale del contrato o del convenio de tu grupo.`,
    },
    {
      q: '¿Me pueden despedir sin indemnización si estoy a prueba?',
      a: 'Para el mensual, la ley de despido no exige antigüedad, según el MTSS. Sin indemnización quedan el jornalero que no llegó a cien jornales, el doméstico antes de los noventa días, el zafral y el contrato a término. En un contrato de promoción, la Ley 20.506 asegura la indemnización tarifada si te despiden después de la prueba y antes del plazo; del despido durante la prueba no dice nada.',
    },
    {
      q: '¿Es cierto que la prueba es de 90 días?',
      a: `Era el tope de la Ley 19.973 para contratos de promoción de un año o más. La Ley 20.506 de 2026 lo derogó y hoy es de ${PRUEBA_PROMOCION_12_MESES} días en los contratos de 12 meses.`,
    },
    {
      q: '¿Y en el trabajo doméstico?',
      a: `La Ley 18.065 da derecho a indemnización desde los ${DIAS_DOMESTICO} días corridos de iniciada la relación, tanto a mensuales como a jornaleros.`,
    },
  ],
  related: [
    { label: 'Indemnización por despido', to: '/indemnizacion-por-despido-uruguay' },
    { label: 'Renunciar al trabajo', to: '/renunciar-al-trabajo-uruguay' },
    { label: 'Trabajo zafral', to: '/trabajo-zafral-uruguay' },
  ],
  sources: PERIODO_DE_PRUEBA_SOURCES.map(s => ({ ...s })),
}
