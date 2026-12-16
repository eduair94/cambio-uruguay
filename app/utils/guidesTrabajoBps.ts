// Siete guías de trabajo y BPS minadas de Reddit: la mutualista al quedarse sin trabajo, el subsidio por
// expensas funerarias, cobrar la jubilación desde el exterior, la canasta de fin de año, cómo pedir un aumento
// y pedir que te despidan, más los casos especiales del aguinaldo. Demanda: hilos 1sjd2oc, 1mdpzgf, 1l75w1d, 1uqxcjs, 1n1w3ld, 10wa2k6, 17b94l8,
// 1kdz5vi, 1qwjr4h, 1fjzlsc y 1pd31ur, más la cola de autocompletado ("bonos fonasa cesante", "servicios
// fúnebres uruguay", "cómo saber si me corresponde canasta bps"). Cifras verificadas el 2026-09-13 contra BPS
// (23321, 4802, 3494, 11428, 12675, 12610, 15767, 23115, 11414, 21733, 23594, 15193, 14980 y la R.D. 18-16/2005),
// MSP (tasas moderadoras 11/2025 y ajuste 07/2026), gub.uy (afiliación a ASSE), MTSS (lineamientos de la 11.ª
// ronda, consultas, despido y preguntas frecuentes), Presidencia (canasta 2025) e IMPO (Ley 18.731 art. 30,
// Ley 10.449 art. 5, Ley 16.045 art. 2, Decretos-Ley 15.180 y 14.407, Decretos 264/025 y 345/023, Acuerdo
// Multilateral del Mercosur y acta del Grupo 10 subgrupo 20 del 19/11/2025).
// 2026-09-22: aguinaldo-casos-especiales-uruguay (IMPO: Ley 12.840, DL 14.525, Decretos 113/026 y 122/026,
// DL 14.407, Ley 19.161, Ley 18.091, Ley 18.572 art. 29, Ley 13.619, Decreto 49/000, Decreto 951/975; BPS 4774,
// 4802, 18239, 4804, 9780, 11439, 16629, 16585, 6596, 21733; MTSS denuncias y FAQ; DGI IRPF 11/06/2026).
// 2026-09-22: me-quede-sin-trabajo-mutualista-fonasa-uruguay REESCRITA conservando el slug (la versión nueva es
// un superconjunto: bonos = Chile, duraciones y topes 2026 del seguro de paro, plazo de 30 días, cuota de 18 a 21,
// tope de ASSE, los dos ajustes de 2026 con Decreto 163/026, sin afiliación voluntaria, la trampa COVID de los
// «3 meses», reafiliación automática, efecto en la devolución). Fuentes: BPS 23321, 4802, 18239, 6486, 10576,
// 24521, 17508; IMPO Ley 18.731 art. 30, Ley 18.211, Decretos 317/025 y 163/026, Ley 20.486; ASSE; MSP ajustes
// 07/2026; MTSS prórrogas; FONASA Chile sólo para desambiguar la consulta.
// 2026-11-08: trabajo-domestico-uruguay. `/cuanto-me-tienen-que-pagar-uruguay` dice en su cuerpo que
// el ámbito doméstico tiene negociación propia y ahí deja al lector; el sitio no tenía ni el laudo del
// Grupo 21, ni el cuadro de aportes, ni los descansos de la Ley 18.065. Cifras y plazos verificados el
// 2026-11-08 contra BPS (comunicado R 14/2026, la guía de afiliación y aportación de junio de 2026, la
// tabla de categorías 24279 y el folleto de derechos 24455), MTSS (gub.uy, trabajo doméstico) e IMPO
// (Ley 18.065, arts. 2 a 11, y Ley 19.690 por el fondo de garantía). Los números viven en
// `utils/domesticWork.ts` y esta guía los compone: no hay un segundo literal que pueda separarse.
// 2026-11-13: cuenta-sueldo-elegir-banco-uruguay. «¿Me pueden obligar a cobrar el sueldo en el banco
// que eligió la empresa?» vivía en UNA tarjeta de `/preguntas-economia-personal` y en ninguna página
// propia; el Decreto 263/015 no se nombraba en ningún otro archivo del sitio, así que los dos plazos
// de diez días hábiles, la excepción por nueva relación laboral y la lista de servicios que la cuenta
// debe dar sin cobrar no estaban publicados. Plazos y mínimos verificados el 2026-11-13 en el texto
// ACTUALIZADO de IMPO (Ley 19.210 arts. 10, 11 y 15; Decreto 263/015 arts. 1, 9, 11, 14, 15, 16 y 23)
// más las dos vías del MTSS para consultar y denunciar. Las cifras viven en `utils/payrollAccount.ts`
// y esta guía las compone.
// 2026-11-21: historia-laboral-bps-uruguay. El sitio tenía las dos mitades de al lado y no el
// medio: `/reconocer-anos-trabajados-uruguay` cubre lo anterior al 1/4/1996 y
// `/denunciar-trabajo-en-negro-uruguay` la relación laboral no declarada, pero NADA hablaba del
// registro en sí —cómo se baja, qué revisar— ni del plazo que lo cierra. Verificado el 2026-11-21
// contra el BPS (fichas 11438 «Constancia de historia laboral nominada», 11439 «Denuncias de
// trabajadores», 19111 el servicio en línea, 20831 los años posteriores a abril de 1996 y 11452 el
// reconocimiento) y el texto vigente de IMPO (Ley 16.713 arts. 87, 89 y 90, el 90 en la redacción
// del art. 226 de la Ley 20.130, y Decreto 228/023 arts. 19 y 20). El dato que ninguna otra página
// publica: la primera puesta de manifiesto es el 31/12/2027 y recién desde ahí corre el año para
// observar. Las fechas, los trámites y las citas viven en `utils/historiaLaboral.ts` y esta guía
// las compone.
import type { Guide } from './guides'
import {
  HILA_CHECKS,
  HILA_DECISION,
  HILA_DISCLOSURE_EVERY_YEARS,
  HILA_FAQ,
  HILA_FIRST_DISCLOSURE,
  HILA_SOURCES,
  HILA_START,
  HILA_VIAS,
} from './historiaLaboral'
import {
  DOMESTIC_WORK_CATEGORIES,
  DOMESTIC_WORK_CONTRIBUTIONS,
  DOMESTIC_WORK_HEALTH_MINIMUM,
  DOMESTIC_WORK_LEGAL_LIMITS,
  DOMESTIC_WORK_SOURCES,
  DOMESTIC_WORK_WAGE_PERIOD,
  domesticWorkCategory,
  formatDomesticWorkUyu as uyu,
} from './domesticWork'
import {
  PAYROLL_ACCOUNT_CHOICE_DAYS,
  PAYROLL_ACCOUNT_DEADLINES,
  PAYROLL_ACCOUNT_FREE_SERVICES,
  PAYROLL_ACCOUNT_NOTICE_DAYS,
  PAYROLL_ACCOUNT_REVIEWED,
  PAYROLL_ACCOUNT_SOURCES,
  PAYROLL_FREE_CARD_REPLACEMENTS,
  PAYROLL_FREE_TRANSFERS,
  PAYROLL_FREE_WITHDRAWALS,
  PAYROLL_NETWORK_MIN_POPULATION,
  PAYROLL_NETWORK_NEARBY_KM,
  payrollFreeTransferCap,
  payrollMiles,
} from './payrollAccount'

/** El mínimo de la categoría, en pesos ya formateados. `'general'` → `'32.051'`. */
const minimo = (slug: 'general' | 'cocina' | 'cuidados') =>
  uyu(domesticWorkCategory(slug)!.monthlyUyu)

/**
 * Una fecha ISO del catálogo de historia laboral, escrita como la lee una persona.
 *
 * Existe para que las dos fechas que sostienen esa guía —el 1.º de abril de 1996 y la primera
 * puesta de manifiesto— se compongan desde `utils/historiaLaboral.ts` en vez de quedar escritas a
 * mano en la prosa, donde podrían separarse de la constante sin que nada avise.
 */
const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const hilaFecha = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return `${day === 1 ? '1.º' : day} de ${MESES_ES[month - 1]} de ${year}`
}

export const trabajoBpsGuides: readonly Guide[] = [
  {
    slug: 'me-quede-sin-trabajo-mutualista-fonasa-uruguay',
    title: 'FONASA sin trabajo: hasta fin de mes (2026)',
    description:
      'Si te despiden, renunciás o termina el seguro de paro, FONASA cubre hasta el último día de ese mes; tus hijos, 12 meses más. Qué opciones quedan en 2026.',
    tag: 'FONASA',
    // 2026-11-23: la segunda tanda del 19/10, publicada cuando cerró la ventana de la fila
    // `fonasa-sin-trabajo-respuesta-en-el-titulo` (22/10). La pregunta del autocompletado
    // «puedo comprar bonos fonasa si estoy cesante» pasa a ser la primera del FAQ, con las
    // palabras con que se busca y la respuesta uruguaya completa (seguro de paro → último día
    // del mes → ASSE o socio individual) antes de la aclaración chilena; el tope de ASSE en UR
    // enlaza al valor del mes. Releídas el 19/10 y otra vez el 23/11/2026, con las mismas cifras:
    // BPS 23321 (15/09/2025), BPS 4802 (actualizada el 28/09/2026), ASSE (62 UR más 2,5 UR por
    // integrante) y el cuadro del MSP de julio de 2026 (cuota de 18 a 21 años, $ 3.513).
    updatedAt: '2026-11-23',
    sections: [
      {
        heading: 'Respuesta corta: hasta el último día del mes',
        body: 'Si te despiden, renunciás o se te termina el seguro de paro, la cobertura de FONASA no se corta ese día ni dura meses: llega hasta el último día del mes en que pasó. El BPS lo contesta con esas palabras en su pregunta frecuente sobre el tema, actualizada el 15 de setiembre de 2025: «Se mantendrá la cobertura Fonasa hasta el último día del mes en el que se produce la finalización del Subsidio por desempleo por despido o la desvinculación laboral». Un cese el 3 de setiembre te deja cubierto hasta el 30 de setiembre; uno el 28, hasta el 30 también. Dos cosas que circulan y no rigen en 2026: los «tres meses más de cobertura para despedidos» fueron el Decreto 217/020, una medida del Fondo Solidario COVID-19 para quienes perdieron FONASA entre el 1.º de agosto y el 31 de octubre de 2020, y los «30 días de gracia para regularizar» los repiten calculadoras y blogs, pero el BPS no los menciona. La única continuidad que sí está en la ley es la de los hijos, más abajo. Lo primero que conviene hacer, entonces, es anotar tu último día de cobertura y adelantar a esa fecha consultas, estudios y recetas.',
      },
      {
        heading: 'En el seguro de paro seguís cubierto, y por eso te descuentan FONASA',
        body: 'Entrar al seguro de paro no te saca del sistema de salud. La página del subsidio por desempleo por despido del BPS lo dice así: «Los trabajadores mantienen el derecho a la cobertura asistencial del Sistema Nacional Integrado de Salud (SNIS) por el período de amparo al subsidio por desempleo, realizando los aportes correspondientes al Fonasa». Del subsidio se descuenta el aporte, igual que del sueldo, y ese aporte es el que sostiene la mutualista. Cuánto dura depende de la causal: por despido o fin de contrato son 6 meses o 72 jornales según el tipo de remuneración, y los mayores de 50 años tienen 6 meses o 54 jornales más; por suspensión son 4 meses o 48 jornales; por reducción de trabajo de 25 % o más, 72 jornales. El plazo importa: el subsidio se pide por los servicios en línea del BPS dentro de los 30 días corridos desde el egreso (causal despido o fin de contrato), y si se pide después se pierde por los meses transcurridos; la caducidad corre desde el último día del mes en que tuviste remuneración. Si la empresa no comunicó el egreso, la reserva de derecho se hace en oficinas del BPS dentro de esos mismos 30 días. Quien agotó el subsidio recién puede volver a cobrarlo 12 meses después de la última prestación. Y las prórrogas no son generales: se otorgan por empresa, por ley (la Ley 20.486 facultó al MTSS a extender hasta el 30 de junio de 2026 el subsidio de los trabajadores de Frigorífico Casa Blanca S.A.) o por resolución del MTSS de 90 días (Res. 194 a 197/026, del 4 de setiembre de 2026).',
        table: {
          headers: ['Causal', 'Cuánto dura', 'Cuánto cobrás (topes 2026, BPS)'],
          rows: [
            [
              'Despido o fin de contrato',
              '6 meses o 72 jornales; mayores de 50 años, 6 meses o 54 jornales más',
              '66 % del promedio de los 6 meses previos el mes 1, y baja a 57 %, 50 %, 45 %, 42 % y 40 %; topes de $ 93.155 (mes 1) a $ 50.802 (mes 6); 20 % más con familiares a cargo',
            ],
            [
              'Suspensión',
              '4 meses o 48 jornales',
              '50 % del promedio de los últimos 6 meses; tope $ 67.754 y mínimo $ 8.467 (enero de 2026)',
            ],
            [
              'Reducción de trabajo (25 % o más)',
              '72 jornales',
              'El cálculo por causal está en la página del seguro de paro del sitio',
            ],
          ],
        },
        links: [
          {
            label: 'Seguro de paro: requisitos, plazos y calculadora',
            to: '/seguro-de-paro-uruguay',
          },
        ],
      },
      {
        heading: 'Hijos: 12 meses más. Pareja: no. De 18 a 21: una cuota',
        body: 'Los menores de 18 años y los mayores con discapacidad que tenías a cargo no pierden FONASA con vos. El artículo 30 de la Ley 18.731 les mantiene el amparo «por un período de doce meses continuos contados a partir del mes siguiente al del cese de la aportación», siempre que el período de aportación «haya sido no menor a un año»; el BPS lo aplica como 12 meses de aportes en los 24 anteriores al cese o al fin del subsidio. El amparo cesa antes si el hijo obtiene cobertura por sí mismo o a través de otro generante, por ejemplo si el otro padre consigue trabajo formal. Lo que la ley no incluye es al cónyuge o concubino a cargo: el capítulo entero se titula «Continuidad del amparo de menores y mayores con discapacidad», y ni el artículo ni la página del BPS nombran a la pareja, así que pierde el amparo junto con vos salvo que lo genere por su cuenta. Un caso aparte son los hijos de 18 a 21 años sin discapacidad: si estaban amparados al cumplir 18, siguen en FONASA pagando una cuota bonificada al prestador más el aporte al Fondo Nacional de Recursos, que se gestiona en la propia mutualista. Según el cuadro de ajustes de precios de salud del MSP de julio de 2026, esa cuota suma $ 3.513 por mes (cápita $ 2.574,62, componente meta $ 316,62 y FNR $ 621,58, que se ajusta en otras fechas). Es la única cuota que un particular le paga al FONASA.',
      },
      {
        heading: '¿Puedo pagar FONASA por mi cuenta? No: estas son las salidas',
        body: 'No existe una afiliación voluntaria al FONASA para quien se quedó sin trabajo. La lista de beneficiarios que publica el BPS (trabajadores con 13 jornales o 1,25 BPC, unipersonales, monotributistas, funcionarios, servicios personales, entre otros) no tiene esa categoría, y los artículos 61 a 71 de la Ley 18.211 tampoco la prevén; lo decimos como ausencia en la norma, no porque haya una frase que lo prohíba. Lo que sí existe son dos puertas. La primera es ASSE: la afiliación es gratuita, sin tickets ni órdenes, si los ingresos del hogar no superan las 62 UR más 2,5 UR por cada integrante del grupo familiar; por encima de eso se paga la Cuota ASSE mensual (Decreto 287/012), y también se paga si ya tenés otra cobertura individual sin derecho a FONASA. La segunda es quedarte en tu mutualista como socio individual, pagando la cuota. Ese precio lo fija cada institución: el Poder Ejecutivo sólo autoriza el aumento máximo, que fue de 2,50 % en enero de 2026 (Decreto 317/025, artículo 5) y de 2,13 % en julio de 2026 (Decreto 163/026, artículo 5); por eso no publicamos un precio de cuota, pedilo por escrito a tu mutualista. Los tickets y órdenes tienen tope de $ 880 por tasa moderadora, y las que ya estaban entre $ 660 y $ 880 sólo pudieron subir 1,60 % en julio. Antes de cambiar, pedí copia de tu historia clínica y las recetas vigentes.',
        table: {
          headers: ['Opción', 'Qué pagás', 'Condición'],
          rows: [
            [
              'ASSE, afiliación gratuita',
              'Nada: sin tickets ni órdenes',
              'Ingresos del hogar de hasta 62 UR más 2,5 UR por integrante',
            ],
            [
              'ASSE, con Cuota ASSE',
              'Una cuota mensual (aumento máximo de 1,00 % en julio de 2026)',
              'Ingresos por encima del tope, o tener otra cobertura individual sin FONASA',
            ],
            [
              'Mutualista, socio individual',
              'La cuota que fija cada institución (aumento máximo de 2,13 % en julio de 2026) más tickets y órdenes con tope de $ 880',
              'Pedir el valor por escrito y avisar por escrito si dejás de ser socio',
            ],
          ],
        },
        links: [
          {
            label: 'Cuánto vale hoy la UR (para el tope de ASSE gratis)',
            to: '/indicadores/unidad-reajustable',
          },
          { label: 'Cambiar de mutualista o pasarte a ASSE', to: '/cambiar-de-mutualista-uruguay' },
          { label: 'Tickets y órdenes: cuánto cuestan', to: '/tickets-mutualistas-uruguay' },
        ],
      },
      {
        heading: '«Bonos de FONASA» es Chile: no busques eso acá',
        body: 'Si llegaste buscando «cuántos días duran los bonos de FONASA» o «comprar bonos de FONASA estando cesante», la respuesta es de otro país. El FONASA de Chile vende Bonos de Atención de Salud en su Modalidad Libre Elección, y su propia página dice que tienen una vigencia de 30 días para usarse y que pueden devolverse hasta 5 años después de emitidos. El FONASA uruguayo, el de la Ley 18.211, no emite bonos: financia la cuota salud que recibe tu prestador, y lo que pagás vos en la mutualista son tasas moderadoras, es decir tickets y órdenes, con un tope de $ 880 por tasa fijado por decreto. Una orden es el copago de alguien que ya está afiliado, así que sin cobertura no hay orden que puedas comprar para atenderte. Primero se resuelve la afiliación, como socio individual o en ASSE, y recién después vienen las órdenes.',
      },
      {
        heading: 'Cuando volvés a trabajar',
        body: 'La cobertura vuelve por donde se fue: el aporte. Sos usuario del Seguro Nacional de Salud cuando cumplís 13 jornadas de trabajo en el mes o cobrás al menos 1,25 BPC, que en 2026 son $ 8.580 (BPC de $ 6.864). La afiliación es automática al último prestador integral en el que estuviste amparado por FONASA; si no hay registro en el BPS ni en el Registro Único de Cobertura de Asistencia Formal del MSP, va a ASSE. Rige desde el día de la afiliación, y en las causales del artículo 2 del Decreto 344/020 podés elegir otro prestador dentro de los 180 días, con efecto desde el primer día del mes siguiente. El hueco entre el último día de cobertura y el primer mes del trabajo nuevo lo cubrís por tu cuenta, como socio individual o en ASSE. Si tus hijos estaban usando los 12 meses del artículo 30, ese amparo termina apenas vuelven a quedar cubiertos por vos.',
      },
      {
        heading: 'Y la devolución FONASA del año en que te quedaste sin trabajo',
        body: 'Cada setiembre el BPS devuelve el excedente de aportes del año anterior, comparado contra un tope que se arma con el costo promedio equivalente de tu cobertura más 25 %. Para quien estuvo parte del año sin trabajo hay una regla que cambia la cuenta: el BPS computa «exclusivamente los meses del ejercicio en los cuales la persona fue beneficiaria», así que el tope de ese año es más chico y la referencia de $ 122.629 de promedio mensual que publica para 2026 no te aplica tal cual. Los meses en el seguro de paro cuentan, porque del subsidio se descuenta FONASA; los meses sin trabajo y sin subsidio no suman tope, pero tampoco aportes. La devolución del ejercicio 2025 se paga desde el 21 de setiembre de 2026 a más de 152.000 personas, por unos 8.676 millones de pesos, con 8 % de retención de IRPF; se consulta en bps.gub.uy, en el 0800 2016 o por WhatsApp al 092 366 272.',
        links: [
          { label: 'Devolución FONASA 2026: cuándo se cobra', to: '/devolucion-fonasa-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Anotá tu último día de cobertura',
        text: 'Es el último día del mes del cese o, si vas al seguro de paro, del mes en que termina el subsidio.',
      },
      {
        name: 'Pedí el seguro de paro dentro de los 30 días',
        text: 'Por los servicios en línea del BPS, dentro de los 30 días corridos desde el egreso; después se pierde por los meses transcurridos.',
      },
      {
        name: 'Revisá a quién tenías a cargo',
        text: 'Los hijos menores siguen 12 meses si aportaste 12 de los últimos 24; la pareja no, y los de 18 a 21 pagan la cuota en el prestador.',
      },
      {
        name: 'Elegí ASSE o la cuota individual',
        text: 'Compará el tope de ASSE gratis (62 UR más 2,5 UR por integrante) con la cuota individual que tu mutualista te pase por escrito.',
      },
    ],
    faqs: [
      {
        q: '¿Puedo comprar bonos FONASA si estoy cesante?',
        a: 'No: en Uruguay el FONASA no vende bonos ni admite la afiliación voluntaria de desempleados —no hay ninguna categoría así en la lista de beneficiarios del BPS ni en la Ley 18.211—. Lo que tenés depende de dónde estés parado. Si cobrás el seguro de paro, seguís con FONASA, porque del subsidio se descuenta el aporte. Si no, la cobertura llega hasta el último día del mes en que te desvinculaste o en que terminó el subsidio, según la pregunta frecuente del BPS actualizada el 15 de setiembre de 2025. Después, las salidas son ASSE —gratis si los ingresos del hogar no superan 62 UR más 2,5 UR por integrante, o pagando la Cuota ASSE— o quedarte en tu mutualista como socio individual. La única cuota que un particular le paga al FONASA es la de los hijos de 18 a 21 años, $ 3.513 por mes desde julio de 2026 según el cuadro del MSP. Los «bonos» de esa búsqueda son los Bonos de Atención de Salud del FONASA de Chile, que es otro sistema.',
      },
      {
        q: '¿Cuántos días duran los bonos de FONASA?',
        a: 'Esa pregunta es del FONASA de Chile: sus Bonos de Atención de Salud duran 30 días desde que se compran, según fonasa.gob.cl. En Uruguay el FONASA no emite bonos; lo que se paga en la mutualista son tickets y órdenes, con un tope de $ 880 por tasa moderadora fijado por decreto.',
      },
      {
        q: 'Me quedé sin trabajo: ¿hasta cuándo me cubre FONASA?',
        a: 'Hasta el último día del mes en que te desvinculaste, por despido o renuncia, o en que terminó tu subsidio por desempleo, según la pregunta frecuente del BPS actualizada el 15 de setiembre de 2025. No hay meses ni días de gracia adicionales en 2026: los tres meses extra fueron una medida COVID de 2020.',
      },
      {
        q: '¿Estando en seguro de paro sigo teniendo FONASA?',
        a: 'Sí. Mientras dura el subsidio mantenés la cobertura del SNIS y del propio subsidio se descuentan los aportes al FONASA. Por despido son 6 meses o 72 jornales, y los mayores de 50 años tienen hasta 6 meses más; por suspensión, 4 meses o 48 jornales. Pedilo dentro de los 30 días corridos desde el egreso.',
      },
      {
        q: '¿Qué pasa con mis hijos y mi pareja cuando pierdo FONASA?',
        a: 'Tus hijos menores de 18, o mayores con discapacidad, conservan FONASA 12 meses más contados desde el mes siguiente al cese, si aportaste al menos 12 meses en los 24 anteriores (Ley 18.731, artículo 30, aplicado por el BPS). El cónyuge o concubino a cargo no tiene esa extensión: la ley sólo la prevé para menores y personas con discapacidad.',
      },
    ],
    related: [
      { label: 'Seguro de paro en Uruguay', to: '/seguro-de-paro-uruguay' },
      { label: 'Devolución FONASA 2026', to: '/devolucion-fonasa-uruguay' },
      { label: 'Cambiar de mutualista', to: '/cambiar-de-mutualista-uruguay' },
      { label: 'Tickets y órdenes de la mutualista', to: '/tickets-mutualistas-uruguay' },
      { label: 'Indemnización por despido', to: '/indemnizacion-por-despido-uruguay' },
      { label: 'Renunciar al trabajo: qué cobrás', to: '/renunciar-al-trabajo-uruguay' },
    ],
    sources: [
      {
        label:
          'Luego de finalizado el subsidio por desempleo, de ser despedido o renunciar, ¿por cuánto tiempo tendré cobertura Fonasa? — «hasta el último día del mes» (actualizado el 15/09/2025, releído el 23/11/2026)',
        url: 'https://www.bps.gub.uy/23321/luego-de-finalizado-mi-subsidio-por-desempleo-por-despido-de-ser-despedido_a-o-renunciar-por-cuanto-tiempo-tendre-cobertura-fonasa.html',
        publisher: 'BPS',
      },
      {
        label:
          'Subsidio por desempleo por despido — cobertura del SNIS durante el amparo, duración, plazo de 30 días, topes 2026 (actualizado el 28/09/2026, releído el 23/11/2026 con las mismas cifras)',
        url: 'https://www.bps.gub.uy/4802/subsidio-por-desempleo-por-despido.html',
        publisher: 'BPS',
      },
      {
        label:
          'Subsidio por desempleo por suspensión — 4 meses o 48 jornales; reducción 72 jornales; tope $ 67.754 y mínimo $ 8.467 (enero de 2026)',
        url: 'https://www.bps.gub.uy/18239/subsidio-por-desempleo-por-suspension.html',
        publisher: 'BPS',
      },
      {
        label:
          'Afiliación mutual trabajadores — beneficiarios, 13 jornales o 1,25 BPC ($ 8.580), afiliación automática al último prestador, 12 meses más para los hijos, cuota de 18 a 21 (actualizado el 11/06/2026)',
        url: 'https://www.bps.gub.uy/6486/afiliacion-mutual-trabajadores.html',
        publisher: 'BPS',
      },
      {
        label:
          'Ley 18.731, artículo 30 — continuidad del amparo de menores y mayores con discapacidad: doce meses continuos desde el mes siguiente al cese',
        url: 'https://www.impo.com.uy/bases/leyes/18731-2011/30',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.211 — artículo 62 (usuarios del Seguro Nacional de Salud) y artículos 61 a 71 (beneficiarios)',
        url: 'https://www.impo.com.uy/bases/leyes/18211-2007',
        publisher: 'IMPO',
      },
      {
        label:
          'Afiliación a ASSE — gratuita, Fonasa o con Cuota ASSE (Decreto 287/012) (actualizado el 09/04/2026)',
        url: 'https://www.gub.uy/tramites/afiliacion-asse',
        publisher: 'ASSE / gub.uy',
      },
      {
        label:
          'Trámites afiliatorios — tope de ingresos para la afiliación gratuita: 62 UR más 2,5 UR por integrante',
        url: 'https://www.asse.com.uy/contenido/Tramites-afiliatorios-14545',
        publisher: 'ASSE',
      },
      {
        label:
          'Decreto 317/025 — ajuste de enero de 2026: cuotas individuales hasta 2,50 % (art. 5), tope de $ 880 por tasa moderadora (art. 8), CPE $ 6.693 (art. 18)',
        url: 'https://www.impo.com.uy/bases/decretos/317-2025',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 163/026 — ajuste de julio de 2026: cuotas individuales hasta 2,13 % (art. 5), tope de $ 880 y 1,60 % para la banda $ 660–880 (art. 8), CPE $ 6.858 (art. 11), ASSE hasta 1,00 % (art. 12)',
        url: 'https://www.impo.com.uy/bases/decretos/163-2026',
        publisher: 'IMPO',
      },
      {
        label:
          'Ajustes de precios de salud – julio 2026 — cuota FONASA de 18 a 21 años ($ 3.513), tope de tasas moderadoras, CPE (publicado el 21/07/2026)',
        url: 'https://www.gub.uy/ministerio-salud-publica/sites/ministerio-salud-publica/files/2026-07/ajustes-precios-salud-julio-2026.pdf',
        publisher: 'MSP',
      },
      {
        label:
          'Cálculo de la devolución Fonasa — sólo los meses en que la persona fue beneficiaria; retención de IRPF de 8 %',
        url: 'https://www.bps.gub.uy/10576/calculo-de-la-devolucion-fonasa.html',
        publisher: 'BPS',
      },
      {
        label:
          'Devolución Fonasa — el pago del ejercicio 2025 comienza el 21 de setiembre de 2026: más de 152.000 personas, unos 8.676 millones (3/9/2026)',
        url: 'https://www.bps.gub.uy/24521/devolucion-fonasa.html',
        publisher: 'BPS',
      },
      {
        label:
          'Extensión de cobertura de salud para trabajadores despedidos o con cese de actividades — la medida de tres meses del 1/8 al 31/10/2020 (Decreto 217/020, Fondo Solidario COVID-19)',
        url: 'https://www.bps.gub.uy/17508/extension-de-cobertura-de-salud-para-trabajadores-despedidos-o-con-cese-de-actividades.html',
        publisher: 'BPS',
      },
      {
        label:
          'Ley 20.486 — el MTSS puede extender hasta el 30/6/2026 el subsidio de los trabajadores de Frigorífico Casa Blanca S.A. (prórroga por empresa)',
        url: 'https://www.impo.com.uy/bases/leyes/20486-2026',
        publisher: 'IMPO',
      },
      {
        label:
          'Prórrogas del subsidio por desempleo — resoluciones por empresa y por 90 días (4/9/2026)',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/tematica/prorrogas',
        publisher: 'MTSS',
      },
      {
        label:
          'Bonos Fonasa: qué son y cómo utilizarlos — «vigencia de 30 días» (fuente extranjera, sólo para aclarar el significado de la consulta)',
        url: 'https://www.fonasa.gob.cl/modalidades-de-atencion/red-de-prestadores-en-convenio/bonos-fonasa/',
        publisher: 'FONASA Chile',
      },
    ],
  },
  {
    slug: 'subsidio-expensas-funerarias-bps-uruguay',
    title: 'El BPS le reintegra el sepelio a quien pagó',
    description:
      'Hasta $ 44.716 por todo concepto desde enero de 2026, con factura y recibo de quien pagó. Plazo: 180 días. Con servicio fúnebre, sólo los complementarios.',
    tag: 'SEPELIO',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿El BPS paga el sepelio? Qué es el subsidio y cuánto es en 2026',
        body: 'Sí, dentro de un tope y para ciertos fallecidos. El subsidio por expensas funerarias es una prestación económica que el BPS paga por única vez para cubrir los gastos fúnebres de un trabajador o jubilado que no tenía un servicio fúnebre contratado. Tiene dos piezas: las expensas funerarias propiamente dichas y los gastos complementarios, que el BPS define como "sala velatoria, traslado del cuerpo a cementerio municipal y tasa de inhumación". El tope por todo concepto es de $ 44.716 con vigencia desde el 1 de enero de 2026, contra $ 42.197 en 2025. Dentro de ese total, los gastos complementarios tienen su propio techo de $ 22.358, y si lo único que se pagó fue la sala velatoria, el tope es de $ 8.304. No es una suma que se deposita sola: el trámite pide la factura detallada y el recibo del sepelio, porque lo que se reconoce es el gasto acreditado, con esos topes como máximo.',
        table: {
          headers: ['Concepto', 'Tope desde el 01/01/2026', 'Tope desde el 01/01/2025'],
          rows: [
            [
              'Expensas funerarias y gastos complementarios, por todo concepto',
              '$ 44.716',
              '$ 42.197',
            ],
            ['Sólo gastos complementarios', '$ 22.358', '$ 21.099'],
            ['Sólo sala velatoria', '$ 8.304', 'No figura en la ficha'],
          ],
        },
      },
      {
        heading: '¿Quién tiene que haber fallecido para que corresponda?',
        body: 'No es un beneficio para cualquier fallecimiento: lo genera la persona fallecida por su vínculo con el BPS, y la ficha oficial enumera los casos. Lo generan las personas jubiladas y las que estaban en actividad, "sin importar el período trabajado". También las que estaban cobrando subsidio por desempleo o por enfermedad. Lo generan los desocupados, cuando el cese en la actividad, en el seguro de paro o en el subsidio por enfermedad ocurrió dentro de los 12 meses anteriores al fallecimiento. Y lo generan los desvinculados, cuando ese cese fue antes de esos 12 meses, pero en ese caso se exige un mínimo de 10 años de servicios. Las personas declaradas ausentes por la Justicia también están incluidas. La diferencia entre desocupado y desvinculado es la que conviene mirar con cuidado cuando fallece una persona mayor que dejó de trabajar hace tiempo sin jubilarse: si el último cese fue hace más de un año, lo que decide es si llegó a los diez años de servicios.',
      },
      {
        heading: '¿Quién lo cobra? El que pagó el sepelio',
        body: 'El BPS no le paga a la familia por ser familia: le paga a quien se hizo cargo del gasto. La ficha lo ordena así: pueden cobrarlo "los causahabientes con derecho a pensión, siempre que se hayan hecho cargo del sepelio", y si no fueron ellos, se abona a la persona que acredite haber pagado los costos, aunque sea un tercero. La consecuencia práctica es que lo que se prueba es el pago, así que conviene que la factura y el recibo identifiquen claramente a quien pagó, y decidirlo antes de pagar. La otra opción, que alivia el momento más duro, es la cesión. La ficha dice: "Podrá realizarse una cesión de derechos al representante de la empresa fúnebre ante BPS a efectos de que este lo haga efectivo en forma directa". Con la cesión, es la empresa la que gestiona el cobro ante el BPS. Antes de firmar, preguntale si trabaja así y pedile por escrito qué parte del servicio queda cubierta por el subsidio y qué parte pagás vos.',
      },
      {
        heading: 'Si tenía servicio fúnebre en la mutualista o en una cooperativa',
        body: 'Este es el punto que más cambia el resultado. Si el fallecido tenía una cobertura que paga el sepelio, el BPS no genera el subsidio por expensas funerarias. Lo que sí puede reintegrar, a quien acredite haberlos pagado, son los gastos complementarios que esa cobertura no incluía: la sala velatoria, el traslado a un cementerio municipal y la tasa de inhumación, con el tope de $ 22.358 vigente desde enero de 2026. Por eso, entre los papeles, el BPS pide un "negativo" de cobertura fúnebre de los lugares donde suele estar, como el prestador de salud, cooperativas o ANDA, y, para los complementarios, el detalle de los rubros que cubría el régimen al que estaba afiliado. Dos precisiones de la ficha. El traslado del cuerpo no se paga cuando el sepelio se hace en un cementerio privado. Y la cobertura del servicio de Tutela Social, que depende del Ministerio de Defensa Nacional, no excluye el subsidio: según el BPS, esa cobertura paga lo que supere el tope que abona el organismo.',
      },
      {
        heading: 'Los papeles que te van a pedir',
        body: 'Conviene juntarlos desde el primer día, porque uno de ellos vence rápido. La ficha del trámite pide la cédula de identidad vigente del fallecido y de quien solicita; la partida de defunción, que tiene una validez de 30 días; la factura detallada y el recibo de pago del sepelio; una declaración de la empresa fúnebre de que el fallecido no estaba afiliado a un sistema de pago previo; y el negativo de cobertura fúnebre del prestador de salud, cooperativas, ANDA y similares. Si lo que se reclama son sólo gastos complementarios, se agrega el detalle de los rubros que cubría el régimen al que estaba afiliado. El trámite se hace en las sucursales del BPS, de lunes a viernes de 9:15 a 16:00, y la ficha habilita además una casilla de correo electrónico para quienes lo gestionan desde el interior. Si algún papel tarda, no esperes a tenerlo todo para averiguar, porque el plazo corre igual.',
      },
      {
        heading: 'El plazo: 180 días desde el día siguiente al fallecimiento',
        body: 'La regla está escrita sin margen: "El plazo de presentación es de 180 días desde el día siguiente al fallecimiento del causante". En medio de un duelo ese plazo se va sin que nadie lo note, sobre todo cuando el sepelio lo pagó un familiar y otro se ocupa de la sucesión, la pensión o las cuentas del fallecido. Por eso conviene que la persona que pagó el servicio sea la que se ocupe de este trámite y que lo inicie apenas tenga la factura y el recibo. Y si hay alguien con derecho a pensión por sobrevivencia, tené presente que son dos cosas distintas: el subsidio por expensas funerarias reintegra un gasto puntual del sepelio, mientras que la pensión es otra prestación del BPS, con su propio trámite, que no se pide con este formulario. Hacer uno no inicia el otro, así que conviene anotar los dos en la misma lista de pendientes.',
      },
      {
        heading: 'Antes de contratar el servicio fúnebre',
        body: 'Estas decisiones se toman con la urgencia encima, que es justo cuando se firma lo que después no se puede cambiar. Tres preguntas ahorran problemas. La primera, si el fallecido tenía cobertura: una llamada a su mutualista y a cualquier cooperativa o servicio del que fuera socio define si vas a pedir el subsidio completo o sólo los gastos complementarios. La segunda, cómo trabaja la empresa con el subsidio: si acepta la cesión de derechos ante el BPS, pedí que el presupuesto separe lo que entra en los topes de 2026 de lo que pagás aparte. La tercera, dónde va a ser la inhumación, porque el traslado a un cementerio privado no lo reintegra el BPS. Y guardá todo con fecha: la factura detallada, el recibo y la partida de defunción, que para este trámite sólo vale 30 días. Con esos tres datos resueltos, el subsidio deja de ser una sorpresa y pasa a ser una cuenta que podés hacer antes de firmar.',
      },
    ],
    steps: [
      {
        name: 'Averiguá si había cobertura fúnebre',
        text: 'Consultá en la mutualista y en cooperativas o servicios del fallecido: si había cobertura, sólo se reintegran los gastos complementarios.',
      },
      {
        name: 'Pedí factura detallada y recibo',
        text: 'Son la prueba del gasto y de quién lo pagó, y el BPS paga a quien acredita haberse hecho cargo del sepelio.',
      },
      {
        name: 'Sacá la partida de defunción a tiempo',
        text: 'El trámite la pide con una validez de 30 días, así que conviene sacarla cuando ya tenés el resto de los papeles.',
      },
      {
        name: 'Presentate dentro de los 180 días',
        text: 'El plazo corre desde el día siguiente al fallecimiento y el trámite se hace en las sucursales del BPS.',
      },
      {
        name: 'O cedé el derecho a la empresa fúnebre',
        text: 'La cesión de derechos ante el BPS permite que la empresa lo cobre en forma directa.',
      },
    ],
    faqs: [
      {
        q: '¿El BPS paga el velorio?',
        a: 'Reintegra los gastos del sepelio, incluida la sala velatoria, si el fallecido era jubilado, trabajador en actividad, subsidiado, desocupado dentro de los 12 meses previos o desvinculado con al menos 10 años de servicios. Desde el 1 de enero de 2026 el tope es de $ 44.716 por todo concepto, de $ 22.358 para gastos complementarios y de $ 8.304 si sólo se pagó la sala velatoria.',
      },
      {
        q: '¿Cuánto tiempo tengo para pedir el subsidio por expensas funerarias?',
        a: 'El BPS fija un plazo de presentación de 180 días desde el día siguiente al fallecimiento. Conviene iniciarlo apenas tengas la factura y el recibo del sepelio.',
      },
      {
        q: 'Si tenía servicio fúnebre en la mutualista, ¿cobro algo?',
        a: 'El subsidio no se genera, pero se pueden reintegrar a quien los pagó los gastos complementarios que ese servicio no cubría, como la sala velatoria, el traslado a un cementerio municipal o la tasa de inhumación, con un tope de $ 22.358 desde enero de 2026.',
      },
      {
        q: '¿Lo puede cobrar directamente la empresa fúnebre?',
        a: 'Sí, mediante una cesión de derechos ante el BPS a favor del representante de la empresa fúnebre, para que lo haga efectivo en forma directa.',
      },
      {
        q: 'Mi padre no trabajaba hace años y no estaba jubilado, ¿corresponde?',
        a: 'Si el cese fue dentro de los 12 meses anteriores al fallecimiento, sí, como desocupado. Si fue antes, el BPS lo trata como desvinculado y exige un mínimo de 10 años de servicios.',
      },
      {
        q: 'Lo pagó un vecino, ¿quién lo cobra?',
        a: 'Primero corresponde a los causahabientes con derecho a pensión que se hayan hecho cargo del sepelio. Si no fueron ellos, el BPS lo abona a la persona que acredite haber pagado los gastos.',
      },
    ],
    related: [
      { label: 'Cómo funciona una sucesión', to: '/guias/como-funciona-una-sucesion-uruguay' },
      { label: '¿Las deudas se heredan?', to: '/guias/las-deudas-se-heredan-uruguay' },
      { label: 'Qué seguros conviene tener', to: '/guias/que-seguros-conviene-tener-uruguay' },
    ],
    sources: [
      {
        label:
          'Subsidio por expensas funerarias y gastos complementarios — quiénes generan el derecho, quién lo cobra y la cesión a la empresa fúnebre, "El plazo de presentación es de 180 días desde el día siguiente al fallecimiento del causante", topes desde el 01/01/2026 de $ 44.716 por todo concepto, $ 22.358 de gastos complementarios y $ 8.304 sólo sala velatoria ($ 42.197 y $ 21.099 en 2025), cementerios privados y Tutela Social (actualizado el 09/02/2026)',
        url: 'https://www.bps.gub.uy/3494/subsidio-por-expensas-funerarias-y-gastos-complementarios.html',
        publisher: 'BPS',
      },
      {
        label:
          'Trámite del subsidio por expensas funerarias — cédulas vigentes, partida de defunción con validez de 30 días, factura detallada y recibo, declaración de la empresa fúnebre y negativo de cobertura fúnebre; si había cobertura "no se generará el subsidio", aunque pueden reintegrarse gastos complementarios (actualizado el 29/12/2025)',
        url: 'https://www.bps.gub.uy/11428/',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'cobrar-jubilacion-uruguaya-desde-el-exterior',
    title: 'La jubilación del BPS se gira al exterior',
    description:
      'El giro sale del 5.º día hábil en la moneda del país y el BROU descuenta US$ 8. La fe de vida vale 90 días con biometría. La pensión a la vejez no se gira.',
    tag: 'JUBILACIÓN',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: '¿Me puedo jubilar en Uruguay viviendo afuera?',
        body: 'Sí, y la puerta de entrada depende de una sola pregunta: ¿necesitás sumar años trabajados en el país donde vivís? El BPS lo resuelve en dos caminos. Si vivís en un país con convenio de seguridad social con Uruguay y querés que te computen los períodos de allá, te dirigís "al organismo de seguridad social de su país de residencia" para ampararte al convenio, y es ese organismo el que le remite la solicitud al BPS. Si vivís en un país sin convenio, o te alcanzan los años trabajados en Uruguay y no necesitás computar nada de afuera, podés pedirla directamente en las oficinas del BPS o a través de un apoderado. Desde el exterior el BPS atiende en el +598 1997 0000, de lunes a viernes de 8 a 18. Esta guía cubre el BPS: si tus años están en otra caja uruguaya, como la policial, la militar o la de profesionales, el trámite se hace con esa caja.',
      },
      {
        heading: '¿Con qué países tiene convenio Uruguay?',
        body: 'La lista la mantiene el BPS y conviene mirarla antes de iniciar nada, porque define el camino. En la versión actualizada en setiembre de 2026 figuran convenios bilaterales con España, Italia, Francia, Alemania, Estados Unidos, Canadá, Chile e Israel, entre otros, y dos convenios multilaterales: el del Mercosur, que alcanza a Argentina, Brasil y Paraguay, y el Convenio Multilateral Iberoamericano de Seguridad Social, que es por donde entra, por ejemplo, Perú. Según el BPS, estos acuerdos permiten la "acumulación de períodos de servicio en ambos países", el traslado temporal de trabajadores y el "pago de jubilaciones y pensiones en el exterior sin quitas ni retenciones". Cada convenio tiene su propio texto y sus propias reglas, así que la lista te dice si hay convenio, no cómo se aplica en tu caso. Si tu país no figura, los años de allá no se suman a los de acá, pero lo que generaste en Uruguay se sigue pudiendo pedir y cobrar desde afuera.',
      },
      {
        heading: 'Cómo se suman los años: cada país paga su parte',
        body: 'Una confusión frecuente es creer que el convenio hace que Uruguay te pague una jubilación entera por años trabajados afuera. No funciona así. El Acuerdo Multilateral de Seguridad Social del Mercosur lo muestra en su artículo 7: "Los períodos de seguro o cotización cumplidos en los territorios de los Estados Partes serán considerados, para la concesión de las prestaciones por vejez, edad avanzada, invalidez o muerte", y agrega que su reglamento "establecerá también los mecanismos de pago a prorrata de las prestaciones". Dicho en criollo: los años de los dos países se suman para ver si llegás al requisito, y después cada país paga la parte proporcional a lo que aportaste en él. El resultado, en el caso del Mercosur, son dos prestaciones, una de cada país, cada una calculada en proporción a tus años allí. Antes de decidir cuándo pedirla, revisá tu historia laboral en los dos países, porque un período que no figura registrado es un período que no se suma.',
      },
      {
        heading: 'Cómo te llega la plata: el giro al exterior',
        body: 'Una vez otorgada, la jubilación del BPS se puede cobrar donde vivas. El BPS envía por giro al exterior sus prestaciones y también las rentas permanentes del BSE, de las AFAP y por accidentes de trabajo, y lo hace "a partir del 5to día hábil de cada mes en la moneda del país de residencia". Sobre el costo, la ficha dice dos cosas que conviene leer juntas: el BPS no cobra comisión por realizar el giro, pero el BROU aplica un descuento por comisión de US$ 8, cualquiera sea el destino, según la ficha actualizada el 2 de setiembre de 2025. Para cobrar en un banco del resto del mundo tenés que darle al BPS el código IBAN de tu cuenta y el código SWIFT del banco pagador. Argentina tiene un circuito propio: el titular necesita DNI argentino y cobra con una tarjeta Banelco que se retira en la sucursal del BROU en Buenos Aires. Si cambiás de banco o de país, esos datos se actualizan con el BPS antes del siguiente giro.',
      },
      {
        heading: 'Lo que no viaja: pensión a la vejez, invalidez y prestaciones de activos',
        body: 'No todo lo que paga el BPS se puede girar. La ficha de giros al exterior excluye expresamente la pensión a la vejez, la pensión por invalidez y las prestaciones de activos. Si alguna de esas es tu caso, o si en tu familia hay alguien que cobra una de ellas y se quiere mudar, conviene resolverlo con el BPS antes del viaje, cuando todavía podés hacer el trámite en una oficina: el giro no la va a incluir. Para las prestaciones que sí se giran, como la jubilación, la condición que acompaña al cobro es otra: demostrar que seguís vivo. El BPS vincula el giro con el trámite de fe de vida y con la denuncia de fallecimiento, que es la otra punta del mismo control. En la práctica, eso significa que el giro no se sostiene solo: depende de que la fe de vida esté vigente, y esa vigencia depende de la modalidad con que la acreditaste, que es lo que se ve en la sección siguiente.',
      },
      {
        heading: 'La fe de vida: cada cuánto hay que renovarla',
        body: 'Quien vive afuera y cobra del BPS tiene que acreditar periódicamente que está vivo, y desde el 1 de julio de 2025 los plazos cambiaron. El BPS publicó las nuevas vigencias para uruguayos residentes en el exterior que cobran prestaciones: con biometría, es decir con reconocimiento facial, la fe de vida vale 90 días, cuando antes valía 30; con documentación física vale 60 días, cuando antes valía 90; y el trámite presencial se mantiene en 90 días. La forma práctica de leerlo es que cada modalidad es un reloj distinto, y lo que tenés que anotar es la fecha de tu última acreditación más el plazo de la modalidad que usaste. La documentación física es la que más rápido vence, así que si dependés de un certificado en papel, pedí el turno con margen y no esperes a la última semana. Anotalo en el mismo calendario donde tenés el día de cobro, y no dejes que la fe de vida venza.',
      },
      {
        heading: 'Un apoderado en Uruguay: cómo tiene que venir la carta poder',
        body: 'Para pedir la jubilación sin viajar, o para que alguien de confianza haga gestiones acá, el camino es un apoderado, y lo que más traba el trámite es la forma de la carta poder. El BPS lo pide así: "si el titular se encuentra en el extranjero, la carta poder debe estar apostillada o visada (180 días de vigencia)". Si el documento no tiene apostilla, necesita la visación del consulado en el país donde se firmó y después la legalización en Uruguay ante el Ministerio de Relaciones Exteriores. Si está redactado en otro idioma, tiene que traducirlo un traductor público. El poder puede incluir el cobro de los haberes, aunque si cobrás por banco la ficha te manda a arreglar eso directamente con el banco. Un poder general de administración y disposición, en cambio, tiene que protocolizarse ante escribano uruguayo antes de presentarlo en el BPS, y ahí la vigencia es de 30 días desde la protocolización. Por eso conviene firmar el poder cerca del momento en que se va a usar.',
      },
    ],
    steps: [
      {
        name: 'Mirá si tu país tiene convenio',
        text: 'La lista del BPS define si iniciás en el organismo de tu país de residencia o directamente en el BPS.',
      },
      {
        name: 'Iniciá por la puerta que corresponde',
        text: 'Con convenio y años de afuera, en el organismo de seguridad social donde vivís; sin convenio, en el BPS o por apoderado.',
      },
      {
        name: 'Prepará la carta poder si vas a usar apoderado',
        text: 'Apostillada o visada, con 180 días de vigencia, y traducida por traductor público si está en otro idioma.',
      },
      {
        name: 'Dale al BPS los datos bancarios',
        text: 'Código IBAN y SWIFT para el resto del mundo; en Argentina, DNI argentino y cobro con Banelco en el BROU de Buenos Aires.',
      },
      {
        name: 'Agendá la fe de vida',
        text: 'Desde julio de 2025 vale 90 días por biometría o presencial y 60 días con documentación física.',
      },
    ],
    faqs: [
      {
        q: '¿Cómo se hace para jubilarse viviendo fuera del país?',
        a: 'Si vivís en un país con convenio y necesitás sumar años de allá, iniciás en el organismo de seguridad social de tu país de residencia, que remite la solicitud al BPS. Si no hay convenio o no necesitás computar años de afuera, la pedís directamente en el BPS o por medio de un apoderado.',
      },
      {
        q: 'Trabajé en España y en Uruguay, ¿se suman los años?',
        a: 'España figura entre los países con convenio bilateral que publica el BPS, y los convenios permiten la acumulación de períodos de servicio en ambos países. La solicitud se inicia en el organismo de seguridad social del país donde vivís.',
      },
      {
        q: '¿Pierdo la jubilación si me voy a vivir afuera?',
        a: 'No. El BPS gira sus prestaciones al exterior a partir del quinto día hábil de cada mes, en la moneda del país de residencia. Las excepciones que publica son la pensión a la vejez, la pensión por invalidez y las prestaciones de activos.',
      },
      {
        q: '¿Cada cuánto tengo que hacer la fe de vida?',
        a: 'Desde el 1 de julio de 2025, la acreditación por biometría vale 90 días, la hecha con documentación física 60 días y la presencial 90 días.',
      },
      {
        q: '¿Me cobran comisión por cobrar la jubilación afuera?',
        a: 'El BPS no cobra comisión por el giro, pero su ficha, actualizada el 2 de setiembre de 2025, advierte que el BROU descuenta US$ 8 de comisión, cualquiera sea el destino.',
      },
      {
        q: 'Vivo en Argentina, ¿cómo cobro?',
        a: 'El titular necesita DNI argentino y cobra con una tarjeta Banelco que se retira en la sucursal del BROU en Buenos Aires.',
      },
      {
        q: '¿Puede cobrarla un familiar en Uruguay?',
        a: 'Sí, con una carta poder que incluya el cobro de haberes. Si la firmás en el exterior, tiene que estar apostillada o visada, con 180 días de vigencia, y traducida por traductor público si está en otro idioma.',
      },
    ],
    related: [
      { label: '¿Cuándo me puedo jubilar?', to: '/cuando-me-puedo-jubilar-uruguay' },
      {
        label: 'Jubilación y AFAP: cómo funciona',
        to: '/guias/jubilacion-y-afap-como-funciona-uruguay',
      },
      {
        label: 'Enviar y recibir dinero del exterior',
        to: '/guias/enviar-recibir-dinero-exterior',
      },
      { label: 'Canasta de fin de año del BPS', to: '/guias/canasta-fin-de-ano-bps-uruguay' },
    ],
    sources: [
      {
        label:
          '¿Cómo solicito una jubilación o pensión desde el exterior? — con convenio, la solicitud va al "organismo de seguridad social de su país de residencia"; sin convenio o sin períodos del exterior, en el BPS o "a través de un apoderado"; teléfono desde el exterior +598 1997 0000, de lunes a viernes de 8 a 18 (actualizado el 27/03/2026)',
        url: 'https://www.bps.gub.uy/12675/como-solicito-una-jubilacion-o-pension-desde-el-exterior.html',
        publisher: 'BPS',
      },
      {
        label:
          'Convenios internacionales — lista de convenios bilaterales y multilaterales (Mercosur e Iberoamericano; Perú figura por el Iberoamericano, no como bilateral) y lo que permiten: "acumulación de períodos de servicio en ambos países" y "pago de jubilaciones y pensiones en el exterior sin quitas ni retenciones" (actualizado el 11/09/2026)',
        url: 'https://www.bps.gub.uy/12610/convenios-internacionales.html',
        publisher: 'BPS',
      },
      {
        label:
          'Acuerdo Multilateral de Seguridad Social del Mercosur, art. 7 — los períodos cumplidos en los Estados Partes "serán considerados, para la concesión de las prestaciones por vejez, edad avanzada, invalidez o muerte", y el reglamento "establecerá también los mecanismos de pago a prorrata de las prestaciones"',
        url: 'https://www.impo.com.uy/bases/leyes-internacional/17207-1999',
        publisher: 'IMPO',
      },
      {
        label:
          'Giros al exterior — envío "a partir del 5to día hábil de cada mes en la moneda del país de residencia", sin comisión del BPS y con un descuento del BROU de US$ 8; IBAN y SWIFT; Argentina con DNI y Banelco; excluye pensión a la vejez, pensión por invalidez y prestaciones de activos (actualizado el 02/09/2025)',
        url: 'https://www.bps.gub.uy/15767/giros-al-exterior.html',
        publisher: 'BPS',
      },
      {
        label:
          'Nuevos plazos para acreditar fe de vida — desde el 1/7/2025, biometría 90 días (antes 30), documentación física 60 días (antes 90) y presencial 90 días',
        url: 'https://www.bps.gub.uy/23115/nuevos-plazos-para-acreditar-fe-de-vida.html',
        publisher: 'BPS',
      },
      {
        label:
          'Poderes y otras representaciones — desde el extranjero "la carta poder debe estar apostillada o visada (180 días de vigencia)", legalización ante el Ministerio de Relaciones Exteriores si no está apostillada, traducción por traductor público, cobro de haberes y 30 días de vigencia del poder general de administración y disposición desde su protocolización ante escribano uruguayo (actualizado el 05/05/2026)',
        url: 'https://www.bps.gub.uy/11414/poderes-y-otras-representaciones.html',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'canasta-fin-de-ano-bps-uruguay',
    title: 'Canasta del BPS 2026: $ 3.293 desde el 2/12',
    description:
      'El BPS paga $ 3.293 desde el miércoles 2 de diciembre, con las pasividades de noviembre, a quien cobra hasta $ 21.888 y no tiene otros ingresos.',
    tag: 'JUBILADOS',
    updatedAt: '2026-11-22',
    sections: [
      {
        heading: 'Qué es la canasta de fin de año y cuánto es en 2026',
        body: 'A pesar del nombre, no es una caja con comida: es plata. El BPS la define como "una partida monetaria que se abona una vez al año a pasivos que reúnen ciertas condiciones". El 18 de noviembre de 2026 anunció la de este año: $ 3.293, que se pagan a partir del miércoles 2 de diciembre, junto con las pasividades de noviembre y por el mismo medio por el que cada beneficiario cobra habitualmente. El propio organismo estima que la van a recibir unas 165.816 personas, por un total de 546 millones de pesos. En 2025 había sido de $ 3.151, pagada también desde el 2 de diciembre. Conviene no confundirla con un aumento: no es una suba de la jubilación ni se repite todos los meses, es un pago único en el año que se agrega a la pasividad de noviembre.',
      },
      {
        heading: 'Cada año se fija de nuevo',
        body: 'Esto es lo que casi nadie aclara y lo que explica por qué la pregunta vuelve cada fin de año. La canasta no está fijada de una vez para siempre: su monto y sus condiciones se definen para cada edición. El Decreto 345/023, de octubre de 2023, la autorizó para 2023 y para 2024; el Decreto 264/025, firmado el 25 de noviembre de 2025, la autorizó para 2025. Para 2026 el BPS publicó el monto y las condiciones el 18 de noviembre, pero ni su anuncio ni su ficha citan un decreto nuevo: la ficha sigue nombrando como normativa los Decretos 345/023 y 264/025, y al 22 de noviembre de 2026 no encontramos en IMPO un decreto de este año. La tabla muestra las cuatro ediciones con su monto oficial.',
        table: {
          headers: ['Año', 'Monto', 'Fuente'],
          rows: [
            ['2023', '$ 2.868', 'Decreto 345/023'],
            ['2024', '$ 2.987', 'Decreto 345/023'],
            ['2025', '$ 3.151', 'Decreto 264/025'],
            ['2026', '$ 3.293', 'Anuncio del BPS del 18/11/2026'],
          ],
        },
      },
      {
        heading: 'El tope: $ 21.888 por mes en 2026',
        body: 'La condición de ingresos no es un número inventado para la ocasión. En 2026 el BPS la fija en ingresos personales de hasta $ 21.888 nominales por mes, equivalentes a 3,1889 BPC, y los evalúa a setiembre. En 2025 el tope era otro: el artículo 2 del Decreto 264/025 alcanzaba a quienes percibían "hasta el monto mínimo vigente de jubilación y pensión" al 31 de octubre de 2025, que el BPS tradujo a $ 20.458 por mes (3,111 BPC). Por eso el número de un año no sirve para decidir si te toca al siguiente. En la práctica la canasta es para quien cobra cerca de la mínima: con una pasividad de $ 22.000, en 2026 quedás afuera. Para los pensionistas por sobrevivencia la vara no es sólo su propia pasividad: el promedio de ingresos de su núcleo familiar tampoco puede pasar de esos 3,1889 BPC.',
      },
      {
        heading: 'Quién queda afuera aunque cobre poco',
        body: 'Cobrar poco no alcanza, porque las exclusiones pesan tanto como el tope. Según la ficha del BPS de 2026, los jubilados y los pensionistas por sobrevivencia no pueden tener otros ingresos de ninguna naturaleza: no importa que el otro ingreso sea chico, alcanza con que exista. Hay una excepción que en 2026 está escrita: los pensionistas por vejez e invalidez sí pueden tener otros ingresos, siempre que la pensión y esos ingresos sumados no pasen de 3,1889 BPC ($ 21.888). Además hay que residir en Uruguay, los pensionistas tienen que tener 65 años o más (el anuncio pide ser mayor de 65 años al 30 de setiembre de 2026) y los jubilados que cobran por acumulación con otras cajas o por un convenio internacional tienen que tener más del 50 % de sus servicios en el BPS. También la reciben los beneficiarios de Asistencia a la Vejez del MIDES que cumplen las condiciones. Si cobrás tu jubilación del BPS viviendo en otro país, esta partida no te alcanza.',
      },
      {
        heading: '¿Hay que anotarse para cobrarla?',
        body: 'En 2026 el BPS no pide ningún trámite: ni su anuncio ni su ficha mencionan una inscripción o una declaración jurada, y el pago llega por el medio de cobro habitual junto con las pasividades de noviembre. En la edición 2025 sí hubo una gestión para un grupo: los pensionistas por sobrevivencia que no la cobraron tenían que presentar una declaración jurada del ingreso promedio de su núcleo familiar, con plazo hasta el 5 de enero de 2026. Si sos pensionista por sobrevivencia y en diciembre no te llega, lo primero es consultar en el BPS si ese mismo camino vuelve a estar abierto este año, porque el organismo no lo publicó para 2026.',
      },
      {
        heading: 'Cómo saber si te corresponde, en cinco preguntas',
        body: 'Con las reglas de 2026 en la mano, la respuesta sale de cinco preguntas que podés contestar con tu recibo de pasividad. ¿Vivís en Uruguay? Si no, no corresponde. ¿Tus ingresos personales llegan como mucho a $ 21.888 nominales por mes? ¿Tenés algún otro ingreso? Si sos jubilado o pensionista por sobrevivencia, cualquier otro ingreso te deja afuera; si tu pensión es por vejez o invalidez, el otro ingreso se suma a la pensión y el total no puede pasar de $ 21.888. Si sos pensionista, ¿tenés 65 años o más? Y si tu jubilación se calculó sumando años de otro país o de otra caja, ¿más de la mitad de tus servicios están en el BPS? Si las cinco respuestas te dan a favor y aun así no la cobraste, lo que corresponde es consultar en el BPS con tu cédula y tu último recibo, porque la liquidación la hace el organismo con sus propios registros y ahí se ve qué dato te dejó afuera.',
      },
      {
        heading: 'No confundirla con la prima por edad',
        body: 'Hay otra prestación del BPS para jubilados de pocos recursos que conviene separar de la canasta, porque tiene otra edad, otro tope y otro trámite. La prima por edad, según el BPS, es para "los jubilados mayores de 70 años de menores recursos", con un tope de ingresos de 3,7006 BPC, medido a enero del año en que se controlan los ingresos, y exige una declaración jurada de los ingresos nominales personales y del núcleo familiar. La canasta, en cambio, se mide contra un tope cercano a la jubilación mínima ($ 21.888 en 2026), no pide una edad mínima a los jubilados y en 2026 no pide ningún trámite. Cumplir las condiciones de una no garantiza la otra: son dos prestaciones distintas, cada una con su propio control. Si tenés más de 70 años y cobrás poco, vale la pena revisar las dos por separado con tu recibo en la mano.',
      },
    ],
    faqs: [
      {
        q: '¿Cómo saber si me corresponde la canasta del BPS?',
        a: 'Con las reglas de 2026: vivir en Uruguay, tener ingresos personales de hasta $ 21.888 nominales por mes, no tener otros ingresos (los pensionistas por vejez e invalidez pueden, si el total no pasa ese tope), tener 65 años o más si sos pensionista y, si tu jubilación suma años de otro país o caja, tener más de la mitad de los servicios en el BPS.',
      },
      {
        q: '¿Cuándo pagan la canasta de fin de año 2026?',
        a: 'A partir del miércoles 2 de diciembre de 2026, junto con las pasividades de noviembre y por el medio de cobro habitual, según el anuncio del BPS del 18 de noviembre.',
      },
      {
        q: '¿De cuánto es la canasta de fin de año?',
        a: 'En 2026 es de $ 3.293. Fue de $ 3.151 en 2025 (Decreto 264/025), de $ 2.987 en 2024 y de $ 2.868 en 2023 (Decreto 345/023).',
      },
      {
        q: '¿Hay que anotarse para cobrar la canasta?',
        a: 'En 2026 no: el BPS no menciona ningún trámite y la paga por el medio de cobro habitual. En 2025 los pensionistas por sobrevivencia que no la cobraron tenían que presentar una declaración jurada hasta el 5 de enero de 2026.',
      },
      {
        q: 'Cobro poco pero tengo otro ingreso, ¿me corresponde?',
        a: 'Si sos jubilado o pensionista por sobrevivencia, no: el BPS exige no tener otros ingresos de ninguna naturaleza. Si tu pensión es por vejez o invalidez, sí puede corresponder, siempre que la pensión y el otro ingreso sumados no pasen de $ 21.888 (3,1889 BPC).',
      },
      {
        q: 'Vivo afuera y cobro la jubilación del BPS, ¿me corresponde?',
        a: 'No. Residir en Uruguay es una de las condiciones de la canasta.',
      },
    ],
    related: [
      { label: '¿Cuándo me puedo jubilar?', to: '/cuando-me-puedo-jubilar-uruguay' },
      {
        label: 'Jubilación y AFAP: cómo funciona',
        to: '/guias/jubilacion-y-afap-como-funciona-uruguay',
      },
      {
        label: 'Cobrar la jubilación desde el exterior',
        to: '/guias/cobrar-jubilacion-uruguaya-desde-el-exterior',
      },
    ],
    sources: [
      {
        label:
          'Partida especial de fin de año para personas jubiladas y pensionistas — $ 3.293 a partir del miércoles 2 de diciembre de 2026 con las pasividades de noviembre, por el medio de cobro habitual; jubilados con pasividades de hasta $ 21.888 nominales y pensionistas mayores de 65 años al 30/09/2026; residir en Uruguay y no percibir otros ingresos; unas 165.816 personas por 546 millones de pesos (18/11/2026)',
        url: 'https://www.bps.gub.uy/24782/partida-especial-de-fin-de-ano-para-personas-jubiladas-y-pensionistas.html',
        publisher: 'BPS',
      },
      {
        label:
          'Canasta de fin de año — "una partida monetaria que se abona una vez al año a pasivos que reúnen ciertas condiciones"; $ 3.293 (valor 2026), ingresos personales menores a $ 21.888 (3,1889 BPC) evaluados a setiembre, residencia en Uruguay, pensionistas de 65 años o más, núcleo familiar de los pensionistas por sobrevivencia, otros ingresos permitidos a pensionistas por vejez e invalidez dentro del tope, más del 50 % de servicios en el BPS; normativa citada: Decretos 345/023 y 264/025 (actualizado el 18/11/2026)',
        url: 'https://www.bps.gub.uy/21733/canasta-de-fin-de-ano.html',
        publisher: 'BPS',
      },
      {
        label:
          'Partida especial de fin de año para jubilados y pensionistas — $ 3.151 a partir del martes 2 de diciembre de 2025 por el medio de pago habitual, tope de $ 20.458 (3,111 BPC) y 165.244 posibles beneficiarios por 520,7 millones de pesos (25/11/2025)',
        url: 'https://www.bps.gub.uy/23594/partida-especial-de-fin-de-ano-para-jubilados-y-pensionistas.html',
        publisher: 'BPS',
      },
      {
        label:
          'Más de 155.000 jubilados y pensionistas de bajos recursos recibirán partida especial de fin de año — deben vivir en Uruguay y no percibir otros ingresos; los pensionistas por sobrevivencia presentan declaración jurada del ingreso promedio del núcleo familiar (26/11/2025)',
        url: 'https://www.gub.uy/presidencia/comunicacion/noticias/155000-jubilados-pensionistas-bajos-recursos-recibiran-partida-especial-fin',
        publisher: 'Presidencia',
      },
      {
        label:
          'Decreto 264/025 (25/11/2025), arts. 1 a 4 — canasta de $ 3.151 en 2025 para quienes perciben "hasta el monto mínimo vigente de jubilación y pensión" al 31/10/2025; excluye a jubilados con "otros ingresos de cualquier cuantía, naturaleza u origen público o privado", no residentes y con menos del 50 % de servicios en el BPS, y a pensionistas con otros ingresos, en hogares cuyo ingreso por integrante supere ese mínimo o menores de 65 años',
        url: 'https://www.impo.com.uy/bases/decretos/264-2025',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 345/023 (26/10/2023) — canasta de fin de año para 2023, de $ 2.868, y para 2024, de $ 2.987',
        url: 'https://www.impo.com.uy/bases/decretos/345-2023',
        publisher: 'IMPO',
      },
      {
        label:
          'Prima por edad — para "los jubilados mayores de 70 años de menores recursos", con ingresos de hasta 3,7006 BPC y declaración jurada de ingresos personales y del núcleo familiar (actualizado el 06/05/2026)',
        url: 'https://www.bps.gub.uy/15193/',
        publisher: 'BPS',
      },
    ],
  },
  {
    slug: 'como-pedir-un-aumento-de-sueldo-uruguay',
    title: 'Aumento de sueldo: primero mirá el laudo',
    description:
      'Primero el laudo: por debajo del mínimo de tu categoría se reclama, no se pide, y el retroactivo corre desde la vigencia del acta. Después, cómo negociar.',
    tag: 'AUMENTO',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Antes de pedir: ¿ya te pagan lo que te corresponde?',
        body: 'Muchas consultas sobre aumentos esconden otra pregunta: si el sueldo actual está bien. En Uruguay hay un piso que no se negocia con tu jefe, se consulta. El artículo 5 de la Ley 10.449 les da a los Consejos de Salarios el cometido de "fijar el monto mínimo de los salarios por categoría laboral" y de actualizar las remuneraciones del sector privado, y sus decisiones rigen una vez registradas y publicadas por el Poder Ejecutivo. Ese mínimo depende del grupo de actividad de la empresa, del subgrupo y de tu categoría, no de lo que aceptaste al firmar. Si cobrás por debajo del laudo de tu categoría, lo que corresponde no es pedir un aumento sino reclamar la diferencia. Para confirmarlo, el Ministerio de Trabajo tiene un servicio de consulta gratuito que responde por web sobre los acuerdos de cada sector, incluidos los aumentos y sus fechas de vigencia. En nuestra página sobre cuánto te tienen que pagar está el método para encontrar tu grupo y tu categoría.',
        links: [
          {
            label: 'Cuánto me tienen que pagar: encontrá tu laudo',
            to: '/cuanto-me-tienen-que-pagar-uruguay',
          },
        ],
      },
      {
        heading: 'El aumento que llega sin pedirlo: la ronda 2025-2027',
        body: 'Además del mínimo, los Consejos de Salarios fijan cuánto sube tu sueldo y cuándo. Para la ronda que empezó en 2025, el Poder Ejecutivo presentó el 3 de julio de 2025 sus lineamientos: convenios a dos años, "aumentos salariales nominales semestrales, correctivos anuales" y tres franjas de salario con ajustes diferenciados, en 185 mesas que alcanzan a unos 745.000 trabajadores privados. Son lineamientos, no el acuerdo de tu sector: cada grupo firma el suyo. Para ver cómo queda escrito sirve un acta real, la del Grupo 10 (comercio en general), subgrupo 20 (barracas de cooperativas de cereales), firmada el 19 de noviembre de 2025. Rige del 1 de julio de 2025 al 30 de junio de 2027, con ajustes el 1 de julio y el 1 de enero, y el porcentaje depende del nivel, medido sobre el sueldo nominal al 30 de junio de 2025 para 44 horas semanales: hasta $ 35.704 es el Nivel I, de $ 35.705 a $ 151.459 el Nivel II y desde $ 151.460 el Nivel III. La tabla muestra sus cuatro ajustes, antes de los correctivos que prevé el acta. Tu grupo tiene los suyos, pero se leen igual.',
        table: {
          headers: ['Ajuste (acta del Grupo 10, subgrupo 20)', 'Nivel I', 'Nivel II', 'Nivel III'],
          rows: [
            ['1 de julio de 2025', '3,07 %', '2,27 %', '1,37 %'],
            ['1 de enero de 2026', '3,36 %', '3,07 %', '2,67 %'],
            ['1 de julio de 2026', '2,57 %', '1,67 %', '1,47 %'],
            ['1 de enero de 2027', '3,26 %', '2,97 %', '2,47 %'],
          ],
        },
      },
      {
        heading: 'Lo que casi nadie mira: tu franja decide tu porcentaje',
        body: 'En esta ronda el porcentaje no es igual para todos, y eso cambia la estrategia. En el acta del ejemplo, el ajuste de julio de 2025 fue de 3,07 % para el Nivel I y de 1,37 % para el Nivel III, aplicado sobre los salarios vigentes al 30 de junio de 2025 y para "todo el personal dependiente de las categorías laudadas", no sólo para quien cobra el mínimo. Traducido: en ese grupo, si ganás bien por encima del laudo, el ajuste automático te toca igual, pero es el más chico de la tabla, y cuanto más arriba estás, más de tu sueldo real depende de lo que negocies vos. Para quien está en la franja baja pasa lo contrario: el convenio ya le da el ajuste más alto, y lo que más plata le puede mover no es negociar sino verificar que esté bien categorizado. Antes de pedir, entonces, ubicá tu nivel en el acta de tu propio grupo, fijate cómo escribe a quién alcanza el ajuste y hacé la cuenta de cuánto te va a subir el sueldo sin hacer nada.',
      },
      {
        heading: 'Si tu Consejo de Salarios firmó tarde: el retroactivo',
        body: 'El acta del ejemplo se firmó en noviembre, pero su primer aumento rige desde el 1 de julio de 2025. Esa distancia tiene nombre. El BPS la llama retroactividades por laudo, las que surgen de los acuerdos de los Consejos de Salarios. La empresa declara esas diferencias de meses anteriores al BPS con rectificativas de las nóminas ya presentadas, y los aportes del retroactivo vencen junto con las obligaciones del mes en que se publica el acta. Por eso, cuando tu grupo todavía no firmó, el aumento no se pierde por esperar: se paga hacia atrás desde la fecha de vigencia que fije el acuerdo. Lo que sí conviene hacer es anotar, mes a mes, cuánto cobraste mientras tanto, para poder controlar que el retroactivo sea el correcto cuando llegue. Y si el acuerdo ya se publicó y la diferencia no aparece en tu recibo, eso tampoco se pide como favor: es plata que te deben.',
      },
      {
        heading: 'Si hacés tareas de otra categoría, eso no se pide: se reclama',
        body: 'Es la situación de quien entró para un puesto y terminó cubriendo también las tareas de otros. El mínimo se fija por categoría laboral, y si las tareas que hacés corresponden a una categoría con un mínimo más alto, la conversación no es de aumento sino de categoría, y conviene llevarla así: con la descripción de tu puesto en una mano y la de la categoría superior en la otra. Por encima del laudo, el sueldo se pacta entre vos y la empresa. Lo que la ley sí prohíbe es que una diferencia de sueldo responda a una discriminación: la Ley 16.045 prohíbe la discriminación por sexo en el trabajo e incluye expresamente el "criterio de remuneración". Con la categoría verificada en la consulta gratuita del Ministerio de Trabajo, la charla con tu jefe cambia de tono: dejás de pedir un favor y pasás a señalar un error, que además tiene fecha de inicio. Si el error se confirma, lo que corresponde es corregir la categoría, no negociar un monto.',
      },
      {
        heading: 'Por encima del laudo: cuándo pedir',
        body: 'Acá no hay un plazo legal que esperar ni uno que te habilite: es una negociación, y el momento lo elegís vos. Los mejores momentos tienen algo en común, una razón nueva que la empresa pueda reconocer. Sirven el cierre de un período de evaluación, si la empresa lo tiene; el momento en que te sumaron tareas o responsabilidades que no estaban en tu puesto; un resultado medible que puedas atribuirte; o una oferta concreta de otro lado. Hay dos momentos que conviene evitar: la semana de un problema grave de la empresa y el día en que estás enojado. Ojo con un consejo que se repite mucho, el de esperar a cumplir el año: no tiene respaldo legal, pero sí una lógica práctica, porque en los primeros meses la empresa todavía está invirtiendo en enseñarte. Si llevás poco tiempo, lo razonable suele ser acordar desde ya una fecha de revisión y llegar a esa fecha con pruebas de lo que hiciste.',
      },
      {
        heading: 'Con qué argumentos, y por qué no existe un porcentaje correcto',
        body: 'La pregunta de cuál es el porcentaje correcto para pedir no tiene respuesta, y conviene desconfiar de quien te dé uno. Los únicos porcentajes con respaldo oficial son los del convenio de tu grupo; todo lo que esté por encima es una negociación entre dos partes. Lo que sí funciona es llegar con una cifra concreta, no con un "quiero ganar más", y con el argumento armado sobre tres patas. Lo que hacés: la lista de tareas y responsabilidades que tenés hoy, comparada con la descripción del puesto por el que te contrataron. Lo que lograste: resultados con fecha y, si se puede, con números. Y lo que vale afuera: ofertas o entrevistas reales para puestos parecidos, no promedios sueltos de internet. Lo que no funciona como argumento son tus gastos, porque la empresa paga el puesto y no tu presupuesto. Si te dicen que no, preguntá qué tendría que pasar para que sea que sí y en qué fecha lo vuelven a mirar, y confirmalo en un correo después de la reunión.',
      },
    ],
    steps: [
      {
        name: 'Ubicá tu grupo, subgrupo y categoría',
        text: 'Con el método de la página sobre cuánto te tienen que pagar o con la consulta gratuita del Ministerio de Trabajo.',
      },
      {
        name: 'Compará tu sueldo con el laudo vigente',
        text: 'Si estás por debajo, no es un aumento: es una diferencia que se reclama.',
      },
      {
        name: 'Revisá los ajustes y los retroactivos',
        text: 'Buscá en el acta de tu grupo en qué nivel estás, qué porcentaje te toca en cada ajuste y desde qué fecha rige.',
      },
      {
        name: 'Armá tu caso por escrito',
        text: 'Tareas actuales frente a las del puesto, resultados con fecha y referencias reales de mercado.',
      },
      {
        name: 'Pedí una cifra concreta en una reunión',
        text: 'Elegí un momento con una razón nueva y llevá un número, no un pedido genérico.',
      },
      {
        name: 'Cerrá con una fecha',
        text: 'Si la respuesta es no, preguntá qué haría falta y cuándo se revisa, y confirmalo por correo.',
      },
    ],
    faqs: [
      {
        q: '¿Cuál es el porcentaje correcto para pedir un aumento?',
        a: 'No hay uno. Los únicos porcentajes con respaldo oficial son los ajustes del convenio de tu grupo, que en esta ronda los lineamientos del Poder Ejecutivo diferencian por franja de salario. Por encima de eso es una negociación: llevá una cifra concreta que puedas justificar con tus tareas, tus resultados y referencias reales de mercado.',
      },
      {
        q: '¿Cuánto tiempo tengo que esperar para pedir un aumento?',
        a: 'No hay un plazo legal para pedir un aumento por encima del laudo; el consejo de esperar un año es práctico, no legal. Si en cambio cobrás menos que el laudo de tu categoría, no tenés que esperar nada: es una diferencia que se reclama.',
      },
      {
        q: 'El Consejo de Salarios de mi sector todavía no firmó, ¿pierdo el aumento?',
        a: 'No por esperar: cuando el acuerdo fija una vigencia anterior a su firma, el aumento corre desde esa fecha y la diferencia se paga como retroactivo. Por ejemplo, el acta del Grupo 10, subgrupo 20, firmada el 19 de noviembre de 2025, fija su primer aumento desde el 1 de julio de 2025.',
      },
      {
        q: 'Si gano más que el laudo, ¿me toca el aumento del Consejo de Salarios?',
        a: 'Depende de cómo lo escriba el acta de tu grupo. En la del Grupo 10, subgrupo 20, los ajustes alcanzan a todo el personal de las categorías laudadas, sobre los salarios vigentes, con un porcentaje menor para los sueldos más altos.',
      },
      {
        q: 'Me pagan menos que a la persona que reemplacé, ¿es legal?',
        a: 'El piso legal es el laudo de tu categoría, y por encima de ese piso el sueldo se pacta. Lo que no puede haber es una diferencia por discriminación, como la de sexo, que la Ley 16.045 prohíbe también en el criterio de remuneración. Si hacés tareas de una categoría más alta, eso sí se reclama.',
      },
      {
        q: '¿Cómo sé en qué grupo y categoría estoy?',
        a: 'Nuestra página sobre cuánto te tienen que pagar explica cómo ubicarlos. Y el Ministerio de Trabajo responde gratis, por web, cuál es el acuerdo de tu sector, con sus mínimos, aumentos y fechas de vigencia.',
      },
    ],
    related: [
      { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
      { label: 'Salario mínimo: cuánto es', to: '/guias/salario-minimo-uruguay-cuanto-es' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Renunciar al trabajo: qué cobrás', to: '/renunciar-al-trabajo-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 10.449 art. 5 — los Consejos de Salarios tienen el cometido de "fijar el monto mínimo de los salarios por categoría laboral" y actualizar las remuneraciones; sus decisiones rigen una vez registradas y publicadas por el Poder Ejecutivo',
        url: 'https://www.impo.com.uy/bases/leyes/10449-1943/5',
        publisher: 'IMPO',
      },
      {
        label:
          'Lineamientos de la 11.ª ronda (03/07/2025) — convenios a dos años, "aumentos salariales nominales semestrales, correctivos anuales" y tres franjas (hasta $ 38.950, hasta $ 165.228 y más), en 185 mesas que alcanzan a 745.000 trabajadores',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/comunicacion/noticias/gobierno-presento-lineamientos-nueva-ronda-salarial-foco-empleo-salarios',
        publisher: 'MTSS',
      },
      {
        label:
          'Acta del Consejo de Salarios del Grupo 10, subgrupo 20 (19/11/2025) — vigencia del 1/7/2025 al 30/6/2027; niveles hasta $ 35.704, de $ 35.705 a $ 151.459 y desde $ 151.460; ajustes del 1/7/2025 (3,07 / 2,27 / 1,37 %), 1/1/2026 (3,36 / 3,07 / 2,67 %), 1/7/2026 (2,57 / 1,67 / 1,47 %) y 1/1/2027 (3,26 / 2,97 / 2,47 %) para "todo el personal dependiente de las categorías laudadas"',
        url: 'https://www.impo.com.uy/bases/otras-normas-originales/SN20251212001-2025',
        publisher: 'IMPO',
      },
      {
        label:
          'Retroactividades por laudo — las "retroactividades por laudo que surgen de los Consejos de Salarios" se declaran con rectificativas de la nómina del mes a rectificar, y "El plazo para el pago de aportes retroactivos vence conjuntamente con el plazo correspondiente a las obligaciones del mes de cargo en el cual se realiza la publicación del acta del acuerdo" (actualizado el 07/12/2021)',
        url: 'https://www.bps.gub.uy/14980/retroactividades-por-laudo.html',
        publisher: 'BPS',
      },
      {
        label:
          'Consultas laborales y salariales vía web — "Es un servicio gratuito de asesoramiento laboral y/o salarial a trabajadores y empleadores de la actividad privada", con información de los acuerdos de cada sector, sus aumentos y fechas de vigencia (actualizado el 28/08/2025)',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/consultas-laborales-salariales-via-web',
        publisher: 'MTSS',
      },
      {
        label:
          'Ley 16.045 art. 2 — prohíbe la discriminación por sexo en el trabajo e incluye el "criterio de remuneración" (literal K)',
        url: 'https://www.impo.com.uy/bases/leyes/16045-1989/2',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'pedir-que-me-despidan-uruguay',
    title: 'El despido lo decide la empresa, no vos',
    description:
      'Pedirlo no está prohibido, pero el despido es un acto unilateral del empleador. Un egreso pactado puede dejarte sin seguro de paro: tiene que ser forzoso.',
    tag: 'DESPIDO',
    updatedAt: '2026-09-13',
    sections: [
      {
        heading: 'Qué cambia en la plata entre renunciar y que te despidan',
        body: 'La diferencia es menos grande de lo que se cree y está concentrada en dos rubros. Lo ya generado se cobra en los dos casos: el Ministerio de Trabajo, al contestar qué se debe cuando el trabajador deja el empleo por abandono, dice que la empresa "lo único que debe abonar es la licencia no gozada, el salario vacacional y el aguinaldo generado, y no corresponde la indemnización por despido", y esa misma lógica es la que rige para la renuncia. El despido agrega dos cosas. Una es la indemnización, que para el mensual es la "remuneración total correspondiente a un mes de sueldo por cada año o fracción de actividad", sin antigüedad mínima; el jornalero tiene su propio régimen, que explicamos en la página de indemnización. La otra es la posibilidad de cobrar el seguro de paro, que tiene sus propios requisitos. Esas dos piezas son las que están en juego cuando alguien pide que lo despidan, y ninguna de las dos se consigue con cualquier acuerdo.',
        table: {
          headers: ['Rubro', 'Renuncia', 'Despido', 'Acuerdo de egreso'],
          rows: [
            ['Licencia no gozada, salario vacacional y aguinaldo generado', 'Sí', 'Sí', 'Sí'],
            [
              'Indemnización por despido',
              'No',
              'Sí: un mes por año o fracción (mensual)',
              'Lo que se pacte',
            ],
            [
              'Seguro de paro',
              'No: la salida no es forzosa',
              'Sí, si cumplís los requisitos',
              'En riesgo: el BPS lo negó en un retiro incentivado',
            ],
          ],
        },
        links: [
          {
            label: 'Indemnización por despido: cuánto es',
            to: '/indemnizacion-por-despido-uruguay',
          },
          { label: 'Renunciar al trabajo: qué cobrás', to: '/renunciar-al-trabajo-uruguay' },
        ],
      },
      {
        heading: '¿Puedo pedirle a la empresa que me despida?',
        body: 'Pedirlo no está prohibido; lo que no podés es decidirlo vos, porque el despido es de la empresa. La definición que usó el propio BPS al resolver un caso es precisa: el despido "es un acto unilateral del empleador por el que se pone fin al contrato de trabajo, que no requiere el consentimiento de la otra parte". De ahí salen las dos respuestas posibles. Si le planteás a la empresa que te querés ir y la empresa decide despedirte, pagando lo que la ley manda, formalmente es un despido y cobrás la indemnización, aunque para el seguro de paro, como se ve más abajo, lo que cuenta es que la desocupación no haya sido imputable a tu voluntad. Si en cambio lo que hay es un trato, en el que vos te vas y a cambio ellos te dan algo o vos resignás algo, eso deja de ser un acto unilateral y pasa a ser un acuerdo de voluntades, con otras consecuencias. Tené en cuenta además que la empresa tiene poco incentivo para aceptar: despedirte le cuesta la indemnización y que te vayas por tu cuenta se la ahorra. Por eso, si te llega el rumor de que te van a despedir y el clima empeora, pensalo dos veces antes de renunciar.',
      },
      {
        heading: 'El seguro de paro mira si la salida fue forzosa',
        body: 'Acá está la trampa del despido arreglado. El artículo 2 del Decreto-Ley 15.180 paga el subsidio a quien esté "en situación de desocupación forzosa no imputable a su voluntad o capacidad laboral". No alcanza con que el formulario diga despido: lo que importa es si la desocupación fue forzosa. El BPS ya lo aplicó en un caso concreto. En la resolución R.D. 18-16/2005 negó el subsidio a ex trabajadores que se habían ido por un retiro incentivado en el que la empresa les pagó todos los créditos laborales, "incluida la indemnización por despido", más un monto adicional por la renuncia. El razonamiento fue que ahí hubo "un acuerdo de voluntades" y que por eso la desocupación "no reviste las características de forzosa e inimputable a sus voluntades". Esa resolución resolvió el caso de una empresa y manda aplicar el criterio a situaciones semejantes en esa empresa, no a todo el país, pero muestra con qué vara mira el BPS un egreso pactado: aunque cobres la indemnización, el seguro de paro puede quedar afuera.',
        links: [{ label: 'Seguro de paro: quién lo cobra', to: '/seguro-de-paro-uruguay' }],
      },
      {
        heading: 'Simular un despido: qué se arriesga',
        body: 'La versión que circula es la de hacerse despedir, cobrar el seguro y devolver la indemnización por abajo. Conviene mirarla con las reglas del régimen y no con la confianza en el jefe. Si el despido es una ficción para cobrar el subsidio, lo cobrado no cumple la condición del artículo 2, y el Decreto-Ley 15.180 tiene dos herramientas para eso. Su artículo 15 faculta a retener de las prestaciones a servir "las sumas que los beneficiarios hubieren percibido indebidamente", y su artículo 14 castiga las infracciones a las normas que controla el seguro de desempleo con multas de uno a cincuenta jornales o días de sueldo por cada trabajador comprendido, que se duplican si hay reincidencia. Y el trato por abajo no protege a nadie: la devolución de la indemnización no queda en ningún papel que puedas mostrar, y lo único que la probaría es la propia maniobra. Si lo que querés es tiempo para un proyecto, el camino limpio es negociar con la empresa una licencia o un cambio de horario, que no dependen de fingir nada.',
      },
      {
        heading: 'Si te quieren sacar: esperar, o el despido indirecto',
        body: 'Cuando la empresa ya decidió prescindir de vos, lo que más plata te conserva suele ser lo menos atractivo: seguir yendo hasta que el despido llegue, sin darle un motivo, mientras buscás otro trabajo. Renunciar en ese momento es regalarle la indemnización. Si el problema no es la espera sino un incumplimiento grave de la empresa, existe el despido indirecto: te vas vos, pero la ruptura se le imputa al empleador y cobrás como si te hubieran despedido. No lo tomes a la ligera, porque no está en una ley general, lo tenés que probar vos y, si no lo lográs, a los ojos del expediente renunciaste. Antes de irte, juntá recibos, mensajes y testigos, y leé la guía de despido y liquidación, que explica qué incumplimientos lo configuraron en casos reales y cuáles no alcanzaron. Si no podés pagar un abogado, la guía de abogado gratis te dice qué puerta te corresponde según tu situación, antes de firmar o de dar el portazo.',
        links: [
          {
            label: 'Despido indirecto: qué lo configura',
            to: '/guias/despido-y-liquidacion-uruguay',
          },
          { label: 'Abogado gratis en Uruguay', to: '/guias/abogado-gratis-uruguay' },
        ],
      },
      {
        heading: 'Con pocos meses en la empresa: qué cambia de verdad',
        body: 'La cuenta cambia mucho cuando llevás poco tiempo, y conviene hacerla antes de arriesgar nada. Del lado de la indemnización, el Ministerio de Trabajo aclara que no se exige antigüedad mínima, así que un mensual con cuatro meses cobra una mensualidad, porque la fracción de año cuenta como un año. Del lado del seguro de paro, en cambio, el requisito mira hacia atrás: para un mensual de industria y comercio, el BPS pide "haber computado 180 días en planilla" en los 12 meses previos a la desocupación. Si en ese período no llegás a esos días, el despido te da la indemnización pero no el subsidio, y la diferencia real con renunciar se reduce a esa mensualidad. Para el subsidio también hay un plazo que corre desde que te vas: el BPS indica solicitarlo "dentro de los 30 días corridos desde la fecha de egreso". Antes de decidir, mirá tu historia laboral en el BPS para saber cuántos días en planilla tenés en los últimos doce meses.',
      },
      {
        heading: 'Certificarte para estirar el despido: lo que dice la ley',
        body: 'Circula la idea de que certificarte te protege del despido durante meses o que el despido pasa a ser triple. Lo que dice la norma es más acotado. El artículo 23 del Decreto-Ley 14.407 prohíbe despedir o suspender al trabajador ausente por enfermedad que cumplió los requisitos, y agrega que "el trabajador dado de alta no podrá ser despedido antes de que transcurran treinta días de su reincorporación". Si la empresa lo viola, la consecuencia es que "el pago de la indemnización por despido sea el doble de la normal", salvo que pruebe la notoria mala conducta o que el despido no está vinculado con la enfermedad. Son treinta días desde el reintegro y una indemnización doble, no meses ni el triple. Y hay un límite que no es jurídico: la certificación la da un médico por una enfermedad real. Usarla sin estar enfermo para forzar una indemnización mayor no es una estrategia, es fingir una enfermedad. Si el trabajo te está enfermando de verdad, eso es para hablarlo con tu médico, y la ley te protege en esos términos.',
        links: [
          {
            label: 'Me certifiqué: si me pueden despedir',
            to: '/guias/me-certifique-subsidio-por-enfermedad-uruguay',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Puedo adelantar mi despido?',
        a: 'Podés plantearlo, pero el despido es un acto unilateral del empleador. Si la empresa decide despedirte antes, formalmente es un despido y paga la indemnización. Pero si la salida la pediste vos o hubo un trato en el que te vas a cambio de algo, el BPS lo puede leer como un acuerdo de voluntades y negarte el seguro de paro, que exige desocupación forzosa no imputable a tu voluntad.',
      },
      {
        q: 'Si arreglo con la empresa que me despidan, ¿cobro el seguro de paro?',
        a: 'Queda en riesgo. El artículo 2 del Decreto-Ley 15.180 exige desocupación forzosa no imputable a tu voluntad, y el BPS ya negó el subsidio en un retiro incentivado en el que se pagó la indemnización por despido, porque hubo un acuerdo de voluntades (R.D. 18-16/2005).',
      },
      {
        q: 'Si les devuelvo la indemnización, ¿me pueden despedir para que cobre el seguro?',
        a: 'Eso es simular un despido. Lo cobrado sin la condición legal es un subsidio percibido indebidamente, y el artículo 15 del Decreto-Ley 15.180 permite retenerlo de prestaciones futuras. Además, la devolución por abajo no queda en ningún papel que te proteja.',
      },
      {
        q: '¿Cuánto cobro de despido si tengo menos de seis meses?',
        a: 'Si sos mensual, una mensualidad: la indemnización es de un mes por cada año o fracción de actividad y el Ministerio de Trabajo aclara que no se exige antigüedad mínima. El seguro de paro es otra cosa: si cobrás por mes en industria y comercio, pide 180 días en planilla en los 12 meses previos.',
      },
      {
        q: 'Si renuncio, ¿qué cobro?',
        a: 'La licencia no gozada, el salario vacacional y el aguinaldo generado. Lo que se pierde es la indemnización por despido, y la renuncia tampoco da derecho al seguro de paro, que exige desocupación forzosa.',
      },
      {
        q: '¿Si me certifico no me pueden echar por meses?',
        a: 'No son meses. El artículo 23 del Decreto-Ley 14.407 protege mientras estás certificado y durante los treinta días posteriores a tu reincorporación. Si te despiden en ese período, la indemnización es el doble, salvo que la empresa pruebe notoria mala conducta o que el despido no está vinculado con la enfermedad.',
      },
      {
        q: '¿Me pueden despedir sin causa?',
        a: 'Sí, pagando la indemnización. La causal que la borra es la notoria mala conducta, y el Ministerio de Trabajo aclara que es el empleador quien tiene que probarla.',
      },
    ],
    related: [
      { label: 'Renunciar al trabajo', to: '/renunciar-al-trabajo-uruguay' },
      { label: 'Indemnización por despido', to: '/indemnizacion-por-despido-uruguay' },
      { label: 'Seguro de paro', to: '/seguro-de-paro-uruguay' },
      {
        label: 'Me quedé sin trabajo: ¿pierdo la mutualista?',
        to: '/guias/me-quede-sin-trabajo-mutualista-fonasa-uruguay',
      },
    ],
    sources: [
      {
        label:
          'Despido (régimen común) — indemnización equivalente a la "remuneración total correspondiente a un mes de sueldo por cada año o fracción de actividad", sin antigüedad mínima; la notoria mala conducta la debe probar el empleador',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/derecho-reglamentacion-laboral/derecho-laboral-uruguayo/despido-regimen-comun',
        publisher: 'MTSS',
      },
      {
        label:
          'Preguntas frecuentes en materia laboral — ante el abandono del trabajo, "la empresa lo único que debe abonar es la licencia no gozada, el salario vacacional y el aguinaldo generado, y no corresponde la indemnización por despido"',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/preguntas-frecuentes/materia-laboral',
        publisher: 'MTSS',
      },
      {
        label:
          'Decreto-Ley 15.180, texto vigente — art. 2: subsidio para quien esté "en situación de desocupación forzosa no imputable a su voluntad o capacidad laboral"; art. 14: multas de uno a cincuenta jornales o días de sueldo por trabajador, dobles en reincidencia; art. 15: retención de "las sumas que los beneficiarios hubieren percibido indebidamente"',
        url: 'https://www.impo.com.uy/bases/decretos-ley/15180-1981',
        publisher: 'IMPO',
      },
      {
        label:
          'R.D. 18-16/2005 — el despido "es un acto unilateral del empleador por el que se pone fin al contrato de trabajo, que no requiere el consentimiento de la otra parte"; en un retiro incentivado con la indemnización incluida hubo "un acuerdo de voluntades" y la desocupación "no reviste las características de forzosa e inimputable a sus voluntades"',
        url: 'https://www.bps.gub.uy/3904/18-16-2005-subsidio-por-desemepleo---retiro-incentivado-en-el-sector-privado-no-es-despido.html',
        publisher: 'BPS',
      },
      {
        label:
          'Subsidio por desempleo por despido — el mensual de industria y comercio debe "haber computado 180 días en planilla" en los 12 meses previos; se solicita "dentro de los 30 días corridos desde la fecha de egreso" (actualizado el 26/01/2026)',
        url: 'https://www.bps.gub.uy/4802/subsidio-por-desempleo-por-despido.html',
        publisher: 'BPS',
      },
      {
        label:
          'Decreto-Ley 14.407 art. 23 — prohíbe despedir al trabajador ausente por enfermedad; "El trabajador dado de alta no podrá ser despedido antes de que transcurran treinta días de su reincorporación", y la violación hace que "el pago de la indemnización por despido sea el doble de la normal", salvo notoria mala conducta o despido no vinculado con la enfermedad',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975/23',
        publisher: 'IMPO',
      },
    ],
  },
  {
    slug: 'aguinaldo-casos-especiales-uruguay',
    title: 'Aguinaldo con 3 meses: cobrás proporcional',
    description:
      'Sí: se cobra con cualquier antigüedad, en proporción a lo pagado en dinero. Enfermo lo paga el BPS, en negro el derecho existe y el atraso recarga 10 %.',
    tag: 'AGUINALDO',
    updatedAt: '2026-09-22',
    sections: [
      {
        heading: 'Con 3 meses de trabajo cobrás igual: no hay antigüedad mínima',
        body: 'Sí, te corresponde. La Ley 12.840 no exige un año ni ninguna otra antigüedad: su artículo 3 dice que, al terminar la relación laboral por renuncia, jubilación o despido, el trabajador cobra "el sueldo anual complementario en proporción al tiempo de permanencia en la empresa", y la misma proporción rige cuando llega la fecha de pago y llevás pocos meses. La excusa del "año de antigüedad" que algunos empleadores repiten tiene un origen real pero vencido: el artículo 6 de esa ley pidió no menos de un año de antigüedad "en el año 1960", únicamente para el primer aguinaldo, y nunca más. La cuenta es la doceava parte de lo que te pagaron en dinero en los meses trabajados del semestre. Quien entró en marzo cobró en junio de 2026 la doceava parte de marzo, abril y mayo, y en diciembre la de junio a noviembre. La única forma de perder la parte no cobrada es el despido por notoria mala conducta (art. 3); si te vas sin renunciar formalmente, el MTSS aclara en sus preguntas frecuentes que la empresa igual debe abonar "la licencia no gozada, el salario vacacional y el aguinaldo generado", y lo que se pierde es la indemnización por despido.',
        links: [
          {
            label: 'Calculadora de aguinaldo',
            to: '/herramientas/calculadora-aguinaldo',
          },
          {
            label: 'Cómo se calcula el aguinaldo',
            to: '/guias/como-se-calcula-el-aguinaldo-uruguay',
          },
        ],
      },
      {
        heading: 'Qué entra en el cálculo y qué queda afuera, con la norma de cada fila',
        body: 'El artículo 2 de la Ley 12.840 define la base: "la totalidad de las prestaciones en dinero originadas en la relación de trabajo que tengan carácter remuneratorio", pagadas en los doce meses anteriores al 1.º de diciembre. La palabra que decide es "dinero", y por eso las exclusiones más buscadas tienen cada una su norma: la propia ley deja afuera las participaciones en los beneficios de la empresa y el aguinaldo del año anterior; el Decreto 49/000 excluye el salario vacacional; y el MTSS explica que los tickets de alimentación no entran porque no son dinero, aunque sí cuentan para la licencia, el salario vacacional y la indemnización por despido. La excepción va en sentido contrario: al trabajador rural la alimentación y la vivienda le integran el aguinaldo aunque las reciba en especie, valuadas por el ficto legal (Ley 13.619, art. 1). Y hay un rubro que se liquida al lado del aguinaldo sin ser aguinaldo: en el trabajo doméstico, la prima por presentismo, que es la cuarta parte del medio aguinaldo, con los mismos rubros, para quien tuvo asistencia perfecta en el semestre (la enfermedad certificada y la licencia no cuentan como faltas), y se paga en las mismas oportunidades que el aguinaldo. En junio de 2026 el BPS la liquidó a quien tuvo asistencia perfecta de diciembre de 2025 a mayo de 2026, salvo que el empleador informara lo contrario hasta el 30 de junio.',
        table: {
          headers: ['Partida', '¿Integra el aguinaldo?', 'Norma'],
          rows: [
            ['Sueldo, horas extra, comisiones, en dinero', 'Sí', 'Ley 12.840, art. 2'],
            [
              'Alimentación y vivienda del trabajador rural',
              'Sí, aun en especie',
              'Ley 13.619, art. 1',
            ],
            ['Participación en las ganancias', 'No', 'Ley 12.840, art. 2'],
            ['Aguinaldo del año anterior', 'No', 'Ley 12.840, art. 2'],
            ['Salario vacacional', 'No', 'Decreto 49/000, art. 2'],
            ['Tickets de alimentación', 'No', 'MTSS, preguntas frecuentes'],
          ],
        },
      },
      {
        heading: 'Las fechas de 2026, con la norma que fija cada una',
        body: 'El techo está en la Ley 12.840 (art. 1): el aguinaldo se paga "dentro de los diez días anteriores al 24 de diciembre", o sea del 14 al 23. El Decreto-Ley 14.525 permite partirlo: "lo generado hasta el 31 de mayo dentro del mes de junio y el complemento antes del 24 de diciembre". Y cada año un decreto ejerce esa facultad y puede acortar el plazo. Para 2026 es el Decreto 113/026, promulgado el 29 de mayo de 2026 y publicado el 5 de junio: la primera cuota se pagó dentro de junio (tope 30 de junio) y la segunda, por lo generado del 1.º de junio al 30 de noviembre, se paga "hasta el 20 del mes de diciembre", que cae domingo; el decreto no dice nada sobre días inhábiles. El de 2024 decía "antes del 20"; el de 2026 dice "hasta el 20", que incluye ese día. Los funcionarios públicos no cobran por esta ley sino por el Decreto-Ley 14.360 y un decreto propio: el 122/026 fijó el cobro de la cuota de junio desde el 18 de junio de 2026, por lo generado del 1.º de diciembre de 2025 al 31 de mayo de 2026; al 22 de setiembre de 2026 la cuota de diciembre del sector público no tiene decreto. La construcción va por la tercera fila de la tabla.',
        table: {
          headers: ['Quién', 'Junio 2026', 'Diciembre 2026', 'Norma'],
          rows: [
            [
              'Sector privado',
              'Lo generado hasta el 31 de mayo, dentro de junio (tope 30 de junio)',
              'Lo generado del 1.º de junio al 30 de noviembre, hasta el 20 de diciembre',
              'Ley 12.840; Decreto-Ley 14.525; Decreto 113/026',
            ],
            [
              'Funcionarios públicos',
              'Desde el 18 de junio, por lo generado del 1/12/2025 al 31/5/2026',
              'Sin decreto al 22 de setiembre de 2026',
              'Decreto-Ley 14.360; Decreto 122/026',
            ],
            [
              'Construcción (Ley 14.411)',
              'El BPS paga la primera parte: noviembre del año anterior a abril',
              'El BPS paga la segunda parte: mayo a octubre (en 2025, desde el 12 de diciembre)',
              'Ley 14.411; Decreto 951/975; BPS',
            ],
          ],
        },
        links: [
          {
            label: 'Cuándo se cobra el aguinaldo: la página con las fechas',
            to: '/cuando-se-cobra-el-aguinaldo-uruguay',
          },
        ],
      },
      {
        heading: 'Incapacitado, certificado o accidentado: quién paga el aguinaldo',
        body: 'Si estás con subsidio por enfermedad del BPS, la cuota parte de aguinaldo de ese período la paga el BPS, no tu empleador. Lo manda el Decreto-Ley 14.407 (art. 28): el beneficiario "tendrá derecho a percibir una parte proporcional del aguinaldo por el tiempo que esté cobrando subsidio", liquidada y pagada por el seguro de enfermedad, que hoy administra el BPS. La página del BPS, actualizada el 8 de setiembre de 2026, lo confirma con su fórmula: el 70 % de la materia gravada, sin contar el aguinaldo, con tope de $ 67.754 (valor de enero de 2026), "más la cuota parte de aguinaldo", desde el cuarto día de certificación (desde el primero si hay internación). Los días que trabajaste ese semestre los liquida el empleador: son dos recibos. En un accidente de trabajo la cosa es distinta y la fuente se termina antes: durante la incapacidad temporaria el BSE cubre dos tercios del jornal (66,67 %) y el BPS agrega el 3,33 % restante hasta llegar al 70 %, según la página del BPS; pero ni la ley de accidentes ni las páginas del BSE consultadas dicen quién liquida la cuota parte de aguinaldo de ese período, así que preguntalo en el BSE o el BPS antes de darlo por hecho. Y si la incapacidad es parcial, el subsidio transitorio (hasta tres años) no menciona el aguinaldo; si el nuevo dictamen configura incapacidad total, pasás a jubilación por incapacidad total, y un jubilado no cobra aguinaldo.',
        links: [
          {
            label: 'Me certifiqué: cuánto cobro y quién paga',
            to: '/guias/me-certifique-subsidio-por-enfermedad-uruguay',
          },
          { label: 'Accidente de trabajo', to: '/accidente-de-trabajo-uruguay' },
        ],
      },
      {
        heading: 'Maternidad, paternidad y seguro de paro: dos que sí, uno que la ley no prevé',
        body: 'Los subsidios por maternidad y por paternidad incluyen la cuota parte de aguinaldo por ley: la Ley 19.161 (arts. 6 y 9) fija el subsidio en el promedio de los últimos seis meses "más la cuota parte correspondiente al sueldo anual complementario, licencia y salario vacacional" del período de amparo, y el BPS lo repite en sus páginas de maternidad y paternidad, en un solo pago por todo el período. El seguro de paro es la asimetría: el Decreto-Ley 15.180 no menciona el aguinaldo, y la página del BPS de subsidio por desempleo por despido (actualizada el 26 de enero de 2026) define el monto como porcentajes del promedio de los seis meses anteriores, sin cuota parte de aguinaldo. Para mensuales y destajistas la escala es 66 % el primer mes (tope 2026 de $ 93.155), 57 % el segundo ($ 80.445), 50 % ($ 67.754), 45 % ($ 59.287), 42 % ($ 55.044) y 40 % ($ 50.802); para jornaleros, 16, 14, 12, 11, 10 y 9 jornales con los mismos topes. Lo que sí cobrás es lo generado antes de entrar al seguro, que el empleador paga en la fecha normal y el BPS no descuenta del subsidio: el aguinaldo figura entre los rubros que no se descuentan. En una suspensión total el BPS liquida el mes entero y aclara que el trabajador "solo puede haber cobrado aguinaldo y feriados pagos".',
        links: [
          {
            label: 'Seguro de paro: requisitos y cuánto se cobra',
            to: '/seguro-de-paro-uruguay',
          },
        ],
      },
      {
        heading: 'En negro: el derecho existe, lo que falta es la prueba',
        body: 'Te corresponde igual. La Ley 12.840 obliga a "todo patrono", y el aguinaldo nace de la relación de trabajo, no del registro en el BPS: en noviembre de 2025 la prensa informó una sentencia que reconoció la dependencia entre PedidosYa y un repartidor y condenó a la empresa a pagar aguinaldo y aportes, sin que hubiera un recibo de sueldo de por medio. Lo que cambia en el trabajo no registrado es que hay que probar el vínculo, y las tres puertas son públicas. Primera, el BPS: el servicio en línea "Denunciar diferencias de salarios y actividades no declaradas", con usuario personal, sirve para actividades no declaradas o mal declaradas desde el 1.º de abril de 1996 y admite adjuntar recibos, sentencias u otros documentos; si el BPS prueba la dependencia, reconstruye tu historia laboral. Segunda, el MTSS: con el vínculo vigente, la denuncia anónima en la Inspección General del Trabajo; si ya te fuiste, el Centro de Asesoramiento del MTSS y la liquidación en DINATRA (0800 7171). Tercera, el juicio laboral, con un plazo que no perdona: las acciones prescriben al año contado desde el día siguiente al cese (Ley 18.091, art. 1), cada crédito a los cinco años desde que fue exigible (art. 2), y la sola presentación en el MTSS pidiendo audiencia de conciliación interrumpe el plazo (art. 3). Guardá mensajes, transferencias, horarios y nombres de testigos desde ahora.',
        links: [
          {
            label: 'Denunciar trabajo en negro',
            to: '/denunciar-trabajo-en-negro-uruguay',
          },
          {
            label: 'Trabajo en negro: cómo comprobarlo',
            to: '/guias/trabajo-en-negro-uruguay',
          },
        ],
      },
      {
        heading: 'Si no pagan a tiempo: 10 % automático, multa, dónde denunciar y hasta cuándo',
        body: 'Dos consecuencias que se acumulan, y sólo una es plata para vos. La primera: la omisión de pago de cualquier crédito laboral genera "automáticamente, desde su exigibilidad, un recargo del 10 %" sobre lo adeudado (Ley 18.572, art. 29); si el aguinaldo vencía el 20 de diciembre de 2026, desde el 21 el monto es un 10 % más. La segunda: el empleador que viola la ley del aguinaldo es sancionado con una multa equivalente al doble del monto del sueldo anual complementario de cada trabajador (Ley 12.840, art. 7), cuya percepción y destino rige la Ley 5.427: la cobra el Estado, no vos, así que nadie "cobra el doble". Dónde ir depende de tu situación. Con vínculo vigente y la infracción ocurriendo, la Inspección General del Trabajo del MTSS (Oficina 108, Juncal 1511, lunes a viernes de 9 a 16, asesoramientoydenuncias@mtss.gub.uy) recibe denuncias anónimas y lista el aguinaldo entre sus materias; si el aguinaldo impago es del semestre pasado y seguís en la empresa, el camino es la División Consultas de DINATRA con agenda al 0800 7171; si ya no trabajás ahí, el Centro de Asesoramiento del MTSS en planta baja o las Oficinas de Trabajo del Interior. La Inspección no calcula liquidaciones: eso lo hace DINATRA. Si la empresa quebró, el Fondo de Garantía de Créditos Laborales del BPS (Ley 19.690) cubre aguinaldos, licencias y salarios vacacionales de los dos últimos años previos al cese de pago, más la multa del 10 %, hasta 105.000 UI en un único pago.',
        links: [
          {
            label: 'Cuánto me tienen que pagar',
            to: '/cuanto-me-tienen-que-pagar-uruguay',
          },
        ],
      },
      {
        heading: 'Construcción, jubilados, IRPF y las dos preguntas que no son de Uruguay',
        body: 'En la construcción el aguinaldo no lo paga el patrón: a los trabajadores de la Ley 14.411 con aportación Construcción se lo liquida y paga el BPS, junto con la antigüedad, la licencia y el salario vacacional, porque la aportación unificada comprende los aportes "para el pago de la licencia anual, del sueldo anual complementario y de las sumas para el mejor goce de la licencia" (Decreto 951/975, art. 1). Los períodos son propios: junio liquida de noviembre del año anterior a abril y diciembre de mayo a octubre; no cobran quienes tienen nóminas impagas; y cobrar del BPS te pone en multiempleo, con obligación de presentar la declaración jurada de IRPF. El Fondo Social de la Construcción es otra prestación y su página no menciona el aguinaldo. Los jubilados y pensionistas no cobran aguinaldo: lo que existe es la canasta de fin de año del BPS, una partida única de $ 3.151 en la edición 2025 para pasivos residentes con ingresos personales menores a $ 20.458 mensuales (pensionistas, además, con 65 años o más), que se pagó desde el 2 de diciembre de 2025; al 22 de setiembre de 2026 el BPS no publicó la edición 2026 ni su tope. El IRPF: la DGI grava el aguinaldo legal aparte, con una tasa proporcional igual a la tasa marginal máxima que ya pagás por el resto de tus rentas de trabajo, así que no te sube de franja; sólo lo que exceda el mínimo legal por convenio se suma a los ingresos comunes. Y dos consultas que el autocompletado trae desde otros países: el aguinaldo uruguayo no se mide en días (los "15 días de sueldo" son de la ley mexicana; acá es la doceava parte de lo pagado en dinero), y no existe un aguinaldo por Fiestas Patrias, que es una partida de Perú.',
        links: [
          {
            label: 'Canasta de fin de año del BPS',
            to: '/guias/canasta-fin-de-ano-bps-uruguay',
          },
          {
            label: 'Declaración de IRPF: quién debe',
            to: '/declaracion-de-irpf-uruguay',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Me corresponde aguinaldo si llevo 3 meses trabajando?',
        a: 'Sí. La Ley 12.840 no exige antigüedad: cobrás el aguinaldo en proporción al tiempo de permanencia en la empresa (art. 3), tanto al irte como cuando llega la fecha de pago. La exigencia de un año existió sólo para el aguinaldo de 1960 (art. 6). Con tres meses cobrás la doceava parte de lo que te pagaron en dinero en esos tres meses.',
      },
      {
        q: '¿Quién paga el aguinaldo si estoy incapacitado con certificado médico?',
        a: 'El BPS, no tu empleador. El Decreto-Ley 14.407 (art. 28) manda pagar la parte proporcional del aguinaldo por el tiempo en subsidio, y la página del BPS (actualizada el 8 de setiembre de 2026) lo confirma: 70 % de la materia gravada, tope $ 67.754 (valor 01/2026), más la cuota parte de aguinaldo. Los días trabajados los liquida el empleador. En el BSE por accidente, ninguna fuente primaria dice quién liquida esa cuota parte: consultalo.',
      },
      {
        q: '¿Me corresponde aguinaldo si estoy en negro?',
        a: 'Sí: el derecho nace de la relación de trabajo, no del registro (Ley 12.840, art. 1). Para cobrarlo hay que probar el vínculo: denuncia en línea al BPS de actividades no declaradas con recibos, mensajes u otros documentos, asesoramiento en el MTSS y, si hace falta, juicio laboral. El plazo es un año desde que terminó la relación (Ley 18.091) y la presentación en el MTSS lo interrumpe.',
      },
      {
        q: '¿Qué pasa si no me pagan el aguinaldo a tiempo?',
        a: 'Desde el día en que venció corre automáticamente un recargo del 10 % a tu favor (Ley 18.572, art. 29), y el empleador queda expuesto a una multa del doble del sueldo anual complementario (Ley 12.840, art. 7), que cobra el Estado. Con vínculo vigente denunciás en la Inspección General del Trabajo (Oficina 108, Juncal 1511); si ya te fuiste, en el Centro de Asesoramiento del MTSS; las liquidaciones las hace DINATRA (0800 7171). Tenés un año desde el cese.',
      },
      {
        q: '¿Cuántos días de aguinaldo corresponden por año?',
        a: 'En Uruguay el aguinaldo no se mide en días: es la doceava parte de todo lo pagado en dinero en los doce meses anteriores al 1.º de diciembre (Ley 12.840, art. 2), partido en dos cuotas, la de junio hasta el 30 de junio y la de diciembre, en 2026, hasta el 20 de diciembre (Decreto 113/026). Los "15 días" son de la ley mexicana.',
      },
    ],
    related: [
      {
        label: 'Cuándo se cobra el aguinaldo',
        to: '/cuando-se-cobra-el-aguinaldo-uruguay',
      },
      {
        label: 'Cómo se calcula el aguinaldo',
        to: '/guias/como-se-calcula-el-aguinaldo-uruguay',
      },
      {
        label: 'Calculadora de aguinaldo',
        to: '/herramientas/calculadora-aguinaldo',
      },
      { label: 'Seguro de paro', to: '/seguro-de-paro-uruguay' },
      {
        label: 'Denunciar trabajo en negro',
        to: '/denunciar-trabajo-en-negro-uruguay',
      },
      { label: 'Salario vacacional', to: '/salario-vacacional-uruguay' },
    ],
    sources: [
      {
        label:
          'Ley 12.840 (22/12/1960) — sueldo anual complementario: plazo, base en dinero, proporcional al egreso, el año de antigüedad sólo para 1960, multa del doble',
        url: 'https://www.impo.com.uy/bases/leyes/12840-1960',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 113/026 (29/05/2026) — aguinaldo 2026 de la actividad privada: junio y hasta el 20 de diciembre',
        url: 'https://www.impo.com.uy/bases/decretos/113-2026',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 122/026 (03/06/2026) — aguinaldo de junio de 2026 de los funcionarios públicos, desde el 18 de junio',
        url: 'https://www.impo.com.uy/bases/decretos/122-2026',
        publisher: 'IMPO',
      },
      {
        label: 'Decreto-Ley 14.525 (27/05/1976) — el pago en dos etapas',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14525-1976',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.572, art. 29 — recargo automático del 10 % por omisión de pago de créditos laborales',
        url: 'https://www.impo.com.uy/bases/leyes/18572-2009/29',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.091 (07/01/2007) — prescripción: un año desde el cese, cinco desde la exigibilidad',
        url: 'https://www.impo.com.uy/bases/leyes/18091-2007',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto-Ley 14.407, art. 28 — la cuota parte de aguinaldo del subsidio por enfermedad',
        url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.161, arts. 6 y 9 — cuota parte de aguinaldo en los subsidios por maternidad y paternidad',
        url: 'https://www.impo.com.uy/bases/leyes/19161-2013',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 13.619, art. 1 — alimentación y vivienda del trabajador rural integran el aguinaldo',
        url: 'https://www.impo.com.uy/bases/leyes/13619-1967',
        publisher: 'IMPO',
      },
      {
        label: 'Decreto 49/000, art. 2 — el salario vacacional no se computa para el aguinaldo',
        url: 'https://www.impo.com.uy/bases/decretos/49-2000',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 951/975, art. 1 — la aportación unificada de la construcción comprende el aguinaldo',
        url: 'https://www.impo.com.uy/bases/decretos/951-1975',
        publisher: 'IMPO',
      },
      {
        label:
          'Subsidio por enfermedad: 70 %, tope $ 67.754 (01/2026), más la cuota parte de aguinaldo; reparto BSE/BPS (actualizado 08/09/2026)',
        url: 'https://www.bps.gub.uy/4774/subsidio-por-enfermedad.html',
        publisher: 'BPS',
      },
      {
        label:
          'Subsidio por desempleo por despido: escala y topes 2026, sin cuota parte de aguinaldo (actualizado 26/01/2026)',
        url: 'https://www.bps.gub.uy/4802/subsidio-por-desempleo-por-despido.html',
        publisher: 'BPS',
      },
      {
        label:
          'Subsidio por desempleo por suspensión: "solo puede haber cobrado aguinaldo y feriados pagos"',
        url: 'https://www.bps.gub.uy/18239/subsidio-por-desempleo-por-suspension.html',
        publisher: 'BPS',
      },
      {
        label:
          'Subsidio por maternidad: 100 % del promedio más cuota parte de aguinaldo (actualizado 03/11/2025)',
        url: 'https://www.bps.gub.uy/4804/subsidio-por-maternidad.html',
        publisher: 'BPS',
      },
      {
        label: 'Subsidio transitorio por incapacidad parcial (actualizado 13/04/2026)',
        url: 'https://www.bps.gub.uy/9780/subsidio-transitorio-por-incapacidad-parcial.html',
        publisher: 'BPS',
      },
      {
        label:
          'Denuncias de trabajadores: actividades no declaradas desde el 1/4/1996 (actualizado 13/03/2026)',
        url: 'https://www.bps.gub.uy/11439/denuncias-de-trabajadores.html',
        publisher: 'BPS',
      },
      {
        label:
          'Garantía de Créditos Laborales (Ley 19.690): aguinaldos de los dos últimos años, más la multa del 10 %, hasta 105.000 UI',
        url: 'https://www.bps.gub.uy/16629/garantia-de-creditos-laborales.html',
        publisher: 'BPS',
      },
      {
        label:
          'Partidas salariales de Construcción: el BPS liquida aguinaldo, licencia y salario vacacional; períodos noviembre–abril y mayo–octubre (actualizado 05/12/2025)',
        url: 'https://www.bps.gub.uy/16585/partidas-salariales-de-construccion.html',
        publisher: 'BPS',
      },
      {
        label:
          'Prima por presentismo del trabajo doméstico: cuarta parte del medio aguinaldo (actualizado 01/07/2026)',
        url: 'https://www.bps.gub.uy/6596/prima-por-presentismo.html',
        publisher: 'BPS',
      },
      {
        label:
          'Canasta de fin de año: $ 3.151 (valor 2025), ingresos menores a $ 20.458 (actualizado 04/12/2025)',
        url: 'https://www.bps.gub.uy/21733/canasta-de-fin-de-ano.html',
        publisher: 'BPS',
      },
      {
        label:
          'Denuncias laborales en la Inspección General del Trabajo: sólo con vínculo vigente; desvinculados y liquidaciones',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/denuncias-laborales',
        publisher: 'MTSS',
      },
      {
        label:
          'Preguntas frecuentes en materia laboral: tickets de alimentación y abandono de trabajo',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/preguntas-frecuentes/materia-laboral',
        publisher: 'MTSS',
      },
      {
        label:
          'IRPF para trabajadores dependientes (11/06/2026): el aguinaldo legal se grava aparte, a la tasa marginal máxima',
        url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-para-trabajadores-dependientes',
        publisher: 'DGI',
      },
    ],
  },
  {
    // El racimo del BPS del sitio cubre once prestaciones y ésta no aparecía en ningún archivo.
    // Es la única donde el beneficiario además se vuelve EMPLEADOR del asistente, que es la parte
    // que las dos fichas oficiales no dicen de frente.
    //
    // Cifras verificadas el 2026-10-23 contra la ficha del BPS (9973, que declaraba su última
    // actualización el 22/10/2026) y la del Sistema Nacional de Cuidados (gub.uy, node/640).
    // Las dos cuentas NUESTRAS van declaradas como tales en el texto: pasar las BPC de los tramos
    // a pesos con la BPC de 2026 ($ 6.864) y resolver el 67 % y el 33 % del subsidio.
    slug: 'asistente-personal-bps-uruguay',
    title: 'Asistente personal del BPS: hasta $ 31.574',
    description:
      'El BPS subsidia hasta 4,6 BPC ($ 31.574,40) por 80 horas mensuales de asistente personal: total hasta 3 BPC de ingreso, 67 % hasta 6 BPC y 33 % hasta 11.',
    tag: 'CUIDADOS',
    updatedAt: '2026-10-23',
    sections: [
      {
        heading: '¿Cuánto paga el BPS por un asistente personal?',
        body: 'El subsidio del Programa de Asistentes Personales es de 4,6 BPC, que el BPS publica como $ 31.574,40 por mes, por un mínimo de 80 horas mensuales. Conviene no leerlo como un sueldo: el mismo monto tiene que cubrir el salario del asistente, los aportes patronales, el aguinaldo y el salario vacacional. La propia ficha publica el salario nominal al lado, $ 24.377 por esas 80 horas con vigencia 1/2026, así que lo que queda para todo lo demás son $ 7.197,40. Y casi nadie lo cobra entero: el porcentaje que pone el programa baja con el ingreso del hogar, y lo que el programa no pone lo pone la familia.',
        table: {
          headers: ['Concepto', 'Monto publicado por el BPS'],
          rows: [
            ['Subsidio total, por mes', '4,6 BPC = $ 31.574,40'],
            ['Salario nominal del asistente, por 80 horas', '$ 24.377 (vigencia 1/2026)'],
            ['Resto, para aportes patronales, aguinaldo y salario vacacional', '$ 7.197,40'],
            ['Horas mensuales que cubre', 'Un mínimo de 80'],
          ],
        },
      },
      {
        heading: 'Quién puede pedirlo, y la franja que queda afuera',
        body: 'Lo primero, porque descarta a mucha gente que llega buscando el trámite: la ficha del BPS acota el programa a personas con dependencia severa «de hasta 29 años de edad o mayores de 80». Entre los 30 y los 79 no hay programa, por más severa que sea la dependencia; no es un papel que falte, es una franja que la prestación deja fuera. Los otros tres requisitos son el nivel de dependencia, que determina un equipo del MIDES en una visita al domicilio y no un certificado que se presente; residir en su domicilio particular dentro del territorio nacional, lo que deja afuera a una persona institucionalizada; y tener ciudadanía natural o legal, o diez años de residencia en el país.',
      },
      {
        heading: 'Cuánto te cubren según el ingreso del hogar',
        body: 'El BPS cubre el total, el 67 %, el 33 % o nada. Los cuatro tramos están publicados sólo en BPC, así que la columna en pesos de la tabla es una cuenta nuestra con la BPC de 2026 ($ 6.864), igual que las dos últimas columnas, que son el 67 % y el 33 % de $ 31.574,40. Lo que importa de esa última columna: cuando la cobertura es parcial, el beneficiario paga la diferencia al asistente personal, y la diferencia es sobre el paquete entero, no sobre el salario. La obligación con el asistente no baja porque baje el subsidio, así que en el tramo del 33 % el hogar pone más plata que el programa.',
        table: {
          headers: [
            'Ingreso del hogar',
            'En pesos (cuenta nuestra)',
            'Cubre el BPS',
            'Queda a tu cargo',
          ],
          rows: [
            ['Hasta 3 BPC por persona', 'Hasta $ 20.592', 'Subsidio total: $ 31.574,40', '$ 0'],
            ['De 3 BPC a 6 BPC', '$ 20.592 a $ 41.184', '67 %: $ 21.154,85', '$ 10.419,55'],
            ['De 6 BPC a 11 BPC', '$ 41.184 a $ 75.504', '33 %: $ 10.419,55', '$ 21.154,85'],
            ['A partir de 11 BPC', 'Más de $ 75.504', '0 %', '$ 31.574,40'],
          ],
        },
      },
      {
        heading: 'El dato que la ficha no resuelve: ¿por persona o por hogar?',
        body: 'La tabla de arriba tiene un agujero que no es nuestro y que conviene conocer antes de hacer cuentas. El BPS la presenta diciendo que «el porcentaje de cobertura variará en función de los ingresos del núcleo familiar» y define ese núcleo como las «personas que vivan bajo el mismo techo», o sea el total del hogar; pero el primer tramo dice «hasta 3 BPC POR PERSONA» y los otros tres no aclaran nada. Las dos lecturas no se parecen: un hogar de cuatro personas con $ 80.000 de ingreso total está en el tramo del subsidio total si se mide por persona ($ 20.000 cada una) y en el de 0 % si se mide sobre el total, porque $ 80.000 pasa las 11 BPC. No encontramos norma que lo resuelva, así que acá no se arbitra: el nivel que vale es el que el BPS informa con los ingresos reales del hogar, después de la visita del MIDES y antes de ir a la oficina.',
      },
      {
        heading: 'Quien recibe el subsidio es el empleador del asistente',
        body: 'Es la parte que ninguna de las dos fichas dice de frente y la que más plata mueve: el subsidio no contrata a nadie, lo contrata el beneficiario, que queda como patrón del asistente personal. Por eso el monto incluye los aportes patronales, el aguinaldo y el salario vacacional, y por eso hay una obligación que el subsidio no cubre nunca, ni con cobertura total: «en caso de despido, la indemnización siempre es a cargo del beneficiario». Vale leer cuánto es esa indemnización antes de contratar, no después, y tener presente que el aguinaldo y el salario vacacional del asistente se rigen por las mismas reglas que los de cualquier trabajador.',
        links: [
          { label: 'Indemnización por despido', to: '/indemnizacion-por-despido-uruguay' },
          { label: 'Salario vacacional', to: '/salario-vacacional-uruguay' },
          {
            label: 'Cuándo se cobra el aguinaldo',
            to: '/cuando-se-cobra-el-aguinaldo-uruguay',
          },
        ],
      },
      {
        heading: 'Lo que esta guía no te puede decir',
        body: 'Tres cosas, y ninguna por falta de ganas. Si la persona califica como dependencia severa: el nivel lo determina el equipo del MIDES en el domicilio y no se publica como puntaje, así que no se puede anticipar desde una pantalla. Cuál de las dos lecturas de los tramos rige: ya está explicado arriba, y publicar una de las dos como si fuera la buena sería hacerle planificar mal a la mitad de los lectores. Y cuánto se espera: ninguna de las dos fichas oficiales publica plazos ni una lista de prioridad, y un plazo inventado es peor que ninguno cuando hay un cuidado de por medio.',
      },
    ],
    steps: [
      {
        name: 'Escribir al Sistema Nacional de Cuidados',
        text: 'La persona o quien la represente escribe a sistemadecuidados@mides.gub.uy. Es el único canal que la ficha oficial publica: no figura un teléfono.',
      },
      {
        name: 'Recibir la visita del MIDES',
        text: 'El Ministerio de Desarrollo Social envía un equipo al domicilio, pregunta por la situación de la persona y determina el nivel de dependencia y si corresponde el servicio.',
      },
      {
        name: 'Conocer el porcentaje de subsidio',
        text: 'Si corresponde, se informa el nivel de subsidio según los ingresos del hogar confirmados por el BPS. Ese es el número con el que se planifica.',
      },
      {
        name: 'Completar el trámite en el BPS',
        text: 'Con el subsidio informado, la persona se dirige a la oficina del BPS de su localidad y completa el trámite para acceder al registro de asistentes personales autorizados.',
      },
    ],
    faqs: [
      {
        q: '¿Cuánto paga el BPS por un asistente personal?',
        a: 'El subsidio total es de 4,6 BPC, que el BPS publica como $ 31.574,40 por mes, por un mínimo de 80 horas mensuales. No es el sueldo del asistente: tiene que cubrir el salario nominal ($ 24.377, vigencia 1/2026), los aportes patronales, el aguinaldo y el salario vacacional.',
      },
      {
        q: '¿Quién puede pedir un asistente personal?',
        a: 'Personas en situación de dependencia severa de hasta 29 años de edad o mayores de 80, que vivan en su domicilio particular dentro del territorio nacional, con ciudadanía natural o legal o diez años de residencia. Entre los 30 y los 79 años el programa no está abierto.',
      },
      {
        q: '¿El subsidio es el mismo para todos?',
        a: 'No. El BPS cubre el total, el 67 %, el 33 % o nada según los ingresos del núcleo familiar medidos en BPC. Cuando la cobertura es parcial, el beneficiario paga la diferencia al asistente personal, y esa diferencia es sobre el paquete entero: $ 10.419,55 en el tramo del 67 % y $ 21.154,85 en el del 33 %.',
      },
      {
        q: '¿Los tramos de ingreso se miden por persona o por el total del hogar?',
        a: 'La ficha del BPS no lo resuelve: introduce la tabla hablando de los ingresos del núcleo familiar y define el núcleo como las personas que viven bajo el mismo techo, pero el primer tramo dice «hasta 3 BPC por persona» y los otros tres no aclaran. Las dos lecturas dan resultados opuestos, así que el nivel que vale es el que el BPS informa con los ingresos reales del hogar.',
      },
      {
        q: '¿Quién es el empleador del asistente personal?',
        a: 'El beneficiario. Por eso el subsidio incluye los aportes patronales, el aguinaldo y el salario vacacional, y por eso la indemnización por despido corre siempre por cuenta del beneficiario, incluso con subsidio total.',
      },
      {
        q: '¿Y si el subsidio me queda en 0 %?',
        a: 'Según el Sistema de Cuidados, la persona igual puede acceder al registro de asistentes personales formados, autorizados y supervisados, pagando ella el servicio.',
      },
      {
        q: '¿Se pueden contratar más de 80 horas?',
        a: 'El programa cubre un mínimo de 80 horas mensuales, que se distribuyen de común acuerdo entre la persona y el asistente. Las horas que el hogar quiera agregar por encima de esas 80 no las cubre el subsidio.',
      },
    ],
    related: [
      { label: 'Jubilación por incapacidad', to: '/jubilacion-por-incapacidad-uruguay' },
      { label: 'Pensión a la vejez', to: '/pension-a-la-vejez-uruguay' },
      { label: 'Vivir con $ 25.000', to: '/vivir-con-25000-pesos-uruguay' },
    ],
    sources: [
      {
        label:
          'Programa de Asistentes Personales: requisitos, horas, subsidio y tabla de cobertura',
        url: 'https://www.bps.gub.uy/9973/programa-de-asistentes-personales.html',
        publisher: 'BPS',
      },
      {
        label: '¿Cómo postularse al Programa de Asistentes Personales?',
        url: 'https://www.gub.uy/sistema-cuidados/node/640',
        publisher: 'Sistema Nacional de Cuidados',
      },
      {
        label: 'Ley 19.353, Sistema Nacional Integrado de Cuidados (art. 8, población objetivo)',
        url: 'https://www.impo.com.uy/bases/leyes/19353-2015',
        publisher: 'IMPO',
      },
    ],
  },
  {
    // 2026-10-24: jubilacion-parcial-uruguay. El hueco era entero: «jubilación parcial» no aparecía
    // en ninguna de las 146 guías ni en ninguna página, teniendo el sitio `/cuando-me-puedo-jubilar-uruguay`,
    // `/jubilacion-por-incapacidad-uruguay`, `/pension-por-sobrevivencia-uruguay` y cuatro guías de AFAP
    // y reforma. Y lo que se lee afuera suele ser el régimen DEROGADO: la Ley 19.160 (del 1/11/2013)
    // la derogó el art. 208 de la Ley 20.130, así que lo vigente es la jubilación parcial flexible del
    // art. 203 de la 20.130 con el Decreto 231/023.
    //
    // Verificado el 2026-10-24 contra la ficha del BPS 9776 (declara última actualización el 09/09/2026,
    // de donde salen el rango de un tercio a la mitad, el ejemplo del 40 %, las cuatro
    // incompatibilidades, el VF 163, el primer día hábil del mes y el 100 % al cesar), el art. 203 de
    // la Ley 20.130 y los arts. 11 a 13 del Decreto 231/023 en IMPO, y la ficha del BPS 20886 para los
    // pasos de la empresa. NINGUNA cifra en pesos: el valor base del suplemento solidario y la
    // jubilación de cada uno se mueven, y el porcentaje es toda la aritmética que la norma fija.
    slug: 'jubilacion-parcial-uruguay',
    title: 'Jubilación parcial: cobrás lo que recortás',
    description:
      'Recortás entre un tercio y la mitad del horario y del sueldo, y el BPS paga la jubilación en ese mismo porcentaje: Ley 20.130, art. 203, y el VF 163.',
    tag: 'JUBILACIÓN',
    updatedAt: '2026-10-24',
    sections: [
      {
        heading: '¿Cuánto cobrás si te jubilás a medias?',
        body: 'La jubilación parcial flexible te deja empezar a cobrar la jubilación sin dejar el trabajo, y la aritmética es una sola: acordás con tu empleador una reducción «de entre una tercera parte y la mitad de la carga horaria semanal o mensual y de la remuneración», y el BPS te paga «una cuota parte de la jubilación total que le correspondería, que será equivalente al porcentaje en que se reduce la remuneración». La propia ficha lo ejemplifica: si reducís la remuneración en un 40 %, cobrás el 40 % del monto de la jubilación. Dos cosas que conviene leer despacio: los dos recortes van juntos —no existe bajar el horario dejando el sueldo igual ni al revés— y el porcentaje se aplica sobre la jubilación ENTERA que te correspondería, que no es tu sueldo ni se parece necesariamente a él.',
        table: {
          headers: ['Lo que acordás recortar', 'Sueldo que seguís cobrando', 'Lo que paga el BPS'],
          rows: [
            ['Un tercio, que es el mínimo', 'Dos tercios del sueldo', 'Un tercio de la jubilación'],
            ['El 40 % del ejemplo del BPS', 'El 60 % del sueldo', 'El 40 % de la jubilación'],
            ['La mitad, que es el máximo', 'La mitad del sueldo', 'La mitad de la jubilación'],
          ],
        },
      },
      {
        heading: 'Lo que el porcentaje no dice: el suplemento solidario y el mínimo',
        body: 'Acá está la parte que el ejemplo del 40 % no muestra, y es la que decide si te conviene. Mientras sigas en actividad, el BPS avisa dos cosas: en las jubilaciones por regímenes jubilatorios anteriores «no se realizará el ajuste al valor mínimo de la jubilación», y en las del Nuevo Sistema Previsional Común «no corresponderá el pago del Suplemento solidario». El decreto dice lo mismo desde el otro lado: el monto es proporcional a la reducción y «no incluirá ninguna partida adicional para alcanzar los montos mínimos de prestación jubilatoria», y la remuneración por esta actividad «será deducible en su totalidad del suplemento solidario», sin el mínimo no deducible que rige en otros casos. O sea que para quien hoy cobraría el mínimo o el suplemento, media jubilación no es la mitad de lo que esperaba: es la mitad de la prestación sin esos complementos. El mismo artículo 13 prevé un incremento del 30 % de esa proporción para las personas sin otros ingresos del literal D del artículo 177 de la Ley 20.130, y sólo cuando lo que suman los dos conceptos queda por debajo del 50 % del valor base del suplemento solidario.',
        links: [{ label: 'Qué es el suplemento solidario', to: '/suplemento-solidario-bps' }],
      },
      {
        heading: 'El acuerdo es con tu empleador, y seis meses no se toca',
        body: 'No es un derecho que se ejerce solo: el decreto exige que la continuación en tiempo parcial «requerirá el acuerdo escrito entre empleador y afiliado», con las condiciones puestas por escrito. Si la empresa no acepta, no hay jubilación parcial flexible, y la norma no da una vía para saltearla. Lo que sí protege al que firma es el plazo: las condiciones acordadas no pueden variar dentro de los seis meses, salvo fuerza mayor o circunstancias que constituyan notoria mala conducta, y si se modifican después hay que fijarlas por un plazo similar. Y hay un detalle que cambia la cuenta de quien ya venía trabajando menos: el recorte no se mide contra lo que hacías el mes pasado sino contra la carga horaria, los días de trabajo y la remuneración del último año de servicios, debidamente actualizados.',
      },
      {
        heading: 'Las cuatro incompatibilidades',
        body: 'La ficha del BPS las lista por nombre, y conviene mirarlas antes de pedir una cita: tres de las cuatro son jubilaciones que YA tenés o estás pidiendo, no situaciones de la empresa. La cuarta es la que deja afuera a mucha gente que llega buscando esto: la jubilación parcial flexible es para trabajadores DEPENDIENTES, así que una actividad por cuenta propia o una afiliación notarial o profesional no entra, aunque recortes las horas.',
        table: {
          headers: ['Situación', 'Jubilación parcial flexible'],
          rows: [
            [
              'Jubilación por imposibilidad física para todo trabajo, o subsidio transitorio por incapacidad parcial',
              'Incompatible',
            ],
            [
              'Jubilación en base a años de trabajo bonificados, con actividad de la misma naturaleza',
              'Incompatible, salvo docentes',
            ],
            ['Jubilación anticipada por extensa carrera laboral', 'Incompatible'],
            ['Actividad no dependiente, o afiliación notarial o profesional', 'Incompatible'],
          ],
        },
      },
      {
        heading: 'El trámite, y el número que la empresa tiene que poner',
        body: 'El trámite empieza como cualquier jubilación —por la solicitud de jubilación— y el acuerdo con la empresa se presenta después de iniciada, en la oficina del BPS donde se está haciendo. Recién ahí aparece la fecha: el BPS les informa a los dos por correo electrónico el momento a partir del cual se puede iniciar la reducción, «que siempre debe ser desde el primer día hábil del mes». Por eso un acuerdo firmado un 12 no arranca ese día. Lo último es de la empresa y es el error más fácil de cometer: tiene que modificar el vínculo funcional del trabajador a «163 - Jubilación parcial flexible» en Modificar actividad, y mantener ese VF 163 en la declaración mensual de nómina.',
      },
      {
        heading: 'Cuando dejás de trabajar, el 100 % hay que pedirlo',
        body: 'La prestación vive «hasta el cese de la actividad», y lo que sigue no es automático: «una vez cesante, el beneficiario debe solicitar el 100 % del monto jubilatorio». Es un trámite más, y no pedirlo es quedarse cobrando la cuota parte. La garantía que el BPS escribe al lado es la que vuelve reversible la decisión: «la asignación jubilatoria no podrá ser inferior a la que le hubiera correspondido», así que haber pasado por el régimen parcial no puede dejarte con una jubilación más baja que la que te daba jubilarte entero.',
      },
      {
        heading: 'Y lo que leíste en otra parte: la Ley 19.160 está derogada',
        body: 'Si encontraste una página que habla de «jubilación parcial» sin la palabra flexible y con un único empleador, es la Ley 19.160 del 1/11/2013, y la derogó el artículo 208 de la Ley 20.130 con una salvedad escrita: «las situaciones jurídicas constituidas a su amparo continuarán rigiéndose por sus disposiciones». O sea que sigue valiendo para quien ya estaba adentro, y no para quien pregunta hoy. Las diferencias no son de redacción: el artículo 2 de la 19.160 sólo comprendía a quien trabajaba únicamente como dependiente «para un único empleador» con afiliación «Industria y Comercio» o «Rural o Doméstico», y el artículo 3 circunscribía el régimen a la solidaridad intergeneracional del BPS y determinaba el cese de la aportación al régimen de ahorro individual obligatorio de la Ley 16.713.',
      },
      {
        heading: 'Lo que esta guía no te puede decir',
        body: 'Tres cosas, y ninguna por falta de ganas. Cuánto es tu jubilación entera: depende de tu historia laboral y de tu generación, así que el porcentaje de acá hay que aplicarlo sobre el monto que el BPS te estime, no sobre una cifra de ejemplo. Si tu empleador va a aceptar: la norma pide el acuerdo escrito y no obliga a nadie a firmarlo. Y cuánto es en pesos el incremento del 30 % del artículo 13: se mide contra el valor base del suplemento solidario, que se actualiza, y publicar un número viejo al lado de una decisión de este tamaño es peor que no publicarlo.',
        links: [
          { label: '¿Cuándo me puedo jubilar?', to: '/cuando-me-puedo-jubilar-uruguay' },
          {
            label: 'Cómo funciona la jubilación y la AFAP',
            to: '/guias/jubilacion-y-afap-como-funciona-uruguay',
          },
        ],
      },
    ],
    steps: [
      {
        name: 'Confirmar que configurás causal',
        text: 'La jubilación parcial flexible exige configurar causal de jubilación, salvo las incompatibilidades que la ficha del BPS lista. Sin causal no hay nada que recortar.',
      },
      {
        name: 'Iniciar la solicitud de jubilación',
        text: 'El trámite empieza por la solicitud de jubilación común, no por un trámite propio: la jubilación parcial flexible se pide dentro de esa solicitud.',
      },
      {
        name: 'Firmar el acuerdo con la empresa',
        text: 'El acuerdo escrito fija la reducción del horario y de la remuneración, entre una tercera parte y la mitad, y lo firman el trabajador y la empresa. El BPS publica el formulario.',
      },
      {
        name: 'Presentarlo en la oficina donde se hace la solicitud',
        text: 'El trabajador lo entrega en la oficina del BPS donde está haciendo la solicitud de jubilación. El BPS les avisa por correo a los dos desde cuándo puede empezar la reducción.',
      },
      {
        name: 'La empresa pone el VF 163',
        text: 'Cuando la reducción empieza —siempre desde el primer día hábil de un mes—, la empresa modifica el vínculo funcional a 163 y lo mantiene en la declaración mensual de nómina.',
      },
    ],
    faqs: [
      {
        q: '¿Puedo jubilarme y seguir trabajando en el mismo empleo?',
        a: 'Sí, por la jubilación parcial flexible de la Ley 20.130 (art. 203): es compatible con el desempeño de actividades de la misma afiliación, para trabajadores dependientes, siempre que acordés con el empleador recortar el horario y el sueldo.',
      },
      {
        q: '¿Cuánto tengo que recortar?',
        a: 'Entre una tercera parte y la mitad, tanto de la carga horaria como de la remuneración. El mínimo de un tercio está en el art. 203 de la Ley 20.130 y el tope de la mitad lo pone el Decreto 231/023 (art. 11.1).',
      },
      {
        q: '¿Qué parte de la jubilación cobro?',
        a: 'El mismo porcentaje en que se reduce la remuneración: con un recorte del 40 % cobrás el 40 % del monto de la jubilación que te correspondería entera. No es un porcentaje del sueldo.',
      },
      {
        q: '¿Me pagan el suplemento solidario mientras trabajo?',
        a: 'No. Mientras te mantengas en actividad, en las jubilaciones del Nuevo Sistema Previsional Común no corresponde el pago del suplemento solidario, y en las de regímenes anteriores no se hace el ajuste al valor mínimo de la jubilación. El decreto agrega que la remuneración por esta actividad se deduce en su totalidad del suplemento.',
      },
      {
        q: '¿Mi empleador puede decir que no?',
        a: 'Sí. La continuación en tiempo parcial requiere el acuerdo escrito entre empleador y afiliado, y la norma no prevé una vía para acceder sin ese acuerdo. Una vez firmado, las condiciones no pueden variar dentro de los seis meses, salvo fuerza mayor o notoria mala conducta.',
      },
      {
        q: '¿Qué pasa cuando dejo de trabajar?',
        a: 'La prestación va hasta el cese de la actividad y después hay que solicitar el 100 % del monto jubilatorio: no se ajusta solo. La asignación no puede ser inferior a la que te hubiera correspondido.',
      },
      {
        q: '¿Sigue vigente la jubilación parcial de la Ley 19.160?',
        a: 'No para quien pregunta hoy: la Ley 20.130 la derogó en su art. 208, aunque las situaciones jurídicas constituidas a su amparo siguen rigiéndose por sus disposiciones. Lo vigente es la jubilación parcial flexible.',
      },
    ],
    related: [
      { label: '¿Cuándo me puedo jubilar?', to: '/cuando-me-puedo-jubilar-uruguay' },
      { label: 'Suplemento solidario', to: '/suplemento-solidario-bps' },
      { label: 'Trabajar estando jubilado', to: '/guias/trabajar-estando-jubilado-uruguay' },
      { label: 'IASS: impuesto a las jubilaciones', to: '/iass-uruguay' },
    ],
    sources: [
      {
        label:
          'Jubilación parcial flexible: condiciones, el ejemplo del 40 %, incompatibilidades, VF 163 y el 100 % al cesar',
        url: 'https://www.bps.gub.uy/9776/jubilacion-parcial.html',
        publisher: 'BPS',
      },
      {
        label:
          'Ley 20.130, art. 203: jubilación parcial flexible y la reducción de al menos un tercio',
        url: 'https://www.impo.com.uy/bases/leyes/20130-2023/203',
        publisher: 'IMPO',
      },
      {
        label:
          'Decreto 231/023, arts. 11 a 13: el tope de la mitad, el acuerdo escrito, los seis meses y el monto',
        url: 'https://www.impo.com.uy/bases/decretos/231-2023',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 19.160, derogada por el art. 208 de la Ley 20.130 (con las situaciones ya constituidas a salvo)',
        url: 'https://www.impo.com.uy/bases/leyes/19160-2013',
        publisher: 'IMPO',
      },
      {
        label: 'Qué debe hacer la empresa: el acuerdo, el registro y el VF 163 en la nómina',
        url: 'https://www.bps.gub.uy/20886/un-trabajador-de-mi-empresa-quiere-reducir-su-jornada-de-trabajo-y-acceder-a-una-jubilacion-parcial-flexible-que-debo-hacer.html',
        publisher: 'BPS',
      },
    ],
  },
  {
    // POR QUÉ EXISTE: `/asignacion-familiar-uruguay` explica las dos asignaciones familiares y
    // cuánto paga cada una, pero medido hoy con grep sobre `pages/` y `utils/` el sitio tenía CERO
    // menciones de «ayuda extraordinaria» y ninguna de la asignación DOBLE. O sea que el hogar que
    // más cobra —el que tiene un hijo con discapacidad— no encontraba su caso en ninguna página, y
    // es el caso donde la diferencia de plata y la fecha límite importan más.
    //
    // Verificado el 2026-11-04 contra tres fichas del BPS (5470 «Asignación familiar», que declara
    // última actualización el 03/06/2026; 23669 «¿A quiénes les corresponde Asignación familiar
    // doble?», 05/12/2025; y 3540 «Plan de equidad», 11/09/2026) y los textos vigentes en IMPO del
    // Decreto-Ley 15.084 y de la Ley 18.227.
    //
    // LO QUE NO SE PUBLICA, y está escrito en la última sección de la guía: el monto de las ayudas
    // extraordinarias (la ficha del BPS dice que existen y para qué son, pero no publica un importe
    // vigente), el monto del art. 4 literal C de la Ley 18.227 como si fuera de hoy (está escrito
    // en pesos de 2007) y cualquier umbral numérico de vulnerabilidad del Plan de Equidad, por el
    // mismo motivo que ya tiene escrito `utils/asignacionFamiliar.ts`.
    slug: 'asignacion-familiar-doble-uruguay',
    title: 'Asignación familiar doble por discapacidad',
    description:
      'El BPS paga doble por discapacidad: $ 2.694 por mes en la contributiva o $ 3.837,89 fijos del Plan de Equidad (1/2026). Se pide antes de los 18 años.',
    tag: 'BPS',
    updatedAt: '2026-11-04',
    sections: [
      {
        heading: '¿Cuánto es la asignación familiar doble?',
        body: 'En el régimen contributivo —el que se genera por trabajar, el del Decreto-Ley 15.084— la ficha del BPS lo dice en una línea: «Las personas con discapacidad tendrán derecho a la asignación familiar doble, de por vida o hasta que perciban otra prestación del BPS». El doble de qué, lo publica la misma ficha: con vigencia 1/2026 la asignación simple es de $ 1.347 por mes por beneficiario si los ingresos del hogar no pasan de $ 50.502, y de $ 674 si no pasan de $ 84.688. Duplicar esos dos valores es toda la cuenta, y la hacemos acá para que esté a la vista: $ 2.694 y $ 1.348. Los importes son los publicados por el BPS y la multiplicación es nuestra; la liquidación y su redondeo son del BPS. Y como son pesos, caducan: se ajustan en las mismas oportunidades que las remuneraciones de la Administración Central, así que el número vale con su vigencia al lado y no solo.',
        table: {
          headers: [
            'Tope de ingresos del hogar',
            'Asignación simple (1/2026)',
            'Doble, por discapacidad',
          ],
          rows: [
            ['Hasta $ 50.502', '$ 1.347 por mes', '$ 2.694 por mes'],
            ['Hasta $ 84.688', '$ 674 por mes', '$ 1.348 por mes'],
            ['Por encima de $ 84.688', 'No corresponde', 'No corresponde'],
          ],
        },
      },
      {
        heading: 'Las dos condiciones que deciden: el certificado y los 18 años',
        body: 'La ficha del BPS pone dos requisitos y el segundo es una fecha límite que no se recupera: «Los niños deben contar con certificado de la Comisión Honoraria del Centro Martínez Visca (ex Patronato)» y «deben solicitarla antes de cumplir los 18 años de edad». Quien llega después de ese cumpleaños no entra por esta puerta, y por eso conviene no dejarlo para cuando el trámite «haga falta». La duración, en cambio, es lo más generoso que tiene esta prestación, y no la inventa el BPS: el numeral 3 del artículo 5 del Decreto-Ley 15.084 extiende el beneficio «De por vida o hasta que perciba otra prestación de la seguridad social, cuando el beneficiario padezca de una incapacidad síquica o física tal que impida su incorporación a todo tipo de tarea remunerada». Hay además una bifurcación que la ficha escribe en dos frases y que vale leer despacio, porque reparte el mismo derecho en dos cosas muy distintas: «Si no perciben pensión por invalidez, tendrán derecho a una asignación especial de por vida» y «De lo contrario, podrán acceder a una asignación simple hasta los 15 años».',
      },
      {
        heading: 'En el Plan de Equidad no es doble: es un monto fijo, y más alto',
        body: 'La otra asignación familiar, la del Plan de Equidad de la Ley 18.227, no duplica nada: tiene su propio valor para estos beneficiarios y con vigencia 1/2026 es de $ 3.837,89 por cada beneficiario con discapacidad, contra $ 2.686,51 del beneficiario en gestación, menor de 5 años o escolar. Y trae tres diferencias que no son de monto. La primera es que ese importe no se diluye: la ficha dice que «El monto es fijo para beneficiarios que padezcan incapacidad física o psíquica», mientras que para el resto varía según la cantidad de beneficiarios del hogar y el nivel educativo. La segunda es que la exigencia de asistir a una institución educativa rige «a excepción de las personas con discapacidad». La tercera es la revisión: «Los mayores de 18 años de edad con discapacidad deberán asistir a revisión médica cada tres años», que es el mismo máximo que fija el literal D del artículo 6 de la ley, y que también admite acreditar la discapacidad psíquica de niños y adolescentes con el certificado del Registro creado por la Ley 13.711 además del de los servicios médicos del BPS. Lo que no se puede es sumar las dos: la ficha del Plan de Equidad dice que «Es incompatible con cualquier otro tipo de asignación familiar» y el artículo 9 de la Ley 18.227 la declara incompatible con las del Decreto-Ley 15.084, dejando al beneficiario la opción de pasarse a este régimen en cualquier momento. Las cifras de al lado no son una recomendación: al Plan de Equidad se entra por una determinación de vulnerabilidad socioeconómica que hace el BPS, no eligiendo la columna más alta.',
        table: {
          headers: ['', 'Contributiva (DL 15.084)', 'Plan de Equidad (Ley 18.227)'],
          rows: [
            ['Monto con discapacidad (1/2026)', '$ 2.694 o $ 1.348 por mes', '$ 3.837,89 por mes'],
            ['Cómo se llega al monto', 'El doble de la asignación simple', 'Valor propio, fijo'],
            ['Baja si hay más hijos en el hogar', 'No', 'No, para este beneficiario'],
            ['Se genera por', 'Trabajar o haber trabajado', 'Vulnerabilidad socioeconómica'],
            ['Las dos juntas', 'Incompatibles', 'Incompatibles'],
          ],
        },
        links: [
          {
            label: 'Las dos asignaciones familiares, lado a lado',
            to: '/asignacion-familiar-uruguay',
          },
        ],
      },
      {
        heading: 'El otro caso de doble: los nacimientos múltiples',
        body: 'La discapacidad no es el único caso. La ficha del BPS que contesta a quiénes les corresponde la asignación doble nombra dos, y el segundo es acotado y con fecha: también corresponde, en el caso de «nacimientos múltiples (dos hijos o más)», «para niños y niñas nacidos antes del 1.º de agosto de 2024, que tengan entre 6 y 12 años». Es una ventana que se cierra sola con el calendario, así que si el nacimiento múltiple es posterior a esa fecha, lo que corresponde es la asignación común y no esta.',
      },
      {
        heading: 'Lo que esta guía no publica, y por qué',
        body: 'Tres cosas, a propósito. La primera son las ayudas extraordinarias: la ficha del BPS dice que las personas con discapacidad «tienen derecho a percibir ayudas económicas, destinadas a favorecer su inserción social, educativa y cultural», pero no publica un importe vigente, y los montos que circulan son de 2022. Decimos que existen y mandamos a preguntarlas; no inventamos la cifra. La segunda es el artículo 4 literal C de la Ley 18.227, que sí fija un monto propio para los beneficiarios con incapacidad, pero escrito en pesos de 2007 y ajustado desde entonces: ese número no sirve como el de hoy y por eso acá va el que publica el BPS. Y la tercera es de dónde sale la duplicación en el régimen contributivo: la afirma el BPS, que es el organismo que liquida, y el texto del Decreto-Ley 15.084 que consultamos no la contiene —lo que sí contiene es la duración de por vida del numeral 3 del artículo 5—. Lo decimos así, con la fuente de cada mitad, en vez de atribuirle a la ley una frase que no leímos en ella.',
      },
    ],
    faqs: [
      {
        q: '¿Cuánto es la asignación familiar doble en 2026?',
        a: 'En el régimen contributivo, $ 2.694 por mes por beneficiario si los ingresos del hogar no pasan de $ 50.502, y $ 1.348 si no pasan de $ 84.688: son el doble de los $ 1.347 y $ 674 que publica el BPS con vigencia 1/2026. En el Plan de Equidad no se duplica nada y el valor propio del beneficiario con discapacidad es de $ 3.837,89 por mes, también con vigencia 1/2026. Los tres son pesos y se ajustan, así que verificá la vigencia antes de hacer cuentas.',
      },
      {
        q: '¿Hasta cuándo se puede pedir?',
        a: 'Antes de cumplir los 18 años. Lo dicen las dos fichas del BPS, la del régimen contributivo y la del Plan de Equidad, y es una fecha límite para SOLICITARLA: una vez otorgada, el beneficio es de por vida o hasta que la persona perciba otra prestación del BPS si no tiene derecho a pensión por invalidez.',
      },
      {
        q: '¿Qué certificado hay que presentar?',
        a: 'El de la Comisión Honoraria del Centro Martínez Visca (ex Patronato), que es el que nombran las dos fichas del BPS. En el Plan de Equidad, el literal D del artículo 6 de la Ley 18.227 agrega que la discapacidad se acredita con certificado de los servicios médicos del BPS y que, para la discapacidad psíquica de niños y adolescentes, también sirve el certificado del Registro creado por la Ley 13.711, con revisiones periódicas como máximo cada tres años.',
      },
      {
        q: '¿Se pueden cobrar las dos asignaciones familiares a la vez?',
        a: 'No. La ficha del Plan de Equidad dice que «Es incompatible con cualquier otro tipo de asignación familiar», y el artículo 9 de la Ley 18.227 declara su prestación incompatible con las del Decreto-Ley 15.084. El mismo artículo deja optar por el Plan de Equidad en cualquier momento, pero es una opción entre una y otra, no una suma.',
      },
      {
        q: '¿Y si el hijo ya cobra pensión por invalidez?',
        a: 'Cambia el derecho. La ficha del BPS lo separa en dos frases: si no perciben pensión por invalidez «tendrán derecho a una asignación especial de por vida»; «De lo contrario, podrán acceder a una asignación simple hasta los 15 años». No es la misma prestación ni la misma duración, así que antes de contar con la doble conviene chequear en el BPS cuál de las dos situaciones es la tuya.',
      },
    ],
    related: [
      {
        label: 'Asignación familiar: cuánto es y quién la cobra',
        to: '/asignacion-familiar-uruguay',
      },
      { label: 'Jubilación por incapacidad', to: '/jubilacion-por-incapacidad-uruguay' },
      { label: 'Pensión por sobrevivencia', to: '/pension-por-sobrevivencia-uruguay' },
      { label: 'Certificados del BPS', to: '/certificados-bps-uruguay' },
    ],
    sources: [
      {
        label:
          'Asignación familiar: «Las personas con discapacidad tendrán derecho a la asignación familiar doble, de por vida o hasta que perciban otra prestación del BPS», el certificado del Centro Martínez Visca, el plazo de los 18 años, la bifurcación por pensión de invalidez, las ayudas extraordinarias y los montos de $ 1.347 y $ 674 con vigencia 1/2026 (ficha con última actualización del 03/06/2026)',
        url: 'https://www.bps.gub.uy/5470/asignacion-familiar.html',
        publisher: 'BPS',
      },
      {
        label:
          '¿A quiénes les corresponde Asignación familiar doble?: los dos casos, incluido el de nacimientos múltiples «para niños y niñas nacidos antes del 1.º de agosto de 2024, que tengan entre 6 y 12 años» (ficha con última actualización del 05/12/2025)',
        url: 'https://www.bps.gub.uy/23669/a-quienes-les-corresponde-asignacion-familiar-doble.html',
        publisher: 'BPS',
      },
      {
        label:
          'Plan de equidad: «$ 3.837,89 por cada beneficiario con discapacidad» y «$ 2.686,51 por un beneficiario en gestación, menor de 5 años o escolar» con vigencia 1/2026, «El monto es fijo para beneficiarios que padezcan incapacidad física o psíquica», la asistencia educativa «a excepción de las personas con discapacidad», la revisión médica cada tres años desde los 18 y «Es incompatible con cualquier otro tipo de asignación familiar» (ficha con última actualización del 11/09/2026)',
        url: 'https://www.bps.gub.uy/3540/plan-de-equidad.html',
        publisher: 'BPS',
      },
      {
        label:
          'Decreto-Ley 15.084, art. 5 numeral 3 (texto vigente): «De por vida o hasta que perciba otra prestación de la seguridad social, cuando el beneficiario padezca de una incapacidad síquica o física tal que impida su incorporación a todo tipo de tarea remunerada». El texto consultado no contiene la duplicación del monto',
        url: 'https://www.impo.com.uy/bases/decretos-ley/15084-1980/5',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.227: art. 4 literal C (monto propio para beneficiarios con incapacidad, escrito en pesos de 2007), art. 6 literal D (certificación por los servicios médicos del BPS o por el Registro de la Ley 13.711, con revisiones «como máximo cada tres años») y art. 9 (incompatibilidad con el Decreto-Ley 15.084 y opción en cualquier momento)',
        url: 'https://www.impo.com.uy/bases/leyes/18227-2007',
        publisher: 'IMPO',
      },
    ],
  },
  {
    // POR QUÉ EXISTE: ver la nota del encabezado. Es la pregunta que el hogar que contrata hace una
    // vez y no vuelve a hacer, y la que más fácil se contesta mal, porque hay DOS fuentes oficiales
    // con números distintos: el MTSS publica los mínimos «de referencia» al 30/6/2026 del acuerdo
    // del 5/12/2025 y el BPS publica los que rigen hoy. Acá va el del BPS, que es el que emite la
    // factura, y la diferencia se cuenta en voz alta en la primera sección.
    slug: 'trabajo-domestico-uruguay',
    title: `Trabajo doméstico: $ ${minimo('general')} por 44 horas`,
    description: `Mínimos del Grupo 21 hasta el 31/12/2026: $ ${minimo('general')} general, $ ${minimo('cocina')} cocina y $ ${minimo('cuidados')} cuidados por 44 horas. Al BPS, 15 % y 7,5 %.`,
    tag: 'TRABAJO',
    updatedAt: '2026-11-08',
    sections: [
      {
        heading: '¿Cuánto hay que pagar como mínimo?',
        body: `Desde el 1.º de julio de 2026 el sector tiene tres categorías y cada una su propio mínimo, según cuál sea la tarea PRINCIPAL de la jornada —el 50 % más una hora, dice el BPS—, no según todo lo que la persona haga. Los valores que rigen ${DOMESTIC_WORK_WAGE_PERIOD.label} los publica el comunicado R 14/2026 del BPS, y son los de la tabla. Dos avisos antes de usarlos. El primero: el mensual y el por hora se publican por separado y no se derivan uno del otro, así que para una jornada de menos de 44 horas semanales la cuenta va con el valor por hora o con una regla de tres sobre el mensual, nunca con el mensual entero. El segundo es una discrepancia real entre dos fuentes oficiales, y conviene saberla: la página del MTSS sigue publicando los mínimos «de referencia» al 30 de junio de 2026 que fijó el acuerdo del 5 de diciembre de 2025 —$ 32.875 para cocina y $ 33.935 para cuidados—, que son anteriores al ajuste de julio. Acá publicamos los del BPS porque es el organismo que liquida y emite la factura, y lo decimos en vez de elegir en silencio. Desde el 1.º de enero de 2027 esos mínimos suben de nuevo, con el ajuste que fijó el acta del 6 de julio de 2026: los montos nuevos están en la guía del aumento salarial de enero.`,
        table: {
          headers: [
            'Categoría',
            `Mensual por 44 h (${DOMESTIC_WORK_WAGE_PERIOD.label})`,
            'Por hora',
          ],
          rows: DOMESTIC_WORK_CATEGORIES.map(category => [
            category.name,
            `$ ${uyu(category.monthlyUyu)}`,
            `$ ${uyu(category.hourlyUyu)}`,
          ]),
        },
        links: [{ label: 'Aumento salarial de enero 2027', to: '/guias/aumento-salarial-uruguay' }],
      },
      {
        heading: 'Qué tarea cae en cada categoría',
        body: `La categoría no la elige el hogar: la decide la tarea principal, y el BPS asignó de oficio la categoría general a todas las personas que ya estaban activas al 1.º de julio de 2026, así que si la tarea principal es cocina o cuidados hay que modificarla en el trámite de trabajo doméstico. Quien está en una categoría puede hacer tareas de las categorías de menor remuneración; al revés no, porque entonces la tarea principal pasó a ser otra. Hay dos bordes que el MTSS escribe con nombre propio y valen más que cualquier resumen: servir comida ya preparada o lavar la vajilla no convierten la tarea en cocina, y cocinar o cuidar hasta el 50 % del tiempo trabajado sigue siendo categoría general.`,
        table: {
          headers: ['Categoría', 'Qué comprende'],
          rows: DOMESTIC_WORK_CATEGORIES.map(category => [category.name, category.tasks]),
        },
      },
      {
        heading: 'Lo que se paga además del sueldo',
        body: 'El mínimo de la tabla es el sueldo, no el costo. Arriba de eso van siete cosas y ninguna es opcional: el aguinaldo, que se paga en dos fracciones, en junio y en diciembre; la licencia anual de 20 días continuos por año completo, o 1,67 días por mes cada 25 días trabajados; el salario vacacional, que se paga ANTES de la licencia y no después; el salario vacacional complementario, una suma adicional equivalente al 15 % del salario vacacional vigente; la prima por presentismo, que se abona junto con el aguinaldo y es la cuarta parte de este si no hubo inasistencias en el semestre —se prorratea mes a mes, y las faltas por enfermedad, huelga o licencias autorizadas no la hacen perder—; la prima por antigüedad, del 0,5 % por año trabajado con tope de 10 años, ajustable cada 1.º de enero; y la compensación por nocturnidad, del 15 % entre las 22:00 y las 6:00, que sube al 20 % si en ese horario se trabajan 5 horas o más. El 19 de agosto, Día de la Trabajadora y el Trabajador Doméstico, es feriado pago. Sin retiro se agregan dos obligaciones que no son dinero: alimentación completa y una habitación privada, amueblada e higiénica.',
        links: [
          {
            label: 'Cómo se calcula el aguinaldo',
            to: '/guias/como-se-calcula-el-aguinaldo-uruguay',
          },
          {
            label: 'Licencia y salario vacacional',
            to: '/guias/licencia-y-salario-vacacional-uruguay',
          },
        ],
      },
      {
        heading: 'El cuadro de aportes del BPS',
        body: 'Los aportes se calculan sobre la remuneración nominal REAL, que no puede ser menor al mínimo del laudo, e incluyen las demás partidas que correspondan, como la prima por antigüedad. El cuadro de abajo es el de la guía de afiliación y aportación del BPS de junio de 2026. Tres lecturas que no se ven mirando los porcentajes. La primera: el seguro de accidentes del BSE ya no es una póliza aparte que haya que ir a contratar, viene en la misma factura mensual del BPS con una tasa del 1,87 % desde julio de 2025, y la cobertura es automática para toda persona registrada. La segunda: Fonasa es el único concepto que no tiene un número cerrado, porque la tasa personal va del 3 % al 8 % según cónyuge o concubino, hijos a cargo y si la remuneración pasa de 2,5 BPC, y la patronal lleva además el complemento de cuota mutual. La tercera: si corresponde, el hogar empleador también es agente de retención del IRPF. Por eso acá no hay un total «lo que sale por mes»: ese número depende del caso y escribirlo sería inventarlo.',
        table: {
          headers: ['Concepto', 'Aporte personal', 'Aporte patronal'],
          rows: DOMESTIC_WORK_CONTRIBUTIONS.map(row => [row.concept, row.personal, row.employer]),
        },
      },
      {
        heading: 'El alta tiene fecha, y vencerla cuesta 1 UR',
        body: 'La inscripción no es un trámite que se pueda hacer después. El BPS lo pone en plazos: la afiliación del titular y el ingreso de la persona trabajadora, desde 10 días corridos antes del comienzo de la actividad y hasta el día de ingreso —o sea que cuando empieza a trabajar ya tiene que estar registrada—, y el egreso, hasta 5 días hábiles después. Vencido el plazo se genera una multa de 1 UR por la afiliación fuera de fecha y otra por el ingreso o egreso tardío. Si es el primer trabajador, el registro del empleador se hace en la misma gestión, por única vez, y sólo hace falta el usuario personal BPS, que se obtiene con la cédula en Abitab, Red Pagos, ANDA o en cualquier sucursal del organismo. Después, dos obligaciones mensuales: entregar copia del recibo de sueldo en cada pago, que es la constancia laboral de la persona trabajadora, y pagar la factura que el BPS calcula con los jornales y salarios declarados. Y una que viene de la ley de inclusión financiera: a las personas registradas como mensuales el sueldo se les paga por medios electrónicos, con una excepción acotada para el empleador que al 31 de diciembre de 2017 ya percibía jubilación, pensión o retiro.',
      },
      {
        heading: 'Las horas y los descansos los fija la ley, no el acuerdo',
        body: 'El Consejo de Salarios fija cuánto; la Ley 18.065 fija el resto, y lo escribió en horas. Su artículo 2 limita la jornada «en un máximo legal de ocho horas diarias, y de cuarenta y cuatro horas semanales» y su artículo 4 dice que el descanso semanal «será de treinta y seis horas ininterrumpidas, que comprenderá todo el día domingo, pudiendo acordar las partes el día de la semana en que se gozará el descanso restante». El descanso intermedio depende del régimen y no es un detalle: con retiro son 30 minutos pagados como trabajo efectivo, y sin retiro un mínimo de dos horas que no se pagan pero de las que la persona dispone libremente. Sin retiro hay además un descanso nocturno de nueve horas continuas que el empleador no puede interrumpir. Dos cosas más de la misma ley: la indemnización por despido se gana desde los 90 días corridos de iniciada la relación laboral, tanto para mensuales como para jornaleros, y la edad mínima es de 18 años, con autorización del INAU desde los 15 por razones fundadas. Sobre el despido en el embarazo la ley remite a una indemnización especial, que el BPS cuantifica en 6 sueldos, desde la notificación del embarazo y hasta 180 días después del reintegro de la licencia por maternidad.',
        table: {
          headers: ['Lo que fija la ley', 'Valor', 'Ley 18.065'],
          rows: DOMESTIC_WORK_LEGAL_LIMITS.map(limit => [limit.label, limit.value, limit.article]),
        },
      },
      {
        heading: 'La cobertura de salud tiene un mínimo de actividad',
        body: `Registrar no alcanza por sí solo para que la persona entre al Seguro Nacional de Salud: el BPS pide un mínimo de ${DOMESTIC_WORK_HEALTH_MINIMUM.jornales} jornales o ${DOMESTIC_WORK_HEALTH_MINIMUM.monthlyHours} horas mensuales, o una remuneración mayor o igual a 1,25 bases de prestación y contribución (BPC). Se cumple con cualquiera de las tres. Y se puede llegar sumando empleadores: en ese caso cada uno aporta su parte proporcional del complemento de cuota mutual, pero si los mínimos ya se alcanzan con UN empleador, es ese el que debe otorgar la cobertura y no hay acumulación posible. Un hogar que no llega a esos mínimos puede igual darle el beneficio haciéndose cargo del complemento. La cobertura alcanza a los hijos menores de 18 años o mayores con discapacidad, propios o del cónyuge o concubino, y al cónyuge o concubino que no tenga cobertura propia. El umbral va en BPC y no en pesos a propósito: la BPC se ajusta y un literal envejece mal.`,
        links: [{ label: 'Cuánto vale la BPC hoy', to: '/indicadores/bpc' }],
      },
      {
        heading: 'Lo que esta guía no publica, y por qué',
        body: 'Cuatro cosas, a propósito. La primera es el total: no decimos «contratar sale tanto por mes», porque la suma depende de la cobertura de salud, de la prima por antigüedad, de la nocturnidad y del IRPF que pueda corresponder, y un total promedio no describe a ningún hogar. La segunda es Fonasa en pesos, por lo mismo: su tasa personal tiene seis combinaciones y la patronal lleva un complemento que depende del valor de la cuota mutual. La tercera es el mínimo de la categoría general al 30 de junio de 2026: el MTSS publica los de cocina y cuidados de ese corte y no el de general, así que no completamos el que falta. Y la cuarta son los ejemplos de aportación que el BPS trae en su folleto: están calculados sobre sueldos nominales muy por debajo de los mínimos vigentes —$ 4.628, $ 7.267 y $ 23.920—, así que sirven para ver el mecanismo y no como referencia de lo que paga un hogar hoy.',
      },
    ],
    faqs: [
      {
        q: '¿Cuál es el salario mínimo del trabajo doméstico en Uruguay?',
        a: `Depende de la categoría, y las tres rigen ${DOMESTIC_WORK_WAGE_PERIOD.label}: $ ${minimo('general')} mensuales por 44 horas semanales en la categoría general, $ ${minimo('cocina')} en cocina y $ ${minimo('cuidados')} en cuidados, según el comunicado R 14/2026 del BPS. Por hora, para jornaleros, son $ 169, $ 178 y $ 184. Son pesos y se ajustan, así que verificá la vigencia antes de hacer cuentas.`,
      },
      {
        q: '¿Cuánto se paga de aportes al BPS por una trabajadora doméstica?',
        a: 'El aporte jubilatorio es del 22,5 % en total: 15 % que se le descuenta a la persona trabajadora y 7,5 % a cargo del hogar. Arriba de eso, FRL 0,10 % cada parte, el seguro de accidentes del BSE al 1,87 % patronal —que viene en la misma factura del BPS—, el fondo de garantía de créditos laborales al 0,025 % patronal y el fondo social al 0,03 % por parte, que es opcional. Fonasa no tiene un número único: la tasa personal va del 3 % al 8 % según cónyuge e hijos a cargo y la remuneración, y la patronal es 5 % más el complemento de cuota mutual.',
      },
      {
        q: '¿Cuándo hay que inscribirla en el BPS?',
        a: 'Antes de que empiece a trabajar: el plazo va desde 10 días corridos antes del comienzo de la actividad y hasta el día de ingreso, y cuando empieza ya debe estar registrada. La baja, hasta 5 días hábiles después del egreso. Fuera de plazo el BPS aplica una multa de 1 UR por la afiliación tardía del titular y otra por el ingreso o egreso tardío del trabajador.',
      },
      {
        q: '¿Cuántas horas puede trabajar y qué descansos le corresponden?',
        a: 'La Ley 18.065 limita la jornada a 8 horas diarias y 44 semanales. El descanso semanal es de 36 horas ininterrumpidas que comprenden todo el domingo, y las partes acuerdan el día del descanso restante. El descanso intermedio es de 30 minutos pagados en el régimen con retiro y de un mínimo de 2 horas, no remuneradas, sin retiro. Sin retiro hay además un descanso nocturno de 9 horas continuas que no se puede interrumpir.',
      },
      {
        q: '¿Con cuántas horas accede a la mutualista?',
        a: `Con un mínimo de ${DOMESTIC_WORK_HEALTH_MINIMUM.jornales} jornales o ${DOMESTIC_WORK_HEALTH_MINIMUM.monthlyHours} horas mensuales, o una remuneración mayor o igual a 1,25 BPC; cualquiera de las tres alcanza. Los mínimos se pueden llegar a cumplir sumando varios empleadores, y en ese caso cada uno aporta proporcionalmente el complemento de cuota mutual. Si ya se alcanzan con un solo empleador, es ese el que debe dar la cobertura.`,
      },
      {
        q: '¿Desde cuándo tiene derecho a indemnización por despido?',
        a: 'Desde los 90 días corridos de iniciada la relación laboral, y vale tanto para mensuales como para jornaleros: lo dice el artículo 7 de la Ley 18.065. Si el despido ocurre después de haberse notificado el embarazo y hasta 180 días después del reintegro de la licencia por maternidad, corresponde además una indemnización especial, que el BPS cuantifica en 6 sueldos.',
      },
    ],
    related: [
      { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Despido y liquidación', to: '/guias/despido-y-liquidacion-uruguay' },
      { label: 'Trabajo en negro: qué hacer', to: '/guias/trabajo-en-negro-uruguay' },
      { label: 'Valor de la BPC', to: '/indicadores/bpc' },
    ],
    sources: DOMESTIC_WORK_SOURCES.map(source => ({ ...source })),
  },
  {
    slug: 'cuenta-sueldo-elegir-banco-uruguay',
    title: 'Cuenta sueldo: el banco lo elegís vos',
    description: `La Ley 19.210 te deja elegir dónde cobrás: ${PAYROLL_ACCOUNT_CHOICE_DAYS} días hábiles desde que la empresa avisa, y la cuenta da ${PAYROLL_FREE_WITHDRAWALS} extracciones y ${PAYROLL_FREE_TRANSFERS} transferencias gratis por mes.`,
    tag: 'TRABAJO',
    updatedAt: PAYROLL_ACCOUNT_REVIEWED,
    sections: [
      {
        heading: '¿Te pueden obligar a cobrar en el banco de la empresa?',
        body: 'No. El artículo 11 de la Ley 19.210 lo escribe sin condiciones: cuando el sueldo se paga por acreditación, «el trabajador tendrá derecho a elegir libremente la institución de intermediación financiera o la institución emisora de dinero electrónico en la cual cobrar su remuneración y toda otra partida en dinero que tenga derecho a percibir». La empresa puede elegir por vos, pero sólo si vos no elegiste, y esa elección vale «hasta tanto el trabajador haga uso de su facultad de elegir la institución»: para pisarla no hay que esperar ningún plazo ni pedir permiso. El plazo aparece recién del otro lado — cuando la elección la hacés vos, el mismo artículo le da vigencia por un año. Y una aclaración previa que se confunde seguido: lo que se elige acá es la INSTITUCIÓN, no la forma de pago. Que el sueldo se pague en efectivo o en cuenta es una modalidad que el artículo 11 manda acordar entre trabajador y empleador al inicio de la relación laboral, y el artículo 10 sigue empezando con «sin perjuicio de la modalidad de pago en efectivo».',
      },
      {
        heading: 'Los dos plazos de diez días hábiles del Decreto 263/015',
        body: `El derecho lo da la ley; los plazos los pone el Decreto 263/015, y son los que deciden si lo podés ejercer hoy o dentro de un año. El artículo 1.º dice que al iniciar la relación laboral indicás la institución elegida, y que si no lo indicás el empleador debe elegir por vos «previa notificación». Esa notificación tiene reglas: va con ${PAYROLL_ACCOUNT_NOTICE_DAYS} días hábiles de antelación como mínimo ANTES de abrir la cuenta, y tiene que informarte dos cosas — que durante los ${PAYROLL_ACCOUNT_CHOICE_DAYS} días hábiles siguientes podés elegir vos, y que si no lo hacés recién vas a poder cambiar al año de concretada la apertura. El empleador además debe conservar copia de esos avisos por un año. Y ahí está la trampa del caso más común: si entrás a un trabajo nuevo y te dicen que cobrás en tal banco, el año de permanencia NO te alcanza, porque el artículo 11 dice que ese mínimo «no será exigible (…) cuando el cambio de institución esté asociado al inicio de una nueva relación laboral». Dato que conviene saber por si te lo discuten: el inciso que obligaba al empleador a no dar curso a un cambio antes del año fue derogado en 2017 por el Decreto 106/017.`,
        table: {
          headers: ['Qué se cuenta', 'Cuánto', 'Norma'],
          rows: PAYROLL_ACCOUNT_DEADLINES.map(deadline => [
            deadline.label,
            deadline.value,
            deadline.article,
          ]),
        },
      },
      {
        heading: 'Cómo se avisa, y el papel que te tienen que dar',
        body: 'El trámite lo describe el artículo 14 del decreto y tiene dos mitades que conviene no saltear. La tuya: notificás al empleador la institución elegida «presentando la documentación que les haya entregado dicha institución», que como mínimo tiene que traer tus datos identificatorios y los de la cuenta o del instrumento de dinero electrónico donde acreditar los fondos. O sea que no alcanza con decir el nombre del banco: hay que ir al banco primero y traer el papel. La del empleador, que es la que se olvida: «deberá entregar al trabajador una copia firmada de la documentación emitida por la institución elegida como constancia de recepción, indicando la fecha en que recibió la comunicación». Guardá esa copia con la fecha. Es la única prueba de que avisaste y de cuándo, y es exactamente lo que hace falta si después el sueldo sigue cayendo en la cuenta vieja.',
        links: [
          {
            label: 'Entender tu recibo de sueldo',
            to: '/guias/entender-tu-recibo-de-sueldo-uruguay',
          },
        ],
      },
      {
        heading: 'Qué tiene que ser gratis en esa cuenta',
        body: `Elegir la institución es la mitad del asunto; la otra es que la cuenta donde cae el sueldo no es una cuenta común. El artículo 15 del decreto dice que la institución elegida «no podrá cobrar cargo alguno a ninguna de las partes» por estos servicios de pago, y le prohíbe condicionarlos a que contrates otra cosa: un banco no puede pedirte un paquete, una tarjeta de crédito ni un seguro para darte la cuenta donde cobrás. El artículo 16 enumera el piso, y es la tabla de abajo. Tres lecturas que no se ven en la lista. La primera: son MÍNIMOS, así que lo que cada banco dé por encima es su propia oferta y lo que cobre por encima de ese mínimo es su tarifario — acá no publicamos ninguna tarifa, porque cambian sin aviso. La segunda: el tope de la transferencia gratuita está escrito en unidades indexadas y no en pesos, así que para saber cuánto es hoy hay que mirar el valor de la UI. La tercera: un mismo titular tiene derecho a UNA cuenta con estas características, no a una por empleo.`,
        table: {
          headers: ['Qué tiene que dar la cuenta', 'Mínimo que fija la norma', 'Decreto 263/015'],
          rows: PAYROLL_ACCOUNT_FREE_SERVICES.map(service => [
            service.label,
            service.value,
            service.article,
          ]),
        },
        links: [
          { label: 'Valor de la Unidad Indexada', to: '/indicadores/unidad-indexada' },
          { label: 'Comparar bancos de Uruguay', to: '/mejores-bancos-uruguay' },
        ],
      },
      {
        heading: 'Dónde son gratis esas extracciones',
        body: `Las ${PAYROLL_FREE_WITHDRAWALS} extracciones gratis del mes no son «en cualquier cajero»: son en la red que el artículo 23 obliga a poner a disposición, formada por los puntos de la propia institución más los de otras entidades que ella habilite. Esa red tiene una exigencia de cobertura escrita en el decreto: puntos en todas las localidades de más de ${payrollMiles(PAYROLL_NETWORK_MIN_POPULATION)} habitantes, salvo las que estén a menos de ${PAYROLL_NETWORK_NEARBY_KM} kilómetros de otra localidad que ya tenga uno. Fuera de esa red la institución puede cobrar, y el mismo artículo la obliga a informarte el costo, igual que el de las extracciones que superen el mínimo gratuito. Por eso la pregunta útil al abrir la cuenta no es «¿cuántas extracciones gratis tengo?» —eso ya lo fija la norma— sino «¿qué red es, y hay un punto donde vivo?». Aparte de eso, el literal B) del artículo 16 te garantiza algo distinto y que no se cuenta en esas cinco: al menos un mecanismo para retirar TODO lo acreditado del mes en un único movimiento y sin costo.`,
        links: [{ label: 'Dónde retirar efectivo', to: '/retirar-efectivo-uruguay' }],
      },
      {
        heading: 'Jubilaciones y pensiones: el mismo derecho, otro plazo',
        body: 'Quien cobra una jubilación, pensión o retiro tiene el derecho por el artículo 15 de la Ley 19.210, y con dos diferencias respecto del sueldo. La primera: puede cobrar en efectivo u optar «en cualquier momento» por la acreditación en cuenta, y la elección se notifica al organismo que paga —directamente o a través de la institución elegida—, no a un empleador. La segunda: pasado un año de hecha esa elección puede cambiar de institución o volver a cobrar en efectivo o por los otros medios que el organismo ponga a disposición. Ese año de permanencia es exigible sólo para quienes eligieron después del 1.º de enero de 2019; quien eligió antes no lo tiene. La cuenta, en cambio, es la misma: las características mínimas del artículo 16 valen también para estas prestaciones.',
      },
      {
        heading: 'Si igual te condicionan el pago',
        body: 'Dos vías y las dos son gratis. La consulta laboral y salarial del MTSS sirve para preguntar antes de discutir, con los recibos y las fechas a mano. Y para denunciar, el propio artículo 9 del decreto nombra al organismo competente: «competerá a la Inspección General del Trabajo y la Seguridad Social del Ministerio de Trabajo y Seguridad Social las actuaciones derivadas de las denuncias por incumplimiento de las obligaciones dispuestas en el presente artículo», que son justamente el aviso previo y sus plazos. Llevá la copia firmada del artículo 14 si ya notificaste tu elección, y los recibos que muestren dónde se acreditó el sueldo.',
        links: [{ label: 'A quién le reclamo cada cosa', to: '/a-quien-le-reclamo-uruguay' }],
      },
      {
        heading: 'Lo que esta guía no publica, y por qué',
        body: 'Tres cosas, a propósito. Ninguna tarifa de banco: lo que la norma fija es un mínimo gratuito, y lo que cada institución cobra por encima de ese mínimo vive en su tarifario y se mueve sin aviso, así que un número acá envejecería mal y además no sería el derecho de nadie. El tope de la transferencia gratuita en pesos: el decreto lo escribe en unidades indexadas y la UI se ajusta a diario, así que publicamos la cifra en la unidad en que está escrita y dejamos la conversión del lado del lector. Y los nombres comerciales: «cuenta sueldo» es como le dice la gente, pero la norma habla de cuentas en instituciones de intermediación financiera e instrumentos de dinero electrónico, y cada banco bautiza su producto como quiere — pedir la cuenta por el nombre del artículo 16 funciona mejor que pedirla por el nombre que usa el de al lado.',
      },
    ],
    steps: [
      {
        name: 'Elegí la institución',
        text: 'Puede ser un banco o una emisora de dinero electrónico, y no tiene que ser la que eligió la empresa.',
      },
      {
        name: 'Pedile a esa institución la documentación de la cuenta',
        text: 'Tiene que traer tus datos identificatorios y los de la cuenta o instrumento donde acreditar el sueldo.',
      },
      {
        name: 'Notificá al empleador presentando ese papel',
        text: 'El artículo 14 del Decreto 263/015 pide la notificación con la documentación de la institución elegida.',
      },
      {
        name: 'Pedí la copia firmada con la fecha',
        text: 'El empleador debe entregarte copia firmada como constancia de recepción, indicando la fecha en que la recibió.',
      },
      {
        name: 'Si no se cumple, reclamá',
        text: 'Consulta laboral del MTSS para preguntar, Inspección General del Trabajo para denunciar el incumplimiento.',
      },
    ],
    faqs: [
      {
        q: '¿Puede la empresa obligarme a cobrar el sueldo en el banco que eligió ella?',
        a: 'No. El artículo 11 de la Ley 19.210 te da derecho a elegir libremente la institución donde cobrás tu remuneración. La empresa puede elegir por vos sólo si no elegiste, y esa elección rige «hasta tanto el trabajador haga uso de su facultad de elegir la institución»: no hay plazo que esperar para pisarla.',
      },
      {
        q: 'Entré a un trabajo nuevo y me impusieron el banco. ¿Tengo que esperar un año?',
        a: 'No. El año de permanencia del artículo 11 del Decreto 263/015 «no será exigible (…) cuando el cambio de institución esté asociado al inicio de una nueva relación laboral». El año sí corre si ya venías en ese empleo, no elegiste nada y el empleador te abrió la cuenta: en ese caso se cuenta desde que la apertura se concretó.',
      },
      {
        q: '¿Cuánto tiempo tengo para elegir cuando la empresa me avisa?',
        a: `${PAYROLL_ACCOUNT_CHOICE_DAYS} días hábiles. El artículo 9 del decreto obliga al empleador a avisarte con ${PAYROLL_ACCOUNT_NOTICE_DAYS} días hábiles de antelación como mínimo antes de abrirte la cuenta, y a informarte en ese aviso que durante los ${PAYROLL_ACCOUNT_CHOICE_DAYS} días hábiles siguientes podés ejercer la libre elección y qué pasa si no la ejercés.`,
      },
      {
        q: '¿Me pueden cobrar por la cuenta donde cobro el sueldo?',
        a: `No por los servicios que el artículo 16 del Decreto 263/015 fija como mínimos: no tiene costo de apertura, mantenimiento ni cierre, no exige saldo mínimo, incluye tarjeta de débito con un mínimo de ${PAYROLL_FREE_CARD_REPLACEMENTS} reposiciones sin costo, ${PAYROLL_FREE_WITHDRAWALS} extracciones gratis por mes en la red, ${PAYROLL_FREE_TRANSFERS} transferencias domésticas gratis de hasta ${payrollFreeTransferCap()} cada una y consultas de saldo ilimitadas. Por servicios adicionales que contrates aparte, sí.`,
      },
      {
        q: '¿Pueden pedirme contratar un paquete o una tarjeta de crédito para darme la cuenta?',
        a: 'No. El artículo 15 del decreto dice que ninguna institución «podrá condicionar la prestación de los servicios de pago» a contratar servicios adicionales. Podés acordar otros servicios y por esos sí te pueden cobrar, pero no como requisito de la cuenta donde cobrás.',
      },
      {
        q: '¿Puedo seguir cobrando el sueldo en efectivo?',
        a: 'La modalidad no la elige una sola parte: el artículo 11 de la Ley 19.210 dice que se acuerda entre trabajador y empleador al inicio de la relación laboral y rige por un año, prorrogable por igual período si no se acuerda otra. Lo que la ley no derogó es el efectivo: el artículo 10 arranca con «sin perjuicio de la modalidad de pago en efectivo». Distinto es el derecho a elegir la institución, que ahí sí es tuyo y unilateral.',
      },
      {
        q: '¿Cobro una jubilación: tengo el mismo derecho?',
        a: 'Sí, por el artículo 15 de la Ley 19.210: podés cobrar en efectivo u optar en cualquier momento por acreditación en cuenta, eligiendo libremente la institución, y la notificación va al organismo que paga. Pasado un año de esa elección podés cambiar de institución o volver al efectivo. Ese año rige para quienes eligieron después del 1.º de enero de 2019.',
      },
    ],
    related: [
      { label: 'Comparar bancos de Uruguay', to: '/mejores-bancos-uruguay' },
      { label: 'Abrir una cuenta bancaria', to: '/guias/abrir-una-cuenta-bancaria-uruguay' },
      { label: 'Entender tu recibo de sueldo', to: '/guias/entender-tu-recibo-de-sueldo-uruguay' },
      { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
      { label: 'Dónde retirar efectivo', to: '/retirar-efectivo-uruguay' },
      { label: 'Valor de la Unidad Indexada', to: '/indicadores/unidad-indexada' },
    ],
    sources: PAYROLL_ACCOUNT_SOURCES.map(source => ({ ...source })),
  },
  {
    slug: 'historia-laboral-bps-uruguay',
    title: 'Historia laboral del BPS: cómo verla',
    description:
      'El BPS la pone de manifiesto por primera vez el 31/12/2027 y desde ahí corre un año para observarla. Cómo bajarla hoy y qué vía va si falta un período.',
    tag: 'BPS',
    updatedAt: '2026-11-21',
    sections: [
      {
        heading: 'Qué es, y por qué conviene mirarla antes de necesitarla',
        body: `La historia laboral nominada es, en palabras del propio BPS, «un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996». O sea: lo que las empresas declararon a tu nombre desde el ${hilaFecha(HILA_START)}, que es la base con la que después se calcula tu jubilación. Se baja en el momento desde los servicios en línea y no cuesta nada. Lo que casi nadie sabe —y es el motivo de esta guía— es que ese registro no queda abierto para siempre: la ley te da un año para observarlo desde que el BPS lo pone de manifiesto, y pasado ese año lo registrado queda firme.`,
        links: [
          {
            label: 'Lo anterior a abril de 1996',
            to: '/reconocer-anos-trabajados-uruguay',
          },
        ],
      },
      {
        heading: `El reloj todavía no arrancó: ${hilaFecha(HILA_FIRST_DISCLOSURE)}`,
        body: `Son dos normas que hay que leer juntas. El artículo 90 de la Ley 16.713, en la redacción que le dio el artículo 226 de la Ley 20.130, dice que el afiliado «dispondrá de un plazo de un año para observar la información del registro de historia laboral», contado desde que esa información se pone de manifiesto; y el Decreto 228/023 fija en su artículo 19 que la puesta de manifiesto «se efectuará por primera vez el ${hilaFecha(HILA_FIRST_DISCLOSURE)}» y que «en lo sucesivo se pondrá de manifiesto actualizada cada ${HILA_DISCLOSURE_EVERY_YEARS} años en igual fecha». Mientras tanto no hay plazo corriendo, pero tampoco hay excusa: el artículo 89 dice que la información «estará en todo momento disponible para sus titulares en la página web» y pone en cabeza del interesado la carga de consultarla periódicamente.`,
      },
      {
        heading: 'Qué pasa si no la observás, y las dos excepciones',
        body: 'El numeral 7 del mismo artículo 90 es el que conviene leer despacio: no observar dentro del plazo determina que el afiliado acepta la información registrada, y el registro queda inmodificable a todos los efectos. Después de eso quedan dos puertas y ninguna depende de vos: lo que surja de una inspección o investigación del propio BPS, y lo que pruebe una sentencia judicial firme en un juicio en el que el organismo haya sido parte. Hay una salida para quien sigue trabajando cuando vence el plazo: la ley le permite reservar su derecho a observar, y en ese caso el año corre desde que termina la relación laboral. El artículo 20 del decreto la acota: esa reserva alcanza únicamente al período generado en el vínculo laboral vigente al vencimiento del plazo, no a toda tu historia.',
      },
      {
        heading: 'Qué revisar, además de si el período figura',
        body: `El plazo cierra la información entera y no sólo la existencia de un empleo, así que una fecha de alta corrida o un sueldo declarado por menos también quedan firmes si nadie los observa. ${HILA_CHECKS.map(check => `${check.title}: ${check.body.charAt(0).toLowerCase()}${check.body.slice(1)}`).join(' ')}`,
      },
      {
        heading: 'Si falta un período, ¿por dónde se reclama?',
        body: 'El BPS no tiene un trámite sino cuatro, y cuál te toca depende de cuándo fue el período y de tu edad. Las dos excepciones del medio —haber nacido hasta el 1/6/1968 y estar a menos de seis meses de los 60 sin trabajar— pueden darse juntas, y el BPS no publica cuál manda en ese caso: si te reconocés en las dos filas, preguntá por Consúltenos antes de iniciar una. La última fila es el caso general.',
        table: {
          headers: ['Cuándo fue el período', 'Tu situación', 'El trámite del BPS'],
          rows: HILA_DECISION.map(row => [row.periodo, row.condicion, HILA_VIAS[row.via].tramite]),
        },
        links: [
          { label: 'Reconocer años trabajados', to: '/reconocer-anos-trabajados-uruguay' },
          { label: 'Cuándo me puedo jubilar', to: '/cuando-me-puedo-jubilar-uruguay' },
        ],
      },
      {
        heading: 'Por qué un período puede no estar aunque hayas trabajado',
        body: 'Porque el registro se arma con las declaraciones que presentan los empleadores, no con los pagos. El artículo 87 de la Ley 16.713 obliga a presentar esa declaración y agrega, textual, que «deberá presentarse se hayan o no efectuado los aportes correspondientes». Son dos cosas separadas: una actividad puede figurar con el aporte impago, y si el período no figura lo que falta es la declaración. Eso es exactamente lo que el trámite de denuncia pide corregir, y el BPS lo admite también cuando lo declarado está mal —menos sueldo del que cobrabas o fechas de entrada y salida distintas—, no sólo cuando falta todo.',
        links: [
          {
            label: 'Si lo que no se declaró es el trabajo entero',
            to: '/denunciar-trabajo-en-negro-uruguay',
          },
        ],
      },
      {
        heading: 'Lo que esta guía no publica',
        body: `Ninguna de las páginas del BPS que describen estos trámites publica un costo, así que acá no vas a encontrar ninguno: preguntalo en el BPS antes de ir. Tampoco inventamos el desempate entre las dos excepciones de la tabla, por el mismo motivo. Las fuentes se leyeron el ${hilaFecha('2026-11-21')} y están todas enlazadas abajo, con el artículo exacto en los casos de la ley y el decreto.`,
      },
    ],
    steps: [
      {
        name: 'En línea, con Usuario Personal BPS',
        text: 'Es el servicio «Consultar mis aportes». La constancia que baja de ahí sale con código QR, así que el BPS aclara que no hace falta ir a una oficina a sellarla.',
      },
      {
        name: 'O desde la app BPS Personas',
        text: 'El mismo servicio está en la aplicación del BPS, con el mismo usuario.',
      },
      {
        name: 'En una oficina, si no tenés usuario',
        text: 'El titular va con su cédula de identidad vigente y en buen estado; también puede pedirla un apoderado inscripto en el BPS, con su cédula y la del titular.',
      },
      {
        name: 'Revisá período por período',
        text: 'Mirá que estén todos los empleos, las fechas de entrada y salida, las remuneraciones declaradas y que ninguna empresa sea ajena.',
      },
      {
        name: 'Si falta algo, elegí la vía de la tabla',
        text: 'Juntá los recibos de sueldo, sentencias o documentos que lo prueben y seguí el trámite que corresponde a tu caso.',
      },
    ],
    faqs: HILA_FAQ.map(item => ({ q: item.question, a: item.answer })),
    related: [
      { label: 'Reconocer años trabajados', to: '/reconocer-anos-trabajados-uruguay' },
      { label: 'Cuándo me puedo jubilar', to: '/cuando-me-puedo-jubilar-uruguay' },
      { label: 'Certificados del BPS', to: '/certificados-bps-uruguay' },
      { label: 'Trabajo no declarado', to: '/denunciar-trabajo-en-negro-uruguay' },
      { label: 'Cómputo por hijo', to: '/computo-por-hijo-jubilacion-uruguay' },
      { label: 'Fecha de cobro del BPS', to: '/fecha-de-cobro-bps-uruguay' },
    ],
    sources: HILA_SOURCES.map(source => ({
      label: source.label,
      url: source.url,
      publisher: source.url.includes('impo.com.uy') ? 'IMPO' : 'BPS',
    })),
  },
  {
    slug: 'acoso-laboral-uruguay',
    title: 'Acoso laboral: denunciar no te paga nada',
    description:
      'El MTSS recibe la denuncia por acoso moral gratis, pero no paga: la plata sale del despido indirecto. Si el acoso es sexual, son 6 mensualidades.',
    tag: 'ACOSO',
    // 2026-11-28: «acoso laboral» no aparecía en NINGÚN archivo de `app/`. Lo que el sitio ya tenía
    // eran los artículos 11 y 12 de la Ley 18.561 citados DENTRO de la guía de despido indirecto
    // (`guidesReddit.ts`), o sea la cifra sin la pregunta: quien busca «acoso laboral» no busca
    // despido indirecto. Y el hueco no era sólo de ruta: la distinción que decide todo —el trámite
    // del MTSS cubre el acoso moral y es gratis, pero NO paga indemnización— no estaba escrita en
    // ninguna página. Verificado el 2026-11-28 contra IMPO (Ley 18.561, arts. 2, 6, 11 y 12, y su
    // título propio; Ley 19.849, artículo único) y gub.uy (el trámite «Denuncia de acoso y
    // violencia en el trabajo» y la página de denuncias de la Inspección General del Trabajo).
    // Deliberadamente NO se afirma que no exista una ley de acoso moral: se afirma lo que el art. 2
    // exige («de naturaleza sexual»), que es lo que deja el maltrato no sexual fuera de ESA ley, y
    // se nombra la norma vigente que sí lo abarca. Un proyecto en trámite no es una norma y no
    // entra. Tampoco se describen las potestades sancionatorias de la Inspección, que no se
    // verificaron en una fuente primaria.
    updatedAt: '2026-11-28',
    sections: [
      {
        heading: 'Para la ley son dos cosas distintas, y una sola tiene ley propia',
        body: 'La norma que todo el mundo cita se llama, con su propio título, «Ley de acoso sexual. Prevención y sanción en el ámbito laboral y en las relaciones docente alumno»: es la Ley 18.561, del 11 de setiembre de 2009. Su artículo 2 define el acoso sexual como «todo comportamiento de naturaleza sexual» no deseado por la persona a quien va dirigido, cuando rechazarlo le perjudica el trabajo o cuando esa conducta le crea un ambiente intimidatorio, hostil o humillante; vale entre personas de igual o de distinto sexo. Esa exigencia de que la conducta sea de naturaleza sexual es exactamente lo que deja afuera de ESA ley al maltrato que no lo es: los gritos, el aislamiento, la sobrecarga como castigo, el vaciamiento de tareas. La norma vigente que abarca el acoso sin limitarlo a lo sexual es el Convenio 190 de la Organización Internacional del Trabajo, que Uruguay aprobó por la Ley 19.849 del 23 de diciembre de 2019, cuyo artículo único dice «Apruébase el Convenio Internacional del Trabajo sobre la violencia y el acoso, 2019 (núm. 190)». Por eso esta guía separa las dos preguntas: dónde se denuncia cada uno, y cuál de los dos tiene una cifra escrita.',
      },
      {
        heading: 'La denuncia en el Ministerio de Trabajo cubre el acoso moral y no tiene costo',
        body: 'El trámite se llama «Denuncia de acoso y violencia en el trabajo» y se presenta ante la Inspección General del Trabajo y de la Seguridad Social. Su propia página de gub.uy enumera, entre los casos que recibe, «violencia en el trabajo, acoso sexual, acoso moral, discriminación, represión sindical», con un «etc.» que deja la lista abierta: o sea que para denunciar el maltrato que no es sexual no hace falta esperar ninguna ley nueva, el canal ya lo nombra. Sobre el precio la página es de una línea: «No tiene costo». Se puede hacer en línea con usuario gub.uy o otra identidad electrónica, adjuntando los documentos, o en persona en la Oficina de Asesoramiento y Denuncias del Ministerio, que además asesora; en el interior, en las Oficinas de Trabajo. Dos cosas que conviene saber antes de arrancar: la denuncia por acoso no es anónima —la escrita «debe tener la firma del trabajador o la trabajadora afectada»— y el trámite es «independiente de todo trámite y/o procedimiento que sea necesario iniciar en el Poder Judicial», así que denunciar no consume ni reemplaza el juicio.',
        table: {
          headers: ['Qué', 'Dato', 'Fuente'],
          rows: [
            [
              'Qué casos recibe',
              'Violencia en el trabajo, acoso sexual, acoso moral, discriminación y represión sindical, entre otros',
              'gub.uy, el trámite',
            ],
            ['Cuánto cuesta', 'No tiene costo', 'gub.uy, el trámite'],
            [
              'Anónima',
              'No: la denuncia escrita lleva la firma de la persona afectada',
              'gub.uy, el trámite',
            ],
            [
              'Relación con el juicio',
              'Independiente de todo trámite o procedimiento en el Poder Judicial',
              'gub.uy, el trámite',
            ],
          ],
        },
      },
      {
        heading: 'Lo que la denuncia no hace: pagarte',
        body: 'Es la confusión que más cuesta y la página del trámite la despeja sola: ese proceso no otorga compensación económica, ni por el daño ni por salarios o indemnizaciones que te deban. La Inspección recibe la denuncia, asesora e investiga; lo que no hace es liquidarte plata. Si lo que buscás es cobrar, la vía es otra y conviene saberlo antes de elegir: cuando el acoso es tan grave que te empuja a irte, la figura se llama despido indirecto, y lo que se cobra es la misma indemnización por despido que cobrarías si te hubieran echado, con una diferencia que no es menor: el incumplimiento lo tenés que probar vos. Las dos cosas pueden ir en paralelo, porque el trámite administrativo es independiente del judicial.',
        links: [
          {
            label: 'Cuánto es la indemnización por despido',
            to: '/indemnizacion-por-despido-uruguay',
          },
          {
            label: 'Despido y liquidación: qué te corresponde',
            to: '/guias/despido-y-liquidacion-uruguay',
          },
          { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
        ],
      },
      {
        heading: 'Si el acoso es sexual, la ley sí pone una cifra: seis mensualidades',
        body: 'Acá la Ley 18.561 deja de describir y empieza a tasar. Su artículo 11 le da a la víctima de acoso sexual el derecho a reclamarle al responsable «una indemnización por daño moral mínima equivalente a seis mensualidades, de acuerdo con la última remuneración», y eso sin perjuicio de la denuncia administrativa o de la acción penal. Y le da una segunda puerta, que es una opción y no un acumulable con la primera: puede «optar por la indemnización prevista en el inciso precedente o por considerarse indirectamente despedido/a». Si elige lo segundo, ese despido «revestirá el carácter de abusivo» y habilita «una indemnización especial tarifada de seis mensualidades», que esta vez sí es «acumulable a la indemnización común». Dicho en plata: por el camino del despido indirecto se cobra la indemnización por despido de siempre más seis mensualidades tarifadas encima. La mensualidad se calcula sobre la última remuneración, así que el número no es fijo en pesos: lo fija tu propio recibo.',
        table: {
          headers: ['Opción del art. 11', 'Qué se cobra', 'Se suma a la indemnización común'],
          rows: [
            [
              'Indemnización por daño moral',
              'Mínimo equivalente a seis mensualidades, según la última remuneración',
              'No: es una de las dos opciones',
            ],
            [
              'Considerarse indirectamente despedido/a',
              'Indemnización especial tarifada de seis mensualidades, por despido abusivo',
              'Sí, la ley la declara acumulable',
            ],
          ],
        },
      },
      {
        heading: 'No te pueden despedir por denunciar, y hay un plazo de 180 días que te protege',
        body: 'El artículo 12 de la Ley 18.561 es la parte que casi nadie conoce y la que más conviene tener a mano antes de denunciar. La persona afectada y quienes declararon como testigos no pueden ser despedidas ni sancionadas disciplinariamente por el empleador o jerarca. Y la ley invierte la carga de la prueba por un tiempo: «se presume —salvo prueba en contrario— que el despido o las sanciones obedecen a motivos de represalia cuando tengan lugar dentro del plazo de ciento ochenta días de interpuesta la denuncia de acoso en sede administrativa o judicial». Un despido así se califica de abusivo y paga la misma indemnización especial tarifada, «con la salvaguarda de la notoria mala conducta», que es el límite que la propia ley deja escrito. Práctico: la fecha en que presentás la denuncia es la que arranca el reloj, así que guardá el comprobante.',
      },
      {
        heading: 'Qué está obligado a hacer tu empleador, esté o no la denuncia',
        body: 'El artículo 6 pone cuatro obligaciones sobre el empleador o jerarca, y no dependen de que alguien denuncie. La primera es «adoptar las medidas que prevengan, desalienten y sancionen las conductas de acoso sexual». La segunda, «proteger la intimidad de las personas denunciantes o víctimas» y «mantener en reserva las actuaciones que se cumplan», incluida la identidad de quienes son llamados a declarar. La tercera, «instrumentar las medidas que protejan la integridad psico-física» de la víctima, desde la denuncia y también después de que el caso termine. La cuarta es de difusión: comunicarles a supervisores, representantes, trabajadores, clientes y proveedores —y al personal docente, no docente y a los estudiantes, donde corresponda— que existe una política institucional contra el acoso sexual. La ley está reglamentada por el Decreto 256/017, del 11 de setiembre de 2017. Si tu empresa no tiene nada de esto escrito, eso en sí mismo es un incumplimiento del artículo 6 y es parte de lo que se puede denunciar.',
        table: {
          headers: ['Obligación del art. 6', 'Qué significa'],
          rows: [
            [
              'A) Prevenir y sancionar',
              'Medidas que prevengan, desalienten y sancionen el acoso sexual',
            ],
            [
              'B) Reserva',
              'Proteger la intimidad de denunciantes y víctimas y mantener reservadas las actuaciones',
            ],
            [
              'C) Integridad psico-física',
              'Medidas que protejan a la víctima durante la investigación y después',
            ],
            [
              'D) Difusión',
              'Comunicar a su gente, clientes y proveedores que hay una política contra el acoso',
            ],
          ],
        },
      },
      {
        heading: 'La prueba, y un error que sale caro',
        body: 'La denuncia se presenta con las pruebas que tengas y se puede adjuntar documentación al formulario en línea. Lo que casi siempre falta no es la prueba del hecho sino la del contexto: correos y mensajes donde se vea la orden, el cambio de tareas o el horario; testigos, que el artículo 12 protege expresamente; y la cronología escrita con fechas, que es lo más fácil de armar y lo primero que se pierde con el tiempo. Sobre grabar una conversación para probarlo, la respuesta no es obvia y depende de quién graba y de qué se hace después con el audio: el sitio tiene su propia página para eso y conviene leerla antes de apretar grabar, no después.',
        links: [
          {
            label: 'Me grabaron sin consentimiento: qué hacer',
            to: '/grabacion-sin-consentimiento-uruguay',
          },
          { label: 'Denunciar trabajo en negro', to: '/denunciar-trabajo-en-negro-uruguay' },
        ],
      },
    ],
    steps: [
      {
        name: 'Escribí la cronología y juntá la prueba',
        text: 'Fechas, qué pasó, quién estaba delante y los mensajes o correos que lo muestren. Al formulario en línea se le adjunta documentación.',
      },
      {
        name: 'Presentá la denuncia en la Inspección General del Trabajo',
        text: 'En línea con usuario gub.uy o identidad electrónica, o en persona en la Oficina de Asesoramiento y Denuncias. No tiene costo y te identificás: no es anónima.',
      },
      {
        name: 'Guardá el comprobante con su fecha',
        text: 'Desde esa fecha corren los ciento ochenta días en que la ley presume represalia si te despiden o te sancionan.',
      },
      {
        name: 'Si querés cobrar, abrí la vía laboral',
        text: 'El trámite administrativo no otorga compensación económica y es independiente del juicio. La indemnización se reclama por la vía judicial, y el incumplimiento lo probás vos.',
      },
    ],
    faqs: [
      {
        q: '¿Hay una ley de acoso laboral en Uruguay?',
        a: 'Hay una ley de acoso SEXUAL en el trabajo, que es la Ley 18.561, y su artículo 2 exige que la conducta sea «de naturaleza sexual»: el maltrato que no lo es queda fuera de esa ley. La norma vigente que abarca el acoso sin limitarlo a lo sexual es el Convenio 190 de la OIT, aprobado por la Ley 19.849. Y en la práctica no te quedás sin canal: el propio trámite del Ministerio de Trabajo nombra el «acoso moral» entre los casos que recibe. Si tu caso es puntual, la Oficina de Asesoramiento y Denuncias asesora antes de que denuncies.',
      },
      {
        q: '¿Cuánto sale denunciar acoso en el Ministerio de Trabajo?',
        a: 'Nada. La página del trámite «Denuncia de acoso y violencia en el trabajo» dice «No tiene costo». Lo que sí pide es identificarte: en línea con usuario gub.uy o identidad electrónica, en persona con cédula, correo y teléfono, y la denuncia escrita con la firma de la persona afectada.',
      },
      {
        q: '¿La denuncia en el Ministerio me paga la indemnización?',
        a: 'No. La propia página del trámite aclara que ese proceso no otorga compensación económica por daños ni por salarios o indemnizaciones debidas, y que es independiente de lo que haya que iniciar en el Poder Judicial. Es la distinción más importante de esta guía: el Ministerio puede investigar a la empresa, pero la plata se reclama por la vía laboral.',
      },
      {
        q: '¿Me pueden despedir si denuncio?',
        a: 'El artículo 12 de la Ley 18.561 dice que la persona afectada y los testigos no pueden ser despedidos ni sancionados, y presume —salvo prueba en contrario— que el despido o la sanción son represalia si caen dentro de los ciento ochenta días de presentada la denuncia en sede administrativa o judicial. Ese despido se califica de abusivo y paga la indemnización especial tarifada, con la salvaguarda de la notoria mala conducta.',
      },
      {
        q: 'Si el acoso fue sexual, ¿cuánto se cobra?',
        a: 'El artículo 11 da dos opciones y hay que elegir una. Reclamar una indemnización por daño moral de un mínimo de seis mensualidades según la última remuneración, o considerarse indirectamente despedido/a: en ese caso el despido es abusivo y suma una indemnización especial tarifada de seis mensualidades que la ley declara acumulable a la indemnización común. Como se calculan sobre tu última remuneración, el monto en pesos sale de tu recibo.',
      },
      {
        q: '¿Tiene que haber un protocolo en mi trabajo?',
        a: 'El artículo 6 obliga al empleador o jerarca a adoptar medidas que prevengan, desalienten y sancionen el acoso sexual, a mantener en reserva las actuaciones, a proteger la integridad psico-física de la víctima y a difundir que existe una política institucional contra el acoso. La ley está reglamentada por el Decreto 256/017. Que no exista nada escrito es, en sí mismo, un incumplimiento de ese artículo.',
      },
    ],
    related: [
      { label: 'Indemnización por despido', to: '/indemnizacion-por-despido-uruguay' },
      { label: 'Cuánto me tienen que pagar', to: '/cuanto-me-tienen-que-pagar-uruguay' },
      { label: 'Trabajo no declarado', to: '/denunciar-trabajo-en-negro-uruguay' },
      { label: 'Accidente de trabajo', to: '/accidente-de-trabajo-uruguay' },
      { label: 'A quién le reclamo', to: '/a-quien-le-reclamo-uruguay' },
    ],
    sources: [
      {
        label: 'Ley 18.561, art. 2 — el acoso sexual es un comportamiento «de naturaleza sexual»',
        url: 'https://www.impo.com.uy/bases/leyes/18561-2009/2',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 18.561, art. 6 — las cuatro obligaciones del empleador',
        url: 'https://www.impo.com.uy/bases/leyes/18561-2009/6',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.561, art. 11 — daño moral mínimo de seis mensualidades, o despido indirecto con indemnización especial tarifada acumulable',
        url: 'https://www.impo.com.uy/bases/leyes/18561-2009/11',
        publisher: 'IMPO',
      },
      {
        label:
          'Ley 18.561, art. 12 — se presume represalia dentro de los ciento ochenta días de la denuncia',
        url: 'https://www.impo.com.uy/bases/leyes/18561-2009/12',
        publisher: 'IMPO',
      },
      {
        label: 'Ley 19.849 — Uruguay aprueba el Convenio 190 de la OIT sobre violencia y acoso',
        url: 'https://www.impo.com.uy/bases/leyes/19849-2019',
        publisher: 'IMPO',
      },
      {
        label:
          'Denuncia de acoso y violencia en el trabajo — qué casos recibe, «No tiene costo» e independencia del juicio',
        url: 'https://www.gub.uy/tramites/denuncia-acoso-violencia-trabajo',
        publisher: 'gub.uy',
      },
      {
        label: 'Denuncias y asesoramiento en la Inspección General del Trabajo',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/denuncias-laborales',
        publisher: 'MTSS',
      },
    ],
  },
]
