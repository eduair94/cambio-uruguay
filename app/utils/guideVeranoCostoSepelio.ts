// La guía `/guias/cuanto-cuesta-un-sepelio-uruguay`: qué se paga cuando muere alguien, qué parte
// es pública y qué cobertura la paga.
//
// La demanda sale del autocompletado uruguayo («servicios fúnebres uruguay», «cuánto cuesta un
// sepelio», «cuánto sale un velorio», «cuánto cuesta una cremación en Uruguay»), donde el sitio no
// aparecía. No duplica `/guias/subsidio-expensas-funerarias-bps-uruguay`: aquélla explica el
// reintegro del BPS en detalle y ésta lo nombra en un párrafo y la enlaza.
//
// Todas las cifras, plazos y listas se componen desde `utils/costoSepelio.ts`, donde cada una tiene
// su fuente y su fecha de lectura (2026-11-22). Acá no se escribe ningún número a mano.

import type { Guide } from './guides'
import {
  ANDA_CARENCIA,
  ANDA_CUOTA_AFILIADOS_DESDE,
  ANDA_CUOTA_FUNEBRE,
  ANDA_CUOTA_VIGENCIA,
  ANDA_RUBROS_MONTEVIDEO,
  BPS_GASTOS_COMPLEMENTARIOS_TOPE,
  BPS_PARTIDA_VIGENCIA_DIAS,
  BPS_SUBSIDIO_PLAZO_DIAS,
  BPS_SUBSIDIO_TOPE,
  BPS_SUBSIDIO_VIGENCIA,
  CANELONES_FICTO_FOSA,
  CANELONES_FICTO_NICHO,
  CANELONES_PCT_FOSA,
  CANELONES_PCT_NICHO,
  CANELONES_TARIFAS,
  INSCRIPCION_DIAS_HABILES,
  INSCRIPCION_DIAS_HABILES_RURAL,
  LICENCIA_DUELO,
  MVD_CREMACION_HORAS_MINIMAS,
  MVD_SERVICIO_GRATUITO,
  MVD_TARIFAS,
  MVD_TASA_ANUAL_NICHO_UI,
  MVD_TUBULAR_YEARS,
  PARTIDA_MANUSCRITA_COMUN,
  PARTIDA_MANUSCRITA_URGENTE,
  SEPELIO_FAQ,
  SEPELIO_SOURCES,
  SEPELIO_UI_VALUE,
  SEPELIO_UI_VALUE_AT,
  SEPELIO_VERIFIED_AT,
  canelonesTarifa,
  fechaUy,
  listaEs as lista,
  mvdTarifa,
  sepelioPesos,
  sepelioUi,
  uiEnPesos,
} from './costoSepelio'

/** Una tarifa de Montevideo escrita como la lee una persona: `1.720 UI (unos $ 11.544)`. */
const mvd = (id: string) => {
  const { ui } = mvdTarifa(id)
  return `${sepelioUi(ui)} (unos ${sepelioPesos(uiEnPesos(ui))})`
}

const uiDelDia = fechaUy(SEPELIO_UI_VALUE_AT)
const uiValor = SEPELIO_UI_VALUE.toString().replace('.', ',')
const nichoMin = Math.min(...Object.values(MVD_TASA_ANUAL_NICHO_UI))
const nichoMax = Math.max(...Object.values(MVD_TASA_ANUAL_NICHO_UI))
const cementeriosCon = (ui: number) =>
  lista(
    Object.entries(MVD_TASA_ANUAL_NICHO_UI)
      .filter(([, value]) => value === ui)
      .map(([name]) => name)
  )
const tope = sepelioPesos(BPS_SUBSIDIO_TOPE)
const cremacionCanelones = sepelioPesos(canelonesTarifa('cremacion').uyu)

export const costoSepelioGuide: Guide = {
  slug: 'cuanto-cuesta-un-sepelio-uruguay',
  title: `Sepelio: cremar en la IM cuesta ${sepelioUi(mvdTarifa('cremacion-cadaver').ui)}`,
  description: `Las empresas no publican precios; las tasas sí: en Montevideo cremar cuesta ${sepelioUi(mvdTarifa('cremacion-cadaver').ui)} y la fosa, ${sepelioUi(mvdTarifa('inhumacion-fosa').ui)}. Sin cobertura ni recursos, puede ser gratis.`,
  tag: 'SEPELIO',
  updatedAt: '2026-11-22',
  sections: [
    {
      heading: 'Cuánto cuesta un sepelio: lo que se publica y lo que no',
      body: 'Se pagan dos cosas por separado: el servicio fúnebre, que ninguna de las empresas que revisamos publica con precio, y lo que cobra el cementerio, que sí es público. Lo que más cambia la cuenta es si la persona tenía cobertura.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Servicio fúnebre:** ataúd, sala velatoria, traslados, carroza, trámites y aviso. Lo presta una empresa privada.',
            '**Qué dice Martinelli del precio:** «Los costos son variables según el tipo de servicio fúnebre elegido».',
            '**Cementerio:** la tarifa la fija la Intendencia.',
          ],
        },
        {
          type: 'stats',
          stats: [
            {
              label: 'Cremar un cuerpo en Montevideo',
              value: `${mvd('cremacion-cadaver')}`,
              note: `UI del ${uiDelDia}`,
            },
            {
              label: 'Sepultura en fosa o tubular en Montevideo',
              value: `${mvd('inhumacion-fosa')}`,
              note: `UI del ${uiDelDia}`,
            },
          ],
        },
        {
          type: 'list',
          items: [
            '**Con cobertura:** una mutualista, una emergencia móvil o un plan de previsión puede pagar el servicio entero.',
            `**Sin cobertura:** el BPS le reintegra hasta ${tope} a quien pagó, si el fallecido era jubilado, trabajador o estaba en otro de los casos que fija.`,
            '**Sin cobertura ni recursos:** las intendencias de Montevideo y de Canelones tienen un sepelio sin costo para ciertos casos.',
          ],
        },
      ],
      links: [
        {
          label: 'El reintegro del BPS, paso a paso',
          to: '/guias/subsidio-expensas-funerarias-bps-uruguay',
        },
      ],
    },
    {
      heading: 'Lo que cobra la Intendencia de Montevideo',
      body: 'Cobra las tasas del cementerio, fijadas en unidades indexadas (UI). No son el servicio fúnebre: la tasa se paga aparte.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Norma:** artículo A.210.1 del Digesto Departamental (Servicio Fúnebre y Necrópolis), en la redacción del Decreto 38.513 de diciembre de 2023.',
            `**Conversión a pesos:** usa la UI del ${uiDelDia} (${uiValor}). Otro día da un poco distinto.`,
            '**Trámites de inhumación:** pueden ir dentro de lo que hace la empresa. El plan de ANDA los incluye, pero su reglamento deja la tasa a cargo del afiliado aunque el servicio esté cubierto.',
          ],
        },
        { type: 'text', text: 'Nichos y cremación:' },
        {
          type: 'list',
          items: [
            '**Nicho o sepulcro familiar:** para cualquier trámite tiene que estar al día con la tasa anual de mantenimiento.',
            `**Tasa anual, nicho de un ataúd:** de ${sepelioUi(nichoMin)} en ${cementeriosCon(nichoMin)} a ${sepelioUi(nichoMax)} en ${cementeriosCon(nichoMax)}.`,
            `**Espera para cremar:** tienen que pasar ${MVD_CREMACION_HORAS_MINIMAS} horas del fallecimiento.`,
            '**Dónde se crema:** según el Municipio D, el del Norte es el único cementerio municipal con cremaciones, de servicios privados y municipales.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Los nichos tubulares tienen plazo',
          text: `En los del Cementerio del Norte el cuerpo queda ${MVD_TUBULAR_YEARS} años. Vencido el plazo hay que reducir o trasladar los restos; lo que no se retira se crema de oficio.`,
        },
      ],
      table: {
        headers: ['Concepto', 'Tarifa', `En pesos, UI del ${uiDelDia}`, 'Norma'],
        rows: MVD_TARIFAS.map(row => [
          row.concepto,
          sepelioUi(row.ui),
          sepelioPesos(uiEnPesos(row.ui)),
          row.norma,
        ]),
      },
      links: [{ label: 'Valor de la Unidad Indexada hoy', to: '/indicadores/unidad-indexada' }],
    },
    {
      heading: 'Lo que cobra la Intendencia de Canelones',
      body: `Por la sepultura cobra un porcentaje de un ficto, según el tipo. Por cada cremación cobra una tasa de ${cremacionCanelones}, que no es el precio de cremar.`,
      blocks: [
        {
          type: 'text',
          text: 'Las tasas se publican en pesos, en una planilla por semestre. La vigente es la del segundo semestre de 2026.',
        },
        {
          type: 'list',
          items: [
            `**Fosa, cuerpo del departamento:** el ${CANELONES_PCT_FOSA} % de ${sepelioPesos(CANELONES_FICTO_FOSA)}, con un permiso por tres años.`,
            `**Nicho o panteón, cuerpo del departamento:** el ${CANELONES_PCT_NICHO} % de ${sepelioPesos(CANELONES_FICTO_NICHO)}, por dos años.`,
            '**Cuerpo de otro departamento o del exterior:** el porcentaje es más alto.',
          ],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'El precio de cremar no está',
          text: 'A diferencia de Montevideo, los hornos los gestionan empresas privadas: la ficha de la Intendencia se llama «Cremaciones en cementerios y hornos privados». La empresa recauda la tasa y fija su propio precio, que no está publicado.',
        },
      ],
      table: {
        headers: ['Concepto', 'Tasa', 'Qué es la cifra'],
        rows: CANELONES_TARIFAS.map(row => [row.concepto, sepelioPesos(row.uyu), row.nota]),
      },
    },
    {
      heading: 'Qué incluye un servicio fúnebre, rubro por rubro',
      body: 'Las empresas no publican sus paquetes. La descripción pública más completa de un servicio básico es el reglamento con el que ANDA contrata el suyo.',
      blocks: [
        {
          type: 'text',
          text: 'Para socios de Montevideo incluye:',
        },
        {
          type: 'list',
          items: ANDA_RUBROS_MONTEVIDEO.map(
            rubro => `${rubro.charAt(0).toUpperCase()}${rubro.slice(1)}.`
          ),
        },
        { type: 'text', text: 'Lo que se paga aparte:' },
        {
          type: 'list',
          items: [
            '**Mejoras o ampliaciones:** según ese reglamento, la familia le paga la diferencia directamente a la empresa.',
            '**Tributos por inhumación y entierro:** el mismo reglamento de ANDA los deja a cargo del afiliado, sea cual sea el cementerio, aun con el servicio cubierto.',
            '**Si van a cremar:** Martinelli aclara: «La cremación, no reemplaza el servicio fúnebre, el cual debe ser realizado previamente».',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Pedí el presupuesto por escrito',
          text: 'Que venga separado por rubro e incluya la tasa del cementerio. Así sabés qué estás pagando y qué parte entra en el reintegro del BPS.',
        },
      ],
    },
    {
      heading: 'Si tenía cobertura: mutualista, emergencia móvil o plan de previsión',
      body: 'Antes de contratar nada, llamá a la mutualista del fallecido, a su emergencia móvil y a cualquier asociación o cooperativa de la que fuera socio. Algunas ofrecen una cobertura fúnebre aparte de la cuota de salud.',
      blocks: [
        {
          type: 'list',
          items: [
            '**SMI:** convenio de cobertura fúnebre con Martinelli. No publica el precio.',
            '**Hospital Evangélico:** servicio previsional con empresas adheridas. No publica el precio.',
            '**SEMM (emergencia móvil):** cobertura de servicio fúnebre y cremación. No publica el precio.',
            `**ANDA:** ${sepelioPesos(ANDA_CUOTA_FUNEBRE)} por mes desde el ${fechaUy(ANDA_CUOTA_VIGENCIA)}, además de la cuota social, para quien se afilió después del ${fechaUy(ANDA_CUOTA_AFILIADOS_DESDE)}.`,
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Estos planes tienen carencia',
          text: `Es un tiempo de espera desde que se firma el contrato. En el de ANDA son ${lista(ANDA_CARENCIA.map(c => `${c.meses} meses para quien lo contrata ${c.edad}`))}.`,
        },
        {
          type: 'list',
          items: [
            '**Seguro de vida:** no presta el servicio. Les paga a los beneficiarios la suma que diga la póliza.',
            '**BPS, si había cobertura fúnebre:** no paga el subsidio completo.',
            `**Gastos que esa cobertura no incluía:** el BPS puede reintegrárselos a quien los pagó, con un tope de ${sepelioPesos(BPS_GASTOS_COMPLEMENTARIOS_TOPE)}.`,
          ],
        },
      ],
      links: [
        { label: 'Qué seguros conviene tener', to: '/guias/que-seguros-conviene-tener-uruguay' },
        {
          label: 'Los gastos complementarios del BPS',
          to: '/guias/subsidio-expensas-funerarias-bps-uruguay',
        },
      ],
    },
    {
      heading: `El BPS reintegra hasta ${tope} a quien pagó`,
      body: `Si el fallecido era jubilado, trabajaba, cobraba subsidio por desempleo o por enfermedad, o estaba en otro de los casos que enumera el BPS, el organismo reintegra hasta ${tope} por todo concepto. No es automático: hay que pedirlo en plazo.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Plazo:** ${BPS_SUBSIDIO_PLAZO_DIAS} días desde el día siguiente al fallecimiento.`,
            '**Qué presentar:** la factura detallada y el recibo.',
            '**Si trabajaba:** no importa cuánto tiempo.',
            `**Tope:** valor al ${fechaUy(BPS_SUBSIDIO_VIGENCIA)}.`,
            '**Cesión:** se puede ceder a la empresa fúnebre para que lo cobre ella en forma directa.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Decidí quién figura en la factura',
          text: 'Hacelo antes de pagar. El BPS les paga a los causahabientes con derecho a pensión que se hicieron cargo del sepelio y, si no fueron ellos, a quien acredite haber pagado.',
        },
        {
          type: 'text',
          text: 'Quién lo genera, qué papeles pide y cómo funciona la cesión está explicado en la guía del subsidio.',
        },
      ],
      links: [
        {
          label: 'Subsidio por expensas funerarias del BPS',
          to: '/guias/subsidio-expensas-funerarias-bps-uruguay',
        },
        { label: 'Pensión por sobrevivencia', to: '/pension-por-sobrevivencia-uruguay' },
      ],
    },
    {
      heading: 'Sin cobertura y sin recursos: el sepelio de la Intendencia',
      body: 'Montevideo y Canelones tienen un servicio fúnebre gratuito para ciertos casos, cada uno con sus condiciones. En los demás departamentos no lo verificamos: preguntá en la oficina de necrópolis de la Intendencia antes de contratar.',
      blocks: [
        {
          type: 'text',
          text: `En Montevideo, el velatorio y sepelio sin costo comprende ${lista(MVD_SERVICIO_GRATUITO.incluye)}. Quién puede pedirlo:`,
        },
        {
          type: 'list',
          items: [
            `**Destinatarios:** menores de ${MVD_SERVICIO_GRATUITO.edadMenores} años y adultos que al morir recibían ${lista(MVD_SERVICIO_GRATUITO.prestaciones, 'o')}.`,
            '**Condiciones, según la ficha:** haber fallecido en Montevideo, sin cobertura del BPS ni afiliación a un servicio fúnebre privado.',
            '**Quiénes no:** la ficha dice «Personas trabajadoras en actividad y jubiladas no tienen derecho». Son justamente quienes generan el subsidio del BPS.',
          ],
        },
        { type: 'text', text: 'Cómo se pide en Montevideo y qué más se exonera:' },
        {
          type: 'list',
          items: [
            `**Dónde:** en persona, en las salas velatorias de ${lista(MVD_SERVICIO_GRATUITO.salas)}. Consultas: ${MVD_SERVICIO_GRATUITO.telefono}.`,
            `**Qué llevar:** ${lista(MVD_SERVICIO_GRATUITO.requisitos)}.`,
            '**Trámites posteriores:** el artículo 210.1.3 exonera en esos mismos casos los del Servicio Fúnebre, como la reducción de los restos, salvo la renovación del urnario.',
          ],
        },
        {
          type: 'text',
          text: 'En Canelones, el servicio es para quien fallece con escasos recursos:',
        },
        {
          type: 'list',
          items: [
            '**Qué exonera:** los tributos municipales, la reducción posterior y un ornato simple.',
            '**Qué pide:** constancia de precariedad del Juez de Paz o, los fines de semana y feriados, de la comisaría.',
          ],
        },
      ],
      links: [
        { label: 'Pensión a la vejez', to: '/pension-a-la-vejez-uruguay' },
        { label: 'Asignación familiar', to: '/asignacion-familiar-uruguay' },
      ],
    },
    {
      heading: 'Los trámites y sus plazos',
      body: `Primero va el certificado de defunción y después la inscripción en el Registro Civil, dentro de los ${INSCRIPCION_DIAS_HABILES} días hábiles desde el día siguiente al fallecimiento (${INSCRIPCION_DIAS_HABILES_RURAL} en zonas rurales).`,
      blocks: [
        {
          type: 'steps',
          headings: false,
          steps: [
            {
              title: 'Certificado de defunción',
              text: 'Lo completa el médico en el sistema en línea del MSP. Si murió en su casa y no hay certificado, el Instituto Técnico Forense hace el traslado a la morgue, según la ficha de la Intendencia de Montevideo.',
            },
            {
              title: 'Inscripción',
              text: 'Es sin costo y van dos declarantes mayores de 18 años. Pasado el plazo, es una inscripción tardía.',
            },
            {
              title: 'Partida de defunción',
              text: `La digital no tiene costo. La manuscrita sale ${sepelioPesos(PARTIDA_MANUSCRITA_COMUN)} la común y ${sepelioPesos(PARTIDA_MANUSCRITA_URGENTE)} la urgente.`,
            },
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Sacá la partida al final',
          text: `Para el Registro Civil no vence, pero cada oficina fija su validez. El BPS la pide con ${BPS_PARTIDA_VIGENCIA_DIAS} días: sacala cuando ya tengas los demás papeles del subsidio.`,
        },
        {
          type: 'list',
          items: [
            `**Licencia por duelo:** en la actividad privada te corresponden ${LICENCIA_DUELO.dias} pagos si fallece tu padre, madre, hijo, cónyuge, concubino o hermano.`,
            '**Lo que viene después:** la pensión por sobrevivencia, la sucesión y las deudas del fallecido tienen sus propios trámites. Ninguno arranca solo.',
          ],
        },
      ],
      links: [
        { label: 'Licencia por duelo y otras licencias', to: '/licencias-especiales-uruguay' },
        { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
        { label: '¿Las deudas se heredan?', to: '/guias/las-deudas-se-heredan-uruguay' },
      ],
    },
    {
      heading: 'Lo que esta guía no publica',
      body: 'No publicamos precios de empresas fúnebres ni tarifas de cementerio fuera de Montevideo y Canelones.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Empresas fúnebres:** las que revisamos no publican precios, y un rango sacado de la prensa no sirve para decidir.',
            '**Maldonado:** su digesto no respondió el día de la lectura.',
            '**Demás departamentos:** no los revisamos.',
          ],
        },
        {
          type: 'table',
          caption: 'De cuándo son las cifras',
          headers: [{ title: 'Cifra' }, { title: 'Vigencia' }, { title: 'Cambia' }],
          rows: [
            ['Montevideo, en UI', 'La de la norma', 'No envejece'],
            ['Montevideo, en pesos', `UI del ${uiDelDia}`, 'Con la UI'],
            ['Tasas de Canelones', 'Segundo semestre de 2026', 'Cada semestre'],
            ['Tope del BPS', `Desde el ${fechaUy(BPS_SUBSIDIO_VIGENCIA)}`, 'Cada enero'],
          ],
        },
        {
          type: 'text',
          text: `Todas las fuentes se leyeron el ${fechaUy(SEPELIO_VERIFIED_AT)} y están enlazadas abajo.`,
        },
      ],
    },
  ],
  steps: [
    {
      name: 'Conseguí el certificado de defunción',
      text: 'Lo completa el médico en el sistema en línea del MSP, y es el papel que piden la empresa fúnebre, el cementerio y el Registro Civil.',
    },
    {
      name: 'Averiguá si había cobertura fúnebre',
      text: 'Llamá a la mutualista, a la emergencia móvil y a cualquier asociación o plan del fallecido: si había cobertura, el servicio puede estar pago.',
    },
    {
      name: 'Pedí el presupuesto por escrito y por rubro',
      text: 'Ataúd, sala, traslados, carroza, aviso, trámites y la tasa del cementerio por separado, y decidí antes de pagar quién figura en la factura.',
    },
    {
      name: `Inscribí la defunción en ${INSCRIPCION_DIAS_HABILES} días hábiles`,
      text: `El plazo corre desde el día siguiente al fallecimiento (${INSCRIPCION_DIAS_HABILES_RURAL} días hábiles en zonas rurales) y el trámite no tiene costo.`,
    },
    {
      name: `Pedí el reintegro al BPS en ${BPS_SUBSIDIO_PLAZO_DIAS} días`,
      text: `Si corresponde, con la factura y el recibo: el tope es de ${tope} por todo concepto desde el ${fechaUy(BPS_SUBSIDIO_VIGENCIA)}.`,
    },
  ],
  faqs: SEPELIO_FAQ.map(item => ({ q: item.question, a: item.answer })),
  related: [
    {
      label: 'Subsidio por expensas funerarias',
      to: '/guias/subsidio-expensas-funerarias-bps-uruguay',
    },
    { label: 'Pensión por sobrevivencia', to: '/pension-por-sobrevivencia-uruguay' },
    { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
    { label: '¿Las deudas se heredan?', to: '/guias/las-deudas-se-heredan-uruguay' },
    { label: 'Qué seguros conviene tener', to: '/guias/que-seguros-conviene-tener-uruguay' },
    { label: 'Licencias especiales', to: '/licencias-especiales-uruguay' },
  ],
  sources: SEPELIO_SOURCES.map(source => ({ ...source })),
}
