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
      body: `Si despiden a una trabajadora embarazada, el empleador tiene que pagarle un importe equivalente a ${seis} más la indemnización legal que corresponda (Ley 11.577, art. 17).`,
      blocks: [
        {
          type: 'list',
          items: [
            '**Indemnización especial:** fija en seis meses.',
            '**Indemnización común:** para un mensual, un mes por año trabajado con tope de seis. Se suma a la especial.',
          ],
        },
        {
          type: 'text',
          text: 'La ley dice que la trabajadora embarazada conserva su empleo si vuelve en condiciones normales y que «no podrá ser despedida».',
        },
        {
          type: 'list',
          items: [
            '**Servicio doméstico:** rige la misma regla, con un plazo escrito.',
            '**Padre que vuelve de la licencia:** desde 2024 hay una versión más corta.',
            '**Alcance de esta guía:** el régimen de la actividad privada, que es el que explica el Ministerio de Trabajo (MTSS).',
          ],
        },
      ],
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
      body: 'Alcanza con que el despido sea en ocasión del embarazo, no a causa de él, según el MTSS. Pero la jurisprudencia exige que el empleador conozca el embarazo.',
      blocks: [
        {
          type: 'text',
          text: 'Es una responsabilidad objetiva: el empleador no se libra probando que tenía otro motivo, como recortar personal.',
        },
        {
          type: 'list',
          items: [
            '**Cómo avisar:** el MTSS recomienda un medio fehaciente, por ejemplo un telegrama colacionado, y no sólo de palabra o por mensaje.',
            '**Embarazo ya evidente:** el empleador no puede alegar que no lo sabía.',
          ],
        },
      ],
    },
    {
      heading: 'Hasta cuándo dura la protección después de volver',
      body: 'La Ley 11.577 protege el embarazo y el regreso, pero no dice por cuánto tiempo después de volver. Los jueces aplican plazos de otras dos leyes. En el servicio doméstico, el plazo sí está escrito.',
      blocks: [
        {
          type: 'table',
          caption: 'Plazos de protección después de volver',
          headers: [{ title: 'Quién lo aplica' }, { title: 'Plazo' }, { title: 'De dónde sale' }],
          rows: [
            [
              'Unos jueces, por analogía',
              '30 días',
              'Decreto-Ley 14.407: conservación del empleo al volver de una enfermedad',
            ],
            [
              'Algunos Tribunales de Apelaciones del Trabajo, por analogía',
              `${DIAS_PROTECCION_DOMESTICA} días desde el reintegro`,
              'Ley 16.074: regreso de un accidente de trabajo',
            ],
            [
              'Servicio doméstico, por ley',
              `Por lo menos ${DIAS_PROTECCION_DOMESTICA} días desde el reintegro efectivo de la licencia`,
              'Ley 18.065',
            ],
          ],
        },
        {
          type: 'text',
          text: 'Los jueces también miran si la empresa realmente quiso conservar el puesto: un despido poco después del regreso obliga por lo menos a explicar sus causas.',
        },
      ],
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
      body: 'Sí: según el MTSS, la indemnización especial es independiente de la común y se paga aunque la común no corresponda, salvo notoria mala conducta, que el empleador tiene que probar.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Período de prueba:** se paga si te despiden mientras dura.',
            '**Cierre de la empresa:** también se paga.',
            '**Poca antigüedad:** se paga aunque todavía no hayas generado derecho a la común.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Cuándo no se cobra',
          text: 'La notoria mala conducta es la misma causa grave que anula la común. Una renuncia tampoco genera la especial, porque no es un despido: si pensás en irte, mirá antes qué pasa si lo hacés vos.',
        },
      ],
      links: [
        { label: 'Pedir que me despidan', to: '/guias/pedir-que-me-despidan-uruguay' },
        { label: 'Renunciar al trabajo', to: '/renunciar-al-trabajo-uruguay' },
      ],
    },
    {
      heading: `El padre: ${DIAS_PROTECCION_PADRE} días después de la licencia y ${MESES_ESPECIAL_PADRE} meses de salario`,
      body: `Si lo despiden antes de que pasen por lo menos ${DIAS_PROTECCION_PADRE} días desde su reintegro, cobra ${MESES_ESPECIAL_PADRE} meses de salario más la indemnización legal que corresponda. El empleador puede librarse en dos casos.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**A quién protege:** al trabajador que se toma la licencia por paternidad. No puede ser despedido hasta que pase ese plazo.',
            '**También cubre:** la licencia por adopción y toda ausencia por paternidad o adopción que venga de una ley, un reglamento o un convenio.',
            '**Cuándo se libra el empleador:** si prueba la notoria mala conducta o que el despido no tiene relación directa ni indirecta con la licencia. Con la madre no puede librarse así.',
          ],
        },
        {
          type: 'text',
          text: 'Está en el artículo 8 bis de la Ley 19.161. Rige desde la Ley 20.312, de agosto de 2024, con la redacción que le dio la Ley 20.364, de setiembre de ese año.',
        },
      ],
    },
    {
      heading:
        'El subsidio por maternidad se cobra igual, y el cambio de tareas también está protegido',
      body: 'Si te despiden durante el embarazo o el descanso posparto, no perdés el subsidio por maternidad del BPS. Tampoco pueden despedirte por haber pedido un cambio de tareas por salud.',
      blocks: [
        {
          type: 'text',
          text: '**Subsidio:** la Ley 19.161 dice que el derecho a cobrarlo entero no se ve afectado si la relación laboral se suspende o termina en ese período.',
        },
        {
          type: 'list',
          items: [
            '**Cambio temporario de tareas:** la Ley 17.215 te da derecho a pedirlo, con certificado médico, si tu trabajo puede afectar tu salud o la del bebé.',
            '**Sueldo:** no puede bajar por el cambio.',
            '**Suspensión:** la empresa tampoco puede suspenderte por haberlo pedido.',
            '**Al terminar ese período:** tiene que devolverte a tus funciones.',
          ],
        },
      ],
    },
    {
      heading: 'Cómo reclamar',
      body: 'Pedí la liquidación por escrito y desglosada. Si la indemnización especial no aparece aparte, pedí la audiencia de conciliación en el MTSS antes de que pase un año desde el día siguiente al despido.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Qué va separado:** la especial tiene que figurar aparte de la común, del aguinaldo, de la licencia y del salario vacacional.',
            '**Qué prueba llevar:** la de que la empresa sabía del embarazo, como el telegrama, un certificado entregado o los mensajes.',
            '**Si no podés pagar un abogado:** hay consultorios jurídicos gratuitos.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Ojo con el plazo',
          text: 'Al cumplirse ese año, las acciones laborales prescriben. Presentarte en el MTSS a pedir la audiencia interrumpe el plazo (Ley 18.091).',
        },
      ],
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
