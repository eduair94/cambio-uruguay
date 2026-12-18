// 2026-12-18: despido-por-embarazo-uruguay. Datos fechados en `utils/despidoEmbarazo.ts`.
import type { Guide } from './guides'
import {
  CASOS,
  DESPIDO_EMBARAZO_SOURCES,
  DESPIDO_EMBARAZO_VERIFIED_AT,
  DIAS_PROTECCION_DOMESTICA,
  DIAS_PROTECCION_PADRE,
  MESES_ESPECIAL_MADRE,
  MESES_ESPECIAL_PADRE,
} from './despidoEmbarazo'

const seis = `${MESES_ESPECIAL_MADRE} meses de sueldo`

export const despidoEmbarazoGuide: Guide = {
  slug: 'despido-por-embarazo-uruguay',
  title: 'Despido estando embarazada: 6 sueldos más',
  description: `Si te despiden embarazada o al volver de la licencia, te pagan ${seis} además de la indemnización común. Al padre, ${MESES_ESPECIAL_PADRE} meses. Cómo reclamar.`,
  tag: 'TRABAJO',
  updatedAt: DESPIDO_EMBARAZO_VERIFIED_AT,
  sections: [
    {
      heading: `La respuesta corta: ${seis} además de la indemnización común`,
      body: `La Ley 11.577 dice que la trabajadora embarazada conserva su empleo si vuelve en condiciones normales y que «no podrá ser despedida». Si la despiden, el empleador tiene que pagarle un importe equivalente a ${seis} más la indemnización legal que corresponda (art. 17). Son dos cosas distintas que se suman: la especial, fija en seis meses, y la común, que para un mensual es un mes por año trabajado con tope de seis. La misma regla, con un plazo escrito, rige para el servicio doméstico, y desde 2024 hay una versión más corta para el padre que vuelve de la licencia. Esta guía describe el régimen de la actividad privada, que es el que explica el Ministerio de Trabajo (MTSS).`,
      table: {
        headers: ['Quién', 'Qué le corresponde', 'Norma'],
        rows: CASOS.map(c => [c.quien, c.extra, c.norma]),
      },
      links: [
        { label: 'Indemnización por despido común', to: '/indemnizacion-por-despido-uruguay' },
      ],
    },
    {
      heading: 'No hace falta que te echen por el embarazo, pero la empresa tiene que saberlo',
      body: 'El MTSS lo explica así: no se requiere que el despido sea a causa del embarazo, sino en ocasión del embarazo. Es una responsabilidad objetiva: el empleador no se libra probando que tenía otro motivo, como recortar personal. Lo que sí exige la jurisprudencia es que el empleador conozca el embarazo. Por eso el MTSS recomienda avisarlo por un medio fehaciente, por ejemplo un telegrama colacionado, y no sólo de palabra o por mensaje. Cuando el embarazo ya es evidente, el empleador no puede alegar que no lo sabía.',
    },
    {
      heading: 'Hasta cuándo dura la protección después de volver',
      body: `La Ley 11.577 protege el embarazo y el regreso, pero no dice por cuánto tiempo después de volver. Los jueces lo resolvieron por analogía con otras dos leyes: unos aplican los 30 días de conservación del empleo que el Decreto-Ley 14.407 da a quien vuelve de una enfermedad, y algunos Tribunales de Apelaciones del Trabajo prefieren los ${DIAS_PROTECCION_DOMESTICA} días desde el reintegro que la Ley 16.074 da a quien vuelve de un accidente de trabajo. También miran si la empresa realmente quiso conservar el puesto: un despido poco después del regreso obliga por lo menos a explicar sus causas. En el servicio doméstico no hay que discutirlo, porque la Ley 18.065 lo escribió: la protección dura hasta que pasen por lo menos ${DIAS_PROTECCION_DOMESTICA} días desde el reintegro efectivo de la licencia.`,
      links: [
        {
          label: 'Licencia por maternidad y paternidad',
          to: '/licencia-por-maternidad-y-paternidad-uruguay',
        },
        { label: 'Trabajo doméstico', to: '/guias/trabajo-domestico-uruguay' },
      ],
    },
    {
      heading: 'Se cobra aunque no te toque la indemnización común',
      body: 'Según el MTSS, la indemnización especial es independiente de la común, así que se paga aunque la común no corresponda: si te despiden durante el período de prueba, si la empresa cierra o si todavía no generaste derecho a la común por antigüedad. Lo que sí la hace perder es la notoria mala conducta, la misma causa grave que anula la indemnización común, y que el empleador tiene que probar. Una renuncia tampoco la genera, porque no es un despido: si estás pensando en irte, mirá antes qué pasa si lo hacés vos.',
      links: [
        { label: 'Pedir que me despidan', to: '/guias/pedir-que-me-despidan-uruguay' },
        { label: 'Renunciar al trabajo', to: '/renunciar-al-trabajo-uruguay' },
      ],
    },
    {
      heading: `El padre: ${DIAS_PROTECCION_PADRE} días después de la licencia y ${MESES_ESPECIAL_PADRE} meses de salario`,
      body: `Desde la Ley 20.312, de agosto de 2024, y con la redacción que le dio la Ley 20.364 de setiembre de ese año, el artículo 8 bis de la Ley 19.161 protege al trabajador que se toma la licencia por paternidad: no puede ser despedido hasta que pasen por lo menos ${DIAS_PROTECCION_PADRE} días desde su reintegro. Si lo despiden, el empleador paga ${MESES_ESPECIAL_PADRE} meses de salario más la indemnización legal que corresponda. Vale también para la licencia por adopción y para toda ausencia por paternidad o adopción que venga de una ley, un reglamento o un convenio. A diferencia de la madre, acá el empleador sí puede librarse si prueba la notoria mala conducta o que el despido no tiene relación directa ni indirecta con la licencia.`,
    },
    {
      heading:
        'El subsidio por maternidad se cobra igual, y el cambio de tareas también está protegido',
      body: 'Si te despiden durante el embarazo o el descanso posparto, no perdés el subsidio por maternidad del BPS: la Ley 19.161 dice que el derecho a cobrarlo entero no se ve afectado si la relación laboral se suspende o termina en ese período. Y si tu trabajo puede afectar tu salud o la del bebé, la Ley 17.215 te da derecho a pedir un cambio temporario de tareas con certificado médico, sin que baje tu sueldo; la empresa no puede suspenderte ni despedirte por haberlo pedido, y al terminar ese período tiene que devolverte a tus funciones.',
    },
    {
      heading: 'Cómo reclamar',
      body: 'Pedí la liquidación por escrito y desglosada: la indemnización especial tiene que aparecer aparte de la común, del aguinaldo, de la licencia y del salario vacacional. Si no está, el camino es pedir la audiencia de conciliación en el MTSS. Ojo con el plazo: las acciones laborales prescriben al año del día siguiente al despido, y presentarte en el MTSS a pedir la audiencia interrumpe ese plazo (Ley 18.091). Llevá la prueba de que la empresa sabía del embarazo, como el telegrama, un certificado entregado o los mensajes. Si no podés pagar un abogado, hay consultorios jurídicos gratuitos.',
      links: [
        { label: 'Abogado gratis', to: '/guias/abogado-gratis-uruguay' },
        { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      ],
    },
  ],
  steps: [
    {
      name: 'Avisá el embarazo por escrito',
      text: 'Por un medio fehaciente, como un telegrama colacionado. La protección exige que el empleador lo sepa.',
    },
    {
      name: 'Si te despiden, pedí la liquidación desglosada',
      text: `Tiene que traer ${seis} de indemnización especial aparte de la común, el aguinaldo, la licencia y el salario vacacional.`,
    },
    {
      name: 'Pedí la audiencia de conciliación en el MTSS',
      text: 'Pedirla interrumpe la prescripción, que es de un año desde el despido.',
    },
  ],
  faqs: [
    {
      q: '¿Cuánto me corresponde si me despiden embarazada?',
      a: `${seis} de indemnización especial (Ley 11.577, art. 17), más la indemnización común, que para un mensual es un mes por año trabajado con tope de seis.`,
    },
    {
      q: '¿Me la tienen que pagar si estaba a prueba?',
      a: 'Sí. Según el MTSS, la indemnización especial es independiente de la común y se paga aunque la común no corresponda, como en el período de prueba o con poca antigüedad.',
    },
    {
      q: '¿Tiene que haber sido despedida por el embarazo?',
      a: 'No. Alcanza con que el despido ocurra durante el embarazo o al volver; lo que la jurisprudencia exige es que el empleador supiera del embarazo.',
    },
    {
      q: '¿Cuánto tiempo después de la licencia sigo protegida?',
      a: `La ley general no lo dice y los jueces aplican 30 o ${DIAS_PROTECCION_DOMESTICA} días desde el reintegro. En el servicio doméstico la ley fija por lo menos ${DIAS_PROTECCION_DOMESTICA} días.`,
    },
    {
      q: '¿Y si despiden al padre después de la licencia por paternidad?',
      a: `Antes de los ${DIAS_PROTECCION_PADRE} días desde su reintegro, el empleador paga ${MESES_ESPECIAL_PADRE} meses de salario más la indemnización común, salvo que pruebe notoria mala conducta o que el despido no tiene que ver con la licencia.`,
    },
  ],
  related: [
    { label: 'Indemnización por despido', to: '/indemnizacion-por-despido-uruguay' },
    { label: 'Licencia por maternidad', to: '/licencia-por-maternidad-y-paternidad-uruguay' },
    { label: 'Licencias especiales', to: '/licencias-especiales-uruguay' },
  ],
  sources: DESPIDO_EMBARAZO_SOURCES.map(s => ({ ...s })),
}
