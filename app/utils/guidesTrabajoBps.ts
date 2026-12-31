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
import { GRUPO21, aumSalFechaCorta, aumSalFranjasActa } from './aumentoSalarial'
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

/** Los mínimos de la categoría desde el 1/1/2027, del acta del Grupo 21. */
const minimoEnero = (slug: 'general' | 'cocina' | 'cuidados') =>
  GRUPO21.minimosEnero2027.find(category => category.slug === slug)!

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
        body: 'Si te despiden, renunciás o se te termina el seguro de paro, FONASA te cubre hasta el último día del mes en que pasó. No se corta ese día ni dura meses.',
        blocks: [
          {
            type: 'text',
            text: 'El BPS lo contesta así en su pregunta frecuente, actualizada el 15 de setiembre de 2025: «Se mantendrá la cobertura Fonasa hasta el último día del mes en el que se produce la finalización del Subsidio por desempleo por despido o la desvinculación laboral».',
          },
          {
            type: 'list',
            items: [
              '**Cese el 3 de setiembre:** cubierto hasta el 30 de setiembre.',
              '**Cese el 28:** hasta el 30 también.',
              '**Qué hacer primero:** anotá tu último día de cobertura y adelantá a esa fecha consultas, estudios y recetas.',
              '**Única continuidad en la ley:** la de los hijos, más abajo.',
            ],
          },
          { type: 'text', text: 'Hay dos cosas que circulan y no rigen en 2026:' },
          {
            type: 'table',
            caption: 'Lo que circula y no rige',
            headers: [{ title: 'Qué se dice' }, { title: 'Qué pasa' }],
            rows: [
              [
                '«tres meses más de cobertura para despedidos»',
                'Fue el Decreto 217/020, una medida del Fondo Solidario COVID-19 para quienes perdieron FONASA entre el 1.º de agosto y el 31 de octubre de 2020',
              ],
              [
                '«30 días de gracia para regularizar»',
                'Lo repiten calculadoras y blogs, pero el BPS no los menciona',
              ],
            ],
          },
        ],
      },
      {
        heading: 'En el seguro de paro seguís cubierto, y por eso te descuentan FONASA',
        body: 'Entrar al seguro de paro no te saca del sistema de salud. Del subsidio se descuenta el aporte a FONASA, igual que del sueldo, y ese aporte sostiene tu mutualista.',
        blocks: [
          {
            type: 'text',
            text: 'El BPS lo dice en su página del subsidio por despido: «Los trabajadores mantienen el derecho a la cobertura asistencial del Sistema Nacional Integrado de Salud (SNIS) por el período de amparo al subsidio por desempleo, realizando los aportes correspondientes al Fonasa».',
          },
          {
            type: 'text',
            text: 'Cuánto dura el subsidio, y con él la cobertura, depende de la causal:',
          },
          {
            type: 'list',
            items: [
              '**Despido o fin de contrato:** dura 6 meses o 72 jornales, según el tipo de remuneración. Los mayores de 50 años tienen 6 meses o 54 jornales más.',
              '**Suspensión:** dura 4 meses o 48 jornales.',
              '**Reducción de trabajo de 25 % o más:** dura 72 jornales.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Tenés 30 días para pedirlo',
            text: 'Por despido o fin de contrato, se pide en los servicios en línea del BPS dentro de los 30 días corridos desde el egreso. Después, se pierde por los meses transcurridos. La caducidad corre desde el último día del mes en que tuviste remuneración.',
          },
          {
            type: 'list',
            items: [
              '**Si la empresa no comunicó el egreso:** hacé la reserva de derecho en oficinas del BPS dentro de esos mismos 30 días.',
              '**Si agotaste el subsidio:** recién podés volver a cobrarlo 12 meses después de la última prestación.',
              '**Prórrogas:** no son generales. Se otorgan por empresa, por ley o por resolución del MTSS de 90 días (Res. 194 a 197/026, del 4 de setiembre de 2026).',
              '**Ejemplo por ley:** la Ley 20.486 facultó al MTSS a extender hasta el 30 de junio de 2026 el subsidio de los trabajadores de Frigorífico Casa Blanca S.A.',
            ],
          },
        ],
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
        body: 'Hijos menores de 18 y mayores con discapacidad a cargo: 12 meses más, si aportaste al menos un año. Los de 18 a 21 sin discapacidad, si estaban amparados al cumplir 18, siguen en FONASA pagando una cuota bonificada. Tu pareja pierde el amparo, salvo que lo genere por su cuenta.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Desde cuándo:** el artículo 30 de la Ley 18.731 da amparo «por un período de doce meses continuos contados a partir del mes siguiente al del cese de la aportación».',
              '**Condición:** que el período de aportación «haya sido no menor a un año». El BPS lo aplica como 12 meses de aportes en los 24 anteriores al cese o al fin del subsidio.',
              '**Cesa antes:** si el hijo obtiene cobertura por sí mismo o por otro generante, por ejemplo si el otro padre consigue trabajo formal.',
              '**Cónyuge o concubino a cargo:** ni el artículo ni la página del BPS lo nombran. El capítulo se titula «Continuidad del amparo de menores y mayores con discapacidad».',
            ],
          },
          { type: 'text', text: 'De 18 a 21 años:' },
          {
            type: 'list',
            items: [
              '**De 18 a 21 sin discapacidad:** si estaban amparados al cumplir 18, siguen en FONASA con una cuota bonificada al prestador más el aporte al Fondo Nacional de Recursos (FNR).',
              '**Cuánto suma:** $ 3.513 por mes, según el cuadro de ajustes de precios de salud del MSP de julio de 2026.',
              '**Dónde se gestiona:** en la propia mutualista. Es la única cuota que un particular le paga al FONASA.',
            ],
          },
          {
            type: 'table',
            caption: 'Cómo se compone la cuota de 18 a 21 años',
            headers: [{ title: 'Componente' }, { title: 'Monto por mes' }],
            rows: [
              ['Cápita', '$ 2.574,62'],
              ['Componente meta', '$ 316,62'],
              ['FNR (se ajusta en otras fechas)', '$ 621,58'],
            ],
          },
        ],
      },
      {
        heading: '¿Puedo pagar FONASA por mi cuenta? No: estas son las salidas',
        body: 'No existe una afiliación voluntaria al FONASA para quien se quedó sin trabajo. Hay dos salidas: ASSE, gratis o con cuota según tu caso, o seguir en tu mutualista como socio individual, pagando la cuota.',
        blocks: [
          {
            type: 'list',
            items: [
              '**ASSE gratis:** sin tickets ni órdenes, si los ingresos del hogar no superan las 62 UR más 2,5 UR por cada integrante del grupo familiar.',
              '**ASSE con cuota:** si superás ese ingreso, o si ya tenés otra cobertura individual sin derecho a FONASA, pagás la Cuota ASSE mensual (Decreto 287/012).',
              '**Precio en la mutualista:** lo fija cada institución, por eso no publicamos un precio de cuota. Pedilo por escrito a la tuya.',
              '**Aumento de la cuota:** el Poder Ejecutivo sólo autoriza el máximo. Fue 2,50 % en enero de 2026 (Decreto 317/025, artículo 5) y 2,13 % en julio de 2026 (Decreto 163/026, artículo 5).',
              '**Tickets y órdenes:** tope de $ 880 por tasa moderadora. Las que ya estaban entre $ 660 y $ 880 sólo pudieron subir 1,60 % en julio.',
              '**Antes de cambiar:** pedí copia de tu historia clínica y las recetas vigentes.',
            ],
          },
          {
            type: 'text',
            text: 'La lista de beneficiarios del BPS incluye trabajadores con 13 jornales o 1,25 BPC, unipersonales, monotributistas, funcionarios y servicios personales, entre otros. No incluye una categoría de afiliación voluntaria para quien se quedó sin trabajo.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Es una ausencia en la norma',
            text: 'Los artículos 61 a 71 de la Ley 18.211 tampoco prevén la afiliación voluntaria. No hay una frase que la prohíba.',
          },
        ],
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
        body: 'El FONASA uruguayo, el de la Ley 18.211, no emite bonos. Si buscaste «cuántos días duran los bonos de FONASA» o «comprar bonos de FONASA estando cesante», la respuesta es de Chile.',
        blocks: [
          {
            type: 'table',
            caption: 'FONASA en cada país',
            headers: [{ title: 'Chile' }, { title: 'Uruguay' }],
            rows: [
              [
                'Vende Bonos de Atención de Salud en su Modalidad Libre Elección',
                'Financia la cuota salud que recibe tu prestador',
              ],
              [
                'Según su página, tienen vigencia de 30 días para usarse y pueden devolverse hasta 5 años después de emitidos',
                'En la mutualista pagás tasas moderadoras (tickets y órdenes), con tope de $ 880 por tasa fijado por decreto',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Una orden es el copago de alguien ya afiliado: sin cobertura, no podés comprar una para atenderte. Primero resolvé la afiliación, como socio individual o en ASSE. Después vienen las órdenes.',
          },
        ],
      },
      {
        heading: 'Cuando volvés a trabajar',
        body: 'Volvés a ser usuario del Seguro Nacional de Salud cuando cumplís 13 jornadas de trabajo en el mes o cobrás al menos 1,25 BPC. La afiliación es automática y la cobertura rige desde el día en que se hace.',
        blocks: [
          {
            type: 'stats',
            stats: [
              { label: '1,25 BPC en 2026', value: '$ 8.580', note: 'BPC de $ 6.864' },
              {
                label: 'Para elegir otro prestador',
                value: '180 días',
                note: 'Sólo en las causales del artículo 2 del Decreto 344/020',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**A qué prestador vas:** al último integral en el que estuviste amparado por FONASA.',
              '**Si no hay registro:** vas a ASSE, cuando no lo hay en el BPS ni en el Registro Único de Cobertura de Asistencia Formal del MSP.',
              '**Si elegís otro prestador:** el cambio tiene efecto desde el primer día del mes siguiente.',
              '**El hueco sin cobertura:** desde tu último día cubierto hasta el primer mes del trabajo nuevo, lo cubrís por tu cuenta, como socio individual o en ASSE.',
              '**Hijos con los 12 meses del artículo 30:** ese amparo termina apenas vuelven a quedar cubiertos por vos.',
            ],
          },
        ],
      },
      {
        heading: 'Y la devolución FONASA del año en que te quedaste sin trabajo',
        body: 'Si estuviste parte del año sin trabajo, el BPS arma el tope de tu devolución sólo con los meses en que fuiste beneficiario. Por eso el tope de ese año es más chico.',
        blocks: [
          {
            type: 'text',
            text: 'Cada setiembre el BPS devuelve el excedente de aportes del año anterior. Lo compara contra un tope: el costo promedio equivalente de tu cobertura más 25 %.',
          },
          {
            type: 'list',
            items: [
              '**La regla:** el BPS computa «exclusivamente los meses del ejercicio en los cuales la persona fue beneficiaria».',
              '**Meses en seguro de paro:** cuentan, porque del subsidio se descuenta FONASA.',
              '**Meses sin trabajo y sin subsidio:** no suman tope, pero tampoco aportes.',
              '**Referencia para 2026:** si estuviste parte del año sin trabajo, los $ 122.629 de promedio mensual que publica el BPS no te aplican tal cual, porque tu tope es más chico.',
            ],
          },
          { type: 'text', text: 'Cuándo se cobra y dónde se consulta:' },
          {
            type: 'list',
            items: [
              '**Pago del ejercicio 2025:** desde el 21 de setiembre de 2026, a más de 152.000 personas, por unos 8.676 millones de pesos, con 8 % de retención de IRPF.',
              '**Dónde consultar:** bps.gub.uy, 0800 2016 o WhatsApp 092 366 272.',
            ],
          },
        ],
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
        a:
          'No: en Uruguay el FONASA no vende bonos ni admite la afiliación voluntaria de desempleados. No hay ninguna categoría así en la lista de beneficiarios del BPS ni en la Ley 18.211.\n' +
          'Lo que tenés depende de dónde estés parado:\n' +
          '- Si cobrás el seguro de paro: seguís con FONASA, porque del subsidio se descuenta el aporte.\n' +
          '- Si no lo cobrás: la cobertura llega hasta el último día del mes en que te desvinculaste o en que terminó el subsidio, según la pregunta frecuente del BPS actualizada el 15 de setiembre de 2025.\n' +
          'Después, las salidas son dos:\n' +
          '- ASSE: gratis si los ingresos del hogar no superan 62 UR más 2,5 UR por integrante, o pagando la Cuota ASSE.\n' +
          '- Tu mutualista: quedarte como socio individual.\n' +
          'La única cuota que un particular le paga al FONASA es la de los hijos de 18 a 21 años, $ 3.513 por mes desde julio de 2026 según el cuadro del MSP.\n' +
          'Los «bonos» de esa búsqueda son los Bonos de Atención de Salud del FONASA de Chile, que es otro sistema.',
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
        body: 'Sí, dentro de un tope y para ciertos fallecidos. En 2026 el BPS paga hasta $ 44.716 por todo concepto, por única vez, si el trabajador o jubilado no tenía un servicio fúnebre contratado.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué cubre:** las expensas funerarias propiamente dichas y los gastos complementarios.',
              '**Gastos complementarios, según el BPS:** "sala velatoria, traslado del cuerpo a cementerio municipal y tasa de inhumación".',
              '**Tope de los complementarios:** $ 22.358, dentro del total.',
              '**Si sólo se pagó la sala velatoria:** el tope es de $ 8.304.',
              '**Vigencia:** el tope total rige desde el 1 de enero de 2026. En 2025 era de $ 42.197.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No se deposita solo',
            text: 'El trámite pide la factura detallada y el recibo del sepelio. Se reconoce el gasto acreditado, con esos topes como máximo.',
          },
        ],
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
        body: 'Según la ficha oficial, una persona con vínculo con el BPS: jubilada, en actividad, en subsidio por desempleo o enfermedad, declarada ausente por la Justicia o que dejó de trabajar, con condiciones. No corresponde por cualquier fallecimiento.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Jubilados y personas en actividad:** "sin importar el período trabajado".',
              '**En subsidio:** quienes estaban cobrando por desempleo o por enfermedad.',
              '**Desocupados:** si el cese en la actividad, en el seguro de paro o en el subsidio por enfermedad ocurrió dentro de los 12 meses anteriores al fallecimiento.',
              '**Desvinculados:** si ese cese fue antes de esos 12 meses. En ese caso se exige un mínimo de 10 años de servicios.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Si dejó de trabajar sin jubilarse',
            text: 'Mirá con cuidado la fecha del último cese, sobre todo si era una persona mayor. Si fue hace más de un año, lo que decide es si llegó a los diez años de servicios.',
          },
        ],
      },
      {
        heading: '¿Quién lo cobra? El que pagó el sepelio',
        body: 'Lo cobra quien pagó el sepelio y puede acreditarlo, sea familiar o un tercero. También se puede ceder el derecho para que lo cobre la empresa fúnebre.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Causahabientes con derecho a pensión:** según la ficha del BPS, pueden cobrarlo "los causahabientes con derecho a pensión, siempre que se hayan hecho cargo del sepelio".',
              '**Si no pagaron ellos:** según la misma ficha, se abona a la persona que acredite haber pagado los costos.',
              '**Factura y recibo:** conviene que identifiquen claramente a quien pagó. Decidan quién va a ser antes de pagar.',
            ],
          },
          {
            type: 'text',
            text: 'Sobre la cesión, la ficha dice: "Podrá realizarse una cesión de derechos al representante de la empresa fúnebre ante BPS a efectos de que este lo haga efectivo en forma directa". En ese caso, la empresa gestiona el cobro.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de firmar la cesión',
            text: 'Preguntale a la empresa si trabaja así. Pedile por escrito qué parte del servicio cubre el subsidio y qué parte pagás vos.',
          },
        ],
      },
      {
        heading: 'Si tenía servicio fúnebre en la mutualista o en una cooperativa',
        body: 'Si tenía una cobertura que paga el sepelio, no corresponde el subsidio, salvo la de Tutela Social, del Ministerio de Defensa Nacional, que no lo excluye. El BPS sí puede reintegrar los gastos complementarios que la cobertura no incluía, hasta $ 22.358.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué se reintegra:** sala velatoria, traslado a un cementerio municipal y tasa de inhumación, a quien acredite haberlos pagado. El tope rige desde enero de 2026.',
              '**"Negativo" de cobertura fúnebre:** el BPS lo pide de los lugares donde suele estar, como el prestador de salud, cooperativas o ANDA.',
              '**Para los complementarios:** pide el detalle de los rubros que cubría el régimen al que estaba afiliado.',
              '**Con Tutela Social:** según el BPS, esa cobertura paga lo que supere el tope que abona el organismo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cementerio privado',
            text: 'El traslado del cuerpo no se paga cuando el sepelio se hace en un cementerio privado.',
          },
        ],
      },
      {
        heading: 'Los papeles que te van a pedir',
        body: 'Cédulas, partida de defunción, factura y recibo del sepelio, declaración de la empresa fúnebre y negativo de cobertura. Juntalos desde el primer día, porque la partida vence rápido.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cédula de identidad vigente:** del fallecido y de quien solicita.',
              '**Partida de defunción:** tiene una validez de 30 días.',
              '**Factura y recibo:** la factura tiene que ser detallada y el recibo, del pago del sepelio.',
              '**Declaración de la empresa fúnebre:** que el fallecido no estaba afiliado a un sistema de pago previo.',
              '**Negativo de cobertura fúnebre:** del prestador de salud, cooperativas, ANDA y similares.',
              '**Si reclamás sólo gastos complementarios:** se agrega el detalle de los rubros que cubría el régimen al que estaba afiliado.',
            ],
          },
          {
            type: 'text',
            text: 'El trámite se hace en las sucursales del BPS, de lunes a viernes de 9:15 a 16:00. La ficha habilita además una casilla de correo electrónico para quienes lo gestionan desde el interior.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El plazo corre igual',
            text: 'Si algún papel tarda, no esperes a tenerlo todo para averiguar.',
          },
        ],
      },
      {
        heading: 'El plazo: 180 días desde el día siguiente al fallecimiento',
        body: 'Tenés 180 días para presentarte, contados desde el día siguiente al fallecimiento. Conviene que haga el trámite quien pagó el servicio, apenas tenga la factura y el recibo.',
        blocks: [
          {
            type: 'text',
            text: 'La regla está escrita sin margen: "El plazo de presentación es de 180 días desde el día siguiente al fallecimiento del causante". Es fácil que se pase si un familiar pagó el sepelio y otro se ocupa de la sucesión, la pensión o las cuentas.',
          },
          {
            type: 'list',
            items: [
              '**Subsidio por expensas funerarias:** reintegra un gasto puntual del sepelio.',
              '**Pensión por sobrevivencia:** es otra prestación del BPS, con su propio trámite. No se pide con este formulario.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Un trámite no inicia el otro',
            text: 'Si hay alguien con derecho a pensión, anotá los dos en la misma lista de pendientes.',
          },
        ],
      },
      {
        heading: 'Antes de contratar el servicio fúnebre',
        body: 'Averiguá tres cosas: si el fallecido tenía cobertura, cómo trabaja la empresa con el subsidio y dónde va a ser la inhumación. Así podés hacer la cuenta antes de firmar, porque con la urgencia se firma lo que después no se puede cambiar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Cobertura:** llamá a su mutualista y a cualquier cooperativa o servicio del que fuera socio. Eso define si pedís el subsidio completo o sólo los gastos complementarios.',
              '**Empresa:** si acepta la cesión de derechos ante el BPS, pedí que el presupuesto separe lo que entra en los topes de 2026 de lo que pagás aparte.',
              '**Inhumación:** el BPS no reintegra el traslado a un cementerio privado.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá todo con fecha',
            text: 'La factura detallada, el recibo y la partida de defunción, que para este trámite sólo vale 30 días.',
          },
        ],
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
        body: 'Sí. El camino depende de una pregunta: ¿necesitás sumar años trabajados en el país donde vivís?',
        blocks: [
          {
            type: 'list',
            items: [
              '**País con convenio, sumando años de allá:** te dirigís "al organismo de seguridad social de su país de residencia" para ampararte al convenio. Ese organismo le remite la solicitud al BPS.',
              '**País sin convenio, o te alcanzan los años en Uruguay** y no necesitás computar nada de afuera: podés pedirla directamente en las oficinas del BPS o a través de un apoderado.',
              '**Teléfono del BPS desde el exterior:** +598 1997 0000, de lunes a viernes de 8 a 18.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Esta guía cubre el BPS',
            text: 'Si tus años están en otra caja uruguaya, como la policial, la militar o la de profesionales, el trámite se hace con esa caja.',
          },
        ],
      },
      {
        heading: '¿Con qué países tiene convenio Uruguay?',
        body: 'Con España, Italia, Estados Unidos, Argentina y Brasil, entre otros, según la versión de la lista actualizada en setiembre de 2026. La mantiene el BPS: mirala antes de iniciar nada, porque define el camino.',
        blocks: [
          {
            type: 'table',
            caption: 'Países por tipo de convenio',
            headers: [{ title: 'Convenio' }, { title: 'Países' }],
            rows: [
              [
                'Bilaterales',
                'España, Italia, Francia, Alemania, Estados Unidos, Canadá, Chile e Israel, entre otros',
              ],
              ['Multilateral del Mercosur', 'Argentina, Brasil y Paraguay'],
              ['Convenio Multilateral Iberoamericano de Seguridad Social', 'Por ejemplo, Perú'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Qué permiten, según el BPS:** la "acumulación de períodos de servicio en ambos países" y el traslado temporal de trabajadores.',
              '**Cobro afuera, según el BPS:** permiten el "pago de jubilaciones y pensiones en el exterior sin quitas ni retenciones".',
              '**Reglas propias:** cada convenio tiene su texto y sus reglas. La lista te dice si hay convenio, no cómo se aplica en tu caso.',
              '**Si tu país no figura:** los años de allá no se suman a los de acá, pero lo que generaste en Uruguay se puede pedir y cobrar desde afuera.',
            ],
          },
        ],
      },
      {
        heading: 'Cómo se suman los años: cada país paga su parte',
        body: 'En el Mercosur, los años de los dos países se suman para ver si llegás al requisito y después cada país paga la parte proporcional a lo que aportaste en él. Con otros convenios, mirá el texto del tuyo.',
        blocks: [
          {
            type: 'text',
            text: 'Es frecuente creer que, con el convenio, Uruguay te paga una jubilación entera por años trabajados afuera. No funciona así. Lo muestra el artículo 7 del Acuerdo Multilateral de Seguridad Social del Mercosur:',
          },
          {
            type: 'list',
            items: [
              '**Suma de años:** "Los períodos de seguro o cotización cumplidos en los territorios de los Estados Partes serán considerados, para la concesión de las prestaciones por vejez, edad avanzada, invalidez o muerte".',
              '**Pago:** su reglamento "establecerá también los mecanismos de pago a prorrata de las prestaciones".',
              '**Resultado en el Mercosur:** dos prestaciones, una de cada país, cada una en proporción a tus años allí.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá tu historia laboral',
            text: 'Hacelo en los dos países antes de decidir cuándo pedirla: un período que no figura registrado no se suma.',
          },
        ],
      },
      {
        heading: 'Cómo te llega la plata: el giro al exterior',
        body: 'Una vez otorgada, la jubilación del BPS se puede cobrar donde vivas. El BPS envía el giro al exterior "a partir del 5to día hábil de cada mes en la moneda del país de residencia".',
        blocks: [
          {
            type: 'text',
            text: 'El BPS no cobra comisión por realizar el giro, pero el BROU descuenta una comisión de US$ 8, cualquiera sea el destino, según la ficha actualizada el 2 de setiembre de 2025.',
          },
          {
            type: 'list',
            items: [
              '**También se giran** las rentas permanentes del BSE, de las AFAP y por accidentes de trabajo.',
              '**Banco del resto del mundo:** tenés que darle al BPS el código IBAN de tu cuenta y el código SWIFT del banco pagador.',
              '**Argentina:** tiene un circuito propio. El titular necesita DNI argentino y cobra con una tarjeta Banelco, que se retira en la sucursal del BROU en Buenos Aires.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si cambiás de banco o país',
            text: 'Actualizá esos datos con el BPS antes del siguiente giro.',
          },
        ],
      },
      {
        heading: 'Lo que no viaja: pensión a la vejez, invalidez y prestaciones de activos',
        body: 'La ficha del BPS excluye expresamente de los giros al exterior la pensión a la vejez, la pensión por invalidez y las prestaciones de activos.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Resolvelo antes del viaje',
            text: 'Si vos o alguien de tu familia cobra una de ellas y se quiere mudar, conviene verlo antes con el BPS, cuando todavía se puede hacer el trámite en una oficina.',
          },
          {
            type: 'text',
            text: 'Las prestaciones que sí se giran, como la jubilación, tienen otra condición: demostrar que seguís vivo. El BPS vincula el giro con la fe de vida y con la denuncia de fallecimiento, que es parte del mismo control.',
          },
          {
            type: 'text',
            text: 'El giro depende de que la fe de vida esté vigente. Esa vigencia depende de la modalidad con que la acreditaste, que se ve en la sección siguiente.',
          },
        ],
      },
      {
        heading: 'La fe de vida: cada cuánto hay que renovarla',
        body: 'Cada 90 días si la hacés con biometría o presencial, y cada 60 días con documentación física. Son las vigencias que publicó el BPS para uruguayos residentes en el exterior que cobran prestaciones, y rigen desde el 1 de julio de 2025.',
        blocks: [
          {
            type: 'table',
            caption: 'Cómo cambió la vigencia, según el BPS',
            headers: [{ title: 'Modalidad' }, { title: 'Antes' }, { title: 'Ahora' }],
            rows: [
              ['Biometría (reconocimiento facial)', '30 días', '90 días'],
              ['Documentación física', '90 días', '60 días'],
              ['Presencial', '90 días', '90 días'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Tu vencimiento:** es la fecha de tu última acreditación más el plazo de la modalidad que usaste. Anotalo en el mismo calendario que el día de cobro.',
              '**Si dependés de un certificado en papel:** es lo que más rápido vence. Pedí el turno con margen, no esperes a la última semana.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No la dejes vencer',
            text: 'Si vivís afuera y cobrás del BPS, tenés que acreditar periódicamente que estás vivo.',
          },
        ],
      },
      {
        heading: 'Un apoderado en Uruguay: cómo tiene que venir la carta poder',
        body: 'La carta poder firmada en el extranjero debe venir apostillada o visada, y vale 180 días. Un poder general de administración y disposición hay que protocolizarlo ante escribano uruguayo antes de presentarlo en el BPS, y vale 30 días desde la protocolización.',
        blocks: [
          {
            type: 'text',
            text: 'Con un apoderado podés pedir la jubilación sin viajar, o dejar que alguien de confianza haga gestiones acá. Lo que más traba el trámite es la forma de la carta poder.',
          },
          {
            type: 'list',
            items: [
              '**Lo que pide el BPS:** "si el titular se encuentra en el extranjero, la carta poder debe estar apostillada o visada (180 días de vigencia)".',
              '**Sin apostilla:** necesita la visación del consulado en el país donde se firmó y después la legalización en Uruguay ante el Ministerio de Relaciones Exteriores.',
              '**En otro idioma:** tiene que traducirla un traductor público.',
              '**Cobro de haberes:** el poder puede incluirlo. Si cobrás por banco, la ficha te manda a arreglarlo directamente con el banco.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuidá los plazos',
            text: 'El poder general de administración y disposición tiene la vigencia más corta. Por los plazos, conviene firmar el poder cerca del momento en que se va a usar.',
          },
        ],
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
        body: 'Es plata, no una caja con comida: un pago único en el año que se agrega a la pasividad de noviembre. En 2026 son $ 3.293, que se pagan a partir del miércoles 2 de diciembre.',
        blocks: [
          {
            type: 'text',
            text: 'El BPS la define como "una partida monetaria que se abona una vez al año a pasivos que reúnen ciertas condiciones". Anunció la de este año el 18 de noviembre de 2026.',
          },
          {
            type: 'list',
            items: [
              '**Cómo se cobra:** junto con las pasividades de noviembre y por el medio por el que cobrás habitualmente.',
              '**No es un aumento:** no sube la jubilación ni se repite todos los meses.',
              '**Cuántos la reciben:** el BPS estima unas 165.816 personas, por un total de 546 millones de pesos.',
              '**En 2025:** fue de $ 3.151, pagada también desde el 2 de diciembre.',
            ],
          },
        ],
      },
      {
        heading: 'Cada año se fija de nuevo',
        body: 'La canasta no está fijada para siempre: su monto y sus condiciones se definen para cada edición. Por eso la pregunta vuelve cada fin de año.',
        blocks: [
          {
            type: 'text',
            text: 'La tabla muestra las cuatro ediciones con su monto oficial. En qué se apoya cada edición:',
          },
          {
            type: 'list',
            items: [
              '**Decreto 345/023**, de octubre de 2023: la autorizó para 2023 y para 2024.',
              '**Decreto 264/025**, firmado el 25 de noviembre de 2025: la autorizó para 2025.',
              '**Edición 2026:** el BPS publicó el monto y las condiciones el 18 de noviembre; no encontramos un decreto de este año.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Sin decreto de 2026 a la vista',
            text: 'Ni el anuncio ni la ficha del BPS citan un decreto nuevo: la ficha sigue nombrando como normativa los Decretos 345/023 y 264/025. Buscamos en IMPO al 22 de noviembre de 2026.',
          },
        ],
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
        body: 'En 2026 el BPS fija el tope en ingresos personales de hasta $ 21.888 nominales por mes, evaluados a setiembre. En la práctica es para quien cobra cerca de la mínima: con una pasividad de $ 22.000 quedás afuera.',
        blocks: [
          {
            type: 'table',
            caption: 'Tope de ingresos por edición',
            headers: [
              { title: 'Año' },
              { title: 'Tope por mes' },
              { title: 'En BPC' },
              { title: 'Se mide' },
            ],
            rows: [
              ['2026', '$ 21.888', '3,1889 BPC', 'A setiembre'],
              ['2025', '$ 20.458', '3,111 BPC', 'Al 31 de octubre de 2025'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Pensionistas por sobrevivencia:** además de su propia pasividad, el promedio de ingresos de su núcleo familiar tampoco puede pasar de 3,1889 BPC.',
              '**De dónde salió el tope de 2025:** el artículo 2 del Decreto 264/025 alcanzaba a quienes percibían "hasta el monto mínimo vigente de jubilación y pensión". El BPS lo tradujo a esa cifra.',
              '**Cambia cada año:** el número de un año no sirve para decidir si te toca al siguiente.',
            ],
          },
        ],
      },
      {
        heading: 'Quién queda afuera aunque cobre poco',
        body: 'Quienes no residen en Uruguay, los pensionistas menores de 65 años y los jubilados o pensionistas por sobrevivencia con cualquier otro ingreso, aunque sea chico. También los jubilados por acumulación o convenio internacional que no llegan al mínimo de servicios en el BPS.',
        blocks: [
          {
            type: 'text',
            text: 'Cobrar poco no alcanza: las exclusiones pesan tanto como el tope. La de otros ingresos figura en la ficha del BPS de 2026.',
          },
          {
            type: 'list',
            items: [
              '**Pensionistas por vejez e invalidez:** son la excepción escrita en 2026. Pueden tener otros ingresos si, sumados a la pensión, no pasan de 3,1889 BPC ($ 21.888).',
              '**Edad de los pensionistas:** se piden 65 años o más. El anuncio dice ser mayor de 65 años al 30 de setiembre de 2026.',
              '**Jubilados por acumulación** con otras cajas o por convenio internacional: tienen que tener más del 50 % de sus servicios en el BPS.',
              '**Si vivís en otro país:** esta partida no te alcanza, aunque cobres tu jubilación del BPS.',
              '**Asistencia a la Vejez del MIDES:** sus beneficiarios también la reciben si cumplen las condiciones.',
            ],
          },
        ],
      },
      {
        heading: '¿Hay que anotarse para cobrarla?',
        body: 'No. En 2026 el BPS no pide ningún trámite: llega por tu medio de cobro habitual, con las pasividades de noviembre. En la edición 2025, los pensionistas por sobrevivencia que no la cobraron tenían que presentar una declaración jurada; para 2026 el BPS no publicó si se repite.',
        blocks: [
          {
            type: 'text',
            text: 'Para 2026, ni el anuncio ni la ficha del BPS mencionan una inscripción o una declaración jurada.',
          },
          {
            type: 'text',
            text: 'En la de la edición 2025 se declaraba el ingreso promedio del núcleo familiar, con plazo hasta el 5 de enero de 2026.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Si en diciembre no te llega',
            text: 'Si sos pensionista por sobrevivencia, lo primero es consultar en el BPS si ese mismo camino vuelve a estar abierto este año.',
          },
        ],
      },
      {
        heading: 'Cómo saber si te corresponde, en cinco preguntas',
        body: 'Con las reglas de 2026, lo sabés contestando cinco preguntas con tu recibo de pasividad. En principio te corresponde si todas te dan a favor; la liquidación la hace el BPS con sus propios registros.',
        blocks: [
          {
            type: 'list',
            items: [
              '**¿Vivís en Uruguay?** Si no, no corresponde.',
              '**¿Cuánto ganás?** Tus ingresos personales tienen que llegar como mucho a $ 21.888 nominales por mes.',
              '**¿Tenés otro ingreso?** Si sos jubilado o pensionista por sobrevivencia, quedás afuera. Si tu pensión es por vejez o invalidez, se suma a ella y el total no puede pasar de $ 21.888.',
              '**¿Sos pensionista?** Tenés que tener 65 años o más. Si tu pensión es por sobrevivencia, además hay un tope para el promedio de ingresos de tu núcleo familiar.',
              '**¿Sumaste años de otro país o de otra caja para jubilarte?** Más de la mitad de tus servicios tienen que estar en el BPS.',
            ],
          },
          {
            type: 'text',
            text: 'Si las cinco te dan a favor y no la cobraste, consultá en el BPS con tu cédula y tu último recibo. Ahí se ve qué dato te dejó afuera.',
          },
        ],
      },
      {
        heading: 'No confundirla con la prima por edad',
        body: 'Son dos prestaciones distintas del BPS, cada una con su propio control. Cumplir las condiciones de una no garantiza la otra.',
        blocks: [
          {
            type: 'table',
            caption: 'Canasta y prima por edad',
            headers: [{ title: 'Qué mirar' }, { title: 'Canasta' }, { title: 'Prima por edad' }],
            rows: [
              ['Edad para jubilados', 'Sin mínimo', 'Mayores de 70 años'],
              [
                'Tope de ingresos',
                'Cercano a la jubilación mínima: $ 21.888 en 2026',
                '3,7006 BPC, a enero del año en que se controlan los ingresos',
              ],
              [
                'Trámite',
                'Ninguno en 2026',
                'Declaración jurada de ingresos nominales personales y del núcleo familiar',
              ],
            ],
          },
          {
            type: 'text',
            text: 'Según el BPS, la prima por edad es para "los jubilados mayores de 70 años de menores recursos". Si tenés más de 70 años y cobrás poco, revisá las dos por separado con tu recibo en la mano.',
          },
        ],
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
        body: 'Fijate primero si cobrás al menos el mínimo. Si cobrás por debajo del laudo de tu categoría, lo que corresponde no es pedir un aumento sino reclamar la diferencia.',
        blocks: [
          {
            type: 'text',
            text: 'Muchas consultas sobre aumentos esconden otra pregunta: si el sueldo actual está bien. En Uruguay hay un piso que no se negocia con tu jefe, se consulta.',
          },
          {
            type: 'list',
            items: [
              '**Quién lo fija:** los Consejos de Salarios. El artículo 5 de la Ley 10.449 les da el cometido de "fijar el monto mínimo de los salarios por categoría laboral".',
              '**Qué más hacen:** por ese mismo artículo, actualizan las remuneraciones del sector privado.',
              '**Desde cuándo rige:** una vez que el Poder Ejecutivo registra y publica sus decisiones.',
              '**De qué depende:** del grupo de actividad de la empresa, del subgrupo y de tu categoría, no de lo que aceptaste al firmar.',
            ],
          },
          { type: 'text', text: 'Para saber cuál es el tuyo:' },
          {
            type: 'list',
            items: [
              '**Dónde confirmarlo:** el Ministerio de Trabajo tiene una consulta gratuita que responde por web sobre los acuerdos de cada sector, incluidos los aumentos y sus fechas de vigencia.',
              '**Cómo ubicarte:** el método para encontrar tu grupo y tu categoría está en nuestra página sobre cuánto te tienen que pagar.',
            ],
          },
        ],
        links: [
          {
            label: 'Cuánto me tienen que pagar: encontrá tu laudo',
            to: '/cuanto-me-tienen-que-pagar-uruguay',
          },
        ],
      },
      {
        heading: 'El aumento que llega sin pedirlo: la ronda 2025-2027',
        body: 'Además del mínimo, los Consejos de Salarios fijan cuánto sube tu sueldo y cuándo. Abajo va un acta real como ejemplo: tu grupo tiene sus propios ajustes, pero se leen igual.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Acta del ejemplo:** Grupo 10 (comercio en general), subgrupo 20 (barracas de cooperativas de cereales), firmada el 19 de noviembre de 2025.',
              '**Vigencia:** del 1 de julio de 2025 al 30 de junio de 2027, con ajustes el 1 de julio y el 1 de enero.',
              '**Porcentaje:** depende del nivel de sueldo. La tabla de ajustes muestra los cuatro de cada nivel, sin incluir los correctivos que prevé el acta.',
            ],
          },
          {
            type: 'table',
            caption: 'Niveles del acta del ejemplo, según el sueldo nominal al 30 de junio de 2025',
            headers: [{ title: 'Nivel' }, { title: 'Sueldo nominal para 44 horas semanales' }],
            rows: [
              ['Nivel I', 'Hasta $ 35.704'],
              ['Nivel II', 'De $ 35.705 a $ 151.459'],
              ['Nivel III', 'Desde $ 151.460'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Lineamientos de la ronda:** el Poder Ejecutivo los presentó el 3 de julio de 2025. No son el acuerdo de tu sector: cada grupo firma el suyo.',
              '**Qué plantean:** convenios a dos años, "aumentos salariales nominales semestrales, correctivos anuales" y tres franjas de salario con ajustes diferenciados.',
              '**A quiénes alcanzan:** unos 745.000 trabajadores privados, en 185 mesas.',
            ],
          },
        ],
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
        body: 'En esta ronda el porcentaje no es igual para todos: depende de tu franja. Antes de pedir, calculá cuánto te va a subir el sueldo sin hacer nada.',
        blocks: [
          {
            type: 'stats',
            stats: [
              {
                label: 'Nivel I',
                value: '3,07 %',
                note: 'Acta del ejemplo, ajuste de julio de 2025',
              },
              {
                label: 'Nivel III',
                value: '1,37 %',
                note: 'Acta del ejemplo, ajuste de julio de 2025',
              },
            ],
          },
          {
            type: 'list',
            items: [
              '**A quién alcanza en esa acta:** a "todo el personal dependiente de las categorías laudadas", no sólo a quien cobra el mínimo. Se aplicó sobre los salarios vigentes al 30 de junio de 2025.',
              '**Si en ese grupo ganás bien por encima del laudo:** el ajuste te toca igual, pero es el más chico. Cuanto más arriba estás, más de tu sueldo real depende de lo que negocies.',
              '**Si estás en la franja baja:** el convenio ya te da el ajuste más alto. Lo que más plata te puede mover es verificar que estés bien categorizado, no negociar.',
            ],
          },
          {
            type: 'text',
            text: 'Para hacer la cuenta, ubicá tu nivel en el acta de tu propio grupo y fijate cómo escribe a quién alcanza el ajuste.',
          },
        ],
      },
      {
        heading: 'Si tu Consejo de Salarios firmó tarde: el retroactivo',
        body: 'Si tu grupo todavía no firmó, el aumento no se pierde: se paga hacia atrás desde la fecha de vigencia que fije el acuerdo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Ejemplo:** el acta que vimos se firmó en noviembre, pero su primer aumento rige desde el 1 de julio de 2025.',
              '**Cómo lo llama el BPS:** retroactividades por laudo, las que surgen de los acuerdos de los Consejos de Salarios.',
              '**Qué hace la empresa:** declara al BPS las diferencias de meses anteriores con rectificativas de las nóminas ya presentadas.',
              '**Cuándo vencen los aportes del retroactivo:** junto con las obligaciones del mes en que se publica el acta.',
              '**Qué te conviene hacer:** anotar, mes a mes, cuánto cobraste mientras tanto, para controlar que el retroactivo sea el correcto cuando llegue.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no aparece en tu recibo',
            text: 'Si el acuerdo ya se publicó y la diferencia no está en tu recibo, no se pide como favor: es plata que te deben.',
          },
        ],
      },
      {
        heading: 'Si hacés tareas de otra categoría, eso no se pide: se reclama',
        body: 'Si tus tareas corresponden a una categoría con un mínimo más alto, el tema no es un aumento sino tu categoría. Si el error se confirma, corresponde corregirla, no negociar un monto.',
        blocks: [
          {
            type: 'text',
            text: 'Es la situación de quien entró para un puesto y terminó cubriendo también las tareas de otros. El mínimo se fija por categoría laboral.',
          },
          {
            type: 'list',
            items: [
              '**Qué llevar a la charla:** la descripción de tu puesto y la de la categoría superior.',
              '**Qué verificar antes:** tu categoría, en la consulta gratuita del Ministerio de Trabajo. Así dejás de pedir un favor y pasás a señalar un error, que además tiene fecha de inicio.',
              '**Por encima del laudo:** el sueldo se pacta entre vos y la empresa.',
              '**Límite legal:** una diferencia de sueldo no puede responder a una discriminación. La Ley 16.045 la prohíbe por sexo en el trabajo e incluye expresamente el "criterio de remuneración".',
            ],
          },
        ],
      },
      {
        heading: 'Por encima del laudo: cuándo pedir',
        body: 'No hay un plazo legal que esperar ni uno que te habilite: es una negociación y el momento lo elegís vos. Conviene pedir cuando hay una razón nueva que la empresa pueda reconocer.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Evaluación:** el cierre de un período, si la empresa lo tiene.',
              '**Más trabajo:** te sumaron tareas o responsabilidades que no estaban en tu puesto.',
              '**Un resultado:** medible y que puedas atribuirte.',
              '**Otra oferta:** concreta, de otro lado.',
              '**Cuándo evitarlo:** la semana de un problema grave de la empresa y el día en que estás enojado.',
            ],
          },
          {
            type: 'text',
            text: 'Esperar a cumplir el año es un consejo muy repetido, sin respaldo legal. Sí tiene una lógica práctica: en los primeros meses la empresa todavía está invirtiendo en enseñarte.',
          },
          {
            type: 'text',
            text: 'Si llevás poco tiempo, lo razonable suele ser acordar desde ya una fecha de revisión y llegar a ella con pruebas de lo que hiciste.',
          },
        ],
      },
      {
        heading: 'Con qué argumentos, y por qué no existe un porcentaje correcto',
        body: 'No existe un porcentaje correcto para pedir: desconfiá de quien te dé uno. Lo que funciona es llegar con una cifra concreta, no con un "quiero ganar más", y con tres argumentos armados.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Lo que hacés:** tus tareas y responsabilidades de hoy, comparadas con la descripción del puesto por el que te contrataron.',
              '**Lo que lograste:** resultados con fecha y, si se puede, con números.',
              '**Lo que vale afuera:** ofertas o entrevistas reales para puestos parecidos, no promedios sueltos de internet.',
              '**Lo que no funciona:** tus gastos. La empresa paga el puesto, no tu presupuesto.',
            ],
          },
          {
            type: 'text',
            text: 'Los únicos porcentajes con respaldo oficial son los del convenio de tu grupo. Todo lo que esté por encima es una negociación entre dos partes.',
          },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Si te dicen que no',
                text: 'Preguntá qué tendría que pasar para que sea que sí y en qué fecha lo vuelven a mirar.',
              },
              { title: 'Después de la reunión', text: 'Confirmalo en un correo.' },
            ],
          },
        ],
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
        body: 'Cambian dos rubros: el despido agrega la indemnización y la posibilidad de cobrar el seguro de paro. Lo ya generado se cobra en los dos casos. La diferencia es menor de lo que se cree.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Indemnización, mensuales:** "remuneración total correspondiente a un mes de sueldo por cada año o fracción de actividad", sin antigüedad mínima.',
              '**Indemnización, jornaleros:** tienen su propio régimen, que explicamos en la página de indemnización.',
              '**Seguro de paro:** tiene sus propios requisitos.',
            ],
          },
          {
            type: 'text',
            text: 'Sobre el abandono del empleo, el Ministerio de Trabajo dice que la empresa "lo único que debe abonar es la licencia no gozada, el salario vacacional y el aguinaldo generado, y no corresponde la indemnización por despido". Esa misma lógica rige para la renuncia.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'No sirve cualquier acuerdo',
            text: 'Indemnización y seguro de paro son lo que está en juego cuando pedís que te despidan. Ninguno de los dos se consigue con cualquier acuerdo.',
          },
        ],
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
        body: 'Sí, pedirlo no está prohibido. Lo que no podés es decidirlo vos, porque el despido es de la empresa.',
        blocks: [
          {
            type: 'text',
            text: 'El BPS lo definió al resolver un caso: el despido "es un acto unilateral del empleador por el que se pone fin al contrato de trabajo, que no requiere el consentimiento de la otra parte".',
          },
          {
            type: 'list',
            items: [
              '**La empresa decide despedirte:** si le planteás que te querés ir y te despide pagando lo que manda la ley, formalmente es un despido y cobrás la indemnización.',
              '**Seguro de paro en ese caso:** lo que cuenta es que la desocupación no haya sido imputable a tu voluntad, como se ve más abajo.',
              '**Hay un trato:** si te vas y a cambio te dan algo, o vos resignás algo, deja de ser un acto unilateral. Pasa a ser un acuerdo de voluntades, con otras consecuencias.',
              '**Poco incentivo para aceptar:** despedirte le cuesta la indemnización a la empresa. Que te vayas por tu cuenta se la ahorra.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Pensalo antes de renunciar',
            text: 'Si te llega el rumor de que te van a despedir y el clima empeora, pensalo dos veces antes de renunciar.',
          },
        ],
      },
      {
        heading: 'El seguro de paro mira si la salida fue forzosa',
        body: 'Sí: no alcanza con que el formulario diga despido, importa si la desocupación fue forzosa. En un egreso pactado, aunque cobres la indemnización, el seguro de paro puede quedar afuera.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 2 del Decreto-Ley 15.180 paga el subsidio a quien esté "en situación de desocupación forzosa no imputable a su voluntad o capacidad laboral".',
          },
          {
            type: 'list',
            items: [
              '**Caso concreto:** en la resolución R.D. 18-16/2005, el BPS negó el subsidio a ex trabajadores que se habían ido por un retiro incentivado.',
              '**Qué habían cobrado:** todos los créditos laborales, "incluida la indemnización por despido", más un monto adicional por la renuncia.',
              '**Por qué lo negó:** hubo "un acuerdo de voluntades" y por eso la desocupación "no reviste las características de forzosa e inimputable a sus voluntades".',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Alcance de esa resolución',
            text: 'Resolvió el caso de una empresa y manda aplicar el criterio a situaciones semejantes en esa empresa, no a todo el país. Pero muestra con qué vara mira el BPS un egreso pactado.',
          },
        ],
        links: [{ label: 'Seguro de paro: quién lo cobra', to: '/seguro-de-paro-uruguay' }],
      },
      {
        heading: 'Simular un despido: qué se arriesga',
        body: 'Si el despido es una ficción para cobrar el subsidio, lo cobrado no cumple la condición del artículo 2 del Decreto-Ley 15.180. Se arriesgan retenciones y multas.',
        blocks: [
          {
            type: 'text',
            text: 'La versión que circula es hacerse despedir, cobrar el seguro y devolver la indemnización por abajo. Conviene mirarla con las reglas del régimen, no con la confianza en el jefe.',
          },
          {
            type: 'list',
            items: [
              '**Retención (artículo 15):** faculta a retener de las prestaciones a servir "las sumas que los beneficiarios hubieren percibido indebidamente".',
              '**Multa (artículo 14):** de uno a cincuenta jornales o días de sueldo por cada trabajador comprendido, por infringir normas que controla el seguro de desempleo. Se duplica si hay reincidencia.',
              '**Si querés tiempo para un proyecto:** el camino limpio es negociar con la empresa una licencia o un cambio de horario, que no dependen de fingir nada.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El trato no protege a nadie',
            text: 'La devolución de la indemnización no queda en ningún papel que puedas mostrar. Lo único que la probaría es la propia maniobra.',
          },
        ],
      },
      {
        heading: 'Si te quieren sacar: esperar, o el despido indirecto',
        body: 'Si la empresa ya decidió prescindir de vos, lo que más plata te conserva suele ser seguir yendo hasta que llegue el despido, sin darle un motivo, mientras buscás otro trabajo.',
        blocks: [
          {
            type: 'text',
            text: 'Suele ser lo menos atractivo, pero renunciar en ese momento es regalarle la indemnización a la empresa. Si el problema es un incumplimiento grave del empleador, existe el despido indirecto.',
          },
          {
            type: 'list',
            items: [
              '**Despido indirecto:** te vas vos, pero la ruptura se le imputa al empleador y cobrás como si te hubieran despedido.',
              '**Antes de irte:** juntá recibos, mensajes y testigos.',
              '**Qué incumplimientos cuentan:** la guía de despido y liquidación explica cuáles lo configuraron en casos reales y cuáles no alcanzaron.',
              '**Si no podés pagar un abogado:** la guía de abogado gratis te dice qué puerta te corresponde según tu situación. Leela antes de firmar o de dar el portazo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Lo tenés que probar vos',
            text: 'El despido indirecto no está en una ley general. Si no lográs probarlo, a los ojos del expediente renunciaste.',
          },
        ],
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
        body: 'Con pocos meses podés cobrar indemnización por despido y no llegar al seguro de paro. En ese caso, para un mensual, la diferencia real con renunciar se reduce a una mensualidad.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Indemnización:** el Ministerio de Trabajo aclara que no se exige antigüedad mínima. Un mensual con cuatro meses cobra una mensualidad, porque la fracción de año cuenta como un año.',
              '**Seguro de paro:** para un mensual de industria y comercio, el BPS pide "haber computado 180 días en planilla" en los 12 meses previos a la desocupación.',
              '**Antes de decidir:** mirá tu historia laboral en el BPS para saber cuántos días en planilla tenés en los últimos doce meses.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Plazo para pedir el subsidio',
            text: 'El BPS indica solicitarlo "dentro de los 30 días corridos desde la fecha de egreso".',
          },
        ],
      },
      {
        heading: 'Certificarte para estirar el despido: lo que dice la ley',
        body: 'Si cumpliste los requisitos, no pueden despedirte mientras estás ausente por enfermedad ni en los treinta días desde el reintegro. Si lo hacen, la indemnización es doble, salvo excepciones que debe probar la empresa. No son meses ni el triple, como circula.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Durante la ausencia:** el artículo 23 del Decreto-Ley 14.407 prohíbe despedir o suspender al trabajador ausente por enfermedad que cumplió los requisitos.',
              '**Después del alta:** "el trabajador dado de alta no podrá ser despedido antes de que transcurran treinta días de su reincorporación".',
              '**Si la empresa lo viola:** corresponde que "el pago de la indemnización por despido sea el doble de la normal".',
              '**Excepciones al doble:** que la empresa pruebe la notoria mala conducta o que el despido no está vinculado con la enfermedad.',
            ],
          },
          {
            type: 'text',
            text: 'La certificación la da un médico por una enfermedad real. Usarla sin estar enfermo para forzar una indemnización mayor no es una estrategia, es fingir una enfermedad.',
          },
          {
            type: 'text',
            text: 'Si el trabajo te está enfermando de verdad, hablalo con tu médico: la ley te protege en esos términos.',
          },
        ],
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
        body: 'Sí, te corresponde. La Ley 12.840 no exige un año ni ninguna otra antigüedad: cobrás la doceava parte de lo que te pagaron en dinero en los meses trabajados del semestre.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si te vas o te despiden:** al terminar por renuncia, jubilación o despido, cobrás "el sueldo anual complementario en proporción al tiempo de permanencia en la empresa" (art. 3).',
              '**Si seguís trabajando:** la misma proporción rige cuando llega la fecha de pago y llevás pocos meses.',
              '**Ejemplo:** quien entró en marzo cobró en junio de 2026 la doceava parte de marzo, abril y mayo, y en diciembre la de junio a noviembre.',
            ],
          },
          {
            type: 'text',
            text: 'La excusa del "año de antigüedad" que repiten algunos empleadores está vencida: el artículo 6 pidió no menos de un año "en el año 1960", únicamente para el primer aguinaldo, y nunca más.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Cuándo se pierde',
            text: 'Sólo perdés la parte no cobrada por despido por notoria mala conducta (art. 3). Si te vas sin renunciar formalmente, perdés la indemnización por despido, pero la empresa igual debe abonar "la licencia no gozada, el salario vacacional y el aguinaldo generado", según las preguntas frecuentes del MTSS.',
          },
        ],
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
        body: 'Entra lo que te pagan en dinero como remuneración, salvo en el trabajo rural, donde también cuentan la alimentación y la vivienda. Quedan afuera el salario vacacional, los tickets de alimentación, las participaciones en los beneficios y el aguinaldo del año anterior.',
        blocks: [
          {
            type: 'text',
            text: 'La Ley 12.840 (art. 2) define la base: "la totalidad de las prestaciones en dinero originadas en la relación de trabajo que tengan carácter remuneratorio", pagadas en los doce meses anteriores al 1.º de diciembre.',
          },
          {
            type: 'list',
            items: [
              '**Beneficios y aguinaldo anterior:** los excluye la propia ley.',
              '**Salario vacacional:** lo excluye el Decreto 49/000.',
              '**Tickets de alimentación:** el MTSS explica que no entran porque no son dinero, aunque sí cuentan para la licencia, el salario vacacional y la indemnización por despido.',
              '**Excepción, trabajo rural:** la alimentación y la vivienda integran el aguinaldo aunque se reciban en especie, valuadas por el ficto legal (Ley 13.619, art. 1).',
            ],
          },
          { type: 'text', text: 'El presentismo del trabajo doméstico va aparte:' },
          {
            type: 'list',
            items: [
              '**Presentismo doméstico:** no es aguinaldo, pero se paga en las mismas oportunidades. Es la cuarta parte del medio aguinaldo, con los mismos rubros.',
              '**Quién lo cobra:** quien tuvo asistencia perfecta en el semestre. La enfermedad certificada y la licencia no cuentan como faltas.',
              '**Junio de 2026:** el BPS lo liquidó por asistencia perfecta de diciembre de 2025 a mayo de 2026, salvo que el empleador informara lo contrario hasta el 30 de junio.',
            ],
          },
        ],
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
        body: 'En la actividad privada, salvo la construcción (tercera fila de la tabla), el Decreto 113/026 fija las fechas de 2026: la primera cuota se pagó dentro de junio (tope 30 de junio) y la segunda se paga "hasta el 20 del mes de diciembre", que incluye ese día.',
        blocks: [
          { type: 'text', text: 'Las normas del sector privado:' },
          {
            type: 'list',
            items: [
              '**Ley 12.840 (art. 1):** fija el techo, "dentro de los diez días anteriores al 24 de diciembre", o sea del 14 al 23.',
              '**Decreto-Ley 14.525:** permite partirlo: "lo generado hasta el 31 de mayo dentro del mes de junio y el complemento antes del 24 de diciembre".',
              '**Decreto anual:** ejerce esa facultad y puede acortar el plazo. El de 2024 decía "antes del 20".',
              '**Decreto 113/026:** es el de 2026, promulgado el 29 de mayo de 2026 y publicado el 5 de junio. La segunda cuota cubre lo generado del 1.º de junio al 30 de noviembre.',
            ],
          },
          { type: 'text', text: 'Los funcionarios públicos:' },
          {
            type: 'list',
            items: [
              '**Norma propia:** cobran por el Decreto-Ley 14.360 y un decreto propio, no por la Ley 12.840.',
              '**Cuota de junio:** desde el 18 de junio de 2026, por lo generado del 1.º de diciembre de 2025 al 31 de mayo de 2026 (Decreto 122/026).',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Lo que no está definido',
            text: 'El 20 de diciembre cae domingo y el Decreto 113/026 no dice nada sobre días inhábiles. Al 22 de setiembre de 2026, la cuota de diciembre del sector público no tiene decreto.',
          },
        ],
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
        body: 'Si estás con subsidio por enfermedad, el BPS paga la cuota parte de aguinaldo de ese período y tu empleador, la de los días que trabajaste. En un accidente de trabajo, las fuentes consultadas no dicen quién la liquida.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Enfermedad, la norma:** "tendrá derecho a percibir una parte proporcional del aguinaldo por el tiempo que esté cobrando subsidio" (Decreto-Ley 14.407, art. 28). La paga el seguro de enfermedad, hoy administrado por el BPS.',
              '**Enfermedad, el monto:** según la página del BPS actualizada el 8 de setiembre de 2026, es el 70 % de la materia gravada, sin contar el aguinaldo, "más la cuota parte de aguinaldo".',
              '**Tope y comienzo:** según esa misma página, el tope es de $ 67.754 (valor de enero de 2026) y se cobra desde el cuarto día de certificación, o desde el primero si hay internación.',
              '**Recibos:** son dos, uno del BPS y otro del empleador.',
            ],
          },
          { type: 'text', text: 'Si fue un accidente de trabajo:' },
          {
            type: 'list',
            items: [
              '**Accidente, incapacidad temporaria:** el BSE cubre dos tercios del jornal (66,67 %) y el BPS agrega el 3,33 % restante hasta llegar al 70 %, según la página del BPS.',
              '**Incapacidad parcial:** el subsidio transitorio (hasta tres años) no menciona el aguinaldo.',
              '**Incapacidad total:** si el nuevo dictamen la configura, pasás a jubilación por incapacidad total, y un jubilado no cobra aguinaldo.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Accidente: preguntá antes',
            text: 'Ni la ley de accidentes ni las páginas del BSE consultadas dicen quién liquida la cuota parte de aguinaldo de la incapacidad temporaria. Preguntalo en el BSE o el BPS antes de darlo por hecho.',
          },
        ],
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
        body: 'Los subsidios por maternidad y paternidad incluyen por ley la cuota parte de aguinaldo. El seguro de paro no la prevé, pero cobrás lo generado antes de entrar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Monto por maternidad y paternidad:** promedio de los últimos seis meses "más la cuota parte correspondiente al sueldo anual complementario, licencia y salario vacacional" del período de amparo.',
              '**Norma y pago:** lo fija la Ley 19.161 (arts. 6 y 9). El BPS lo repite en sus páginas de maternidad y paternidad, en un solo pago por todo el período.',
              '**Seguro de paro:** el Decreto-Ley 15.180 no menciona el aguinaldo.',
              '**Paro por despido:** la página del BPS (actualizada el 26 de enero de 2026) fija porcentajes del promedio de los seis meses anteriores, sin cuota parte de aguinaldo.',
              '**Lo generado antes del paro:** lo paga el empleador en la fecha normal. El BPS no lo descuenta del subsidio: el aguinaldo figura entre los rubros que no se descuentan.',
              '**Suspensión total:** el BPS liquida el mes entero y aclara que el trabajador "solo puede haber cobrado aguinaldo y feriados pagos".',
            ],
          },
          {
            type: 'table',
            caption: 'Subsidio por desempleo por despido, topes 2026',
            headers: [
              { title: 'Mes' },
              { title: 'Mensuales y destajistas' },
              { title: 'Jornaleros' },
              { title: 'Tope' },
            ],
            rows: [
              ['Primero', '66 %', '16 jornales', '$ 93.155'],
              ['Segundo', '57 %', '14 jornales', '$ 80.445'],
              ['Tercero', '50 %', '12 jornales', '$ 67.754'],
              ['Cuarto', '45 %', '11 jornales', '$ 59.287'],
              ['Quinto', '42 %', '10 jornales', '$ 55.044'],
              ['Sexto', '40 %', '9 jornales', '$ 50.802'],
            ],
          },
        ],
        links: [
          {
            label: 'Seguro de paro: requisitos y cuánto se cobra',
            to: '/seguro-de-paro-uruguay',
          },
        ],
      },
      {
        heading: 'En negro: el derecho existe, lo que falta es la prueba',
        body: 'Te corresponde igual: el aguinaldo nace de la relación de trabajo, no del registro en el BPS. Lo que cambia es que tenés que probar el vínculo.',
        blocks: [
          {
            type: 'text',
            text: 'La Ley 12.840 obliga a "todo patrono". En noviembre de 2025 la prensa informó una sentencia que reconoció la dependencia entre PedidosYa y un repartidor y condenó a la empresa a pagar aguinaldo y aportes, sin que hubiera un recibo de sueldo.',
          },
          {
            type: 'list',
            items: [
              '**BPS, en línea:** "Denunciar diferencias de salarios y actividades no declaradas", con usuario personal. Sirve para actividades no declaradas o mal declaradas desde el 1.º de abril de 1996.',
              '**BPS, pruebas:** podés adjuntar recibos, sentencias u otros documentos. Si el BPS prueba la dependencia, reconstruye tu historia laboral.',
              '**MTSS, con vínculo vigente:** denuncia anónima en la Inspección General del Trabajo.',
              '**MTSS, si ya te fuiste:** Centro de Asesoramiento del MTSS y liquidación en DINATRA (0800 7171).',
              '**Juicio laboral:** es la tercera vía, y tiene plazo.',
              '**Qué guardar desde ahora:** mensajes, transferencias, horarios y nombres de testigos.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Tenés un año para reclamar',
            text: 'Las acciones prescriben al año, contado desde el día siguiente al cese, y cada crédito a los cinco años desde que fue exigible (Ley 18.091, arts. 1 y 2). La sola presentación en el MTSS pidiendo audiencia de conciliación interrumpe el plazo (art. 3).',
          },
        ],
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
        body: 'Te deben un 10 % más desde que el pago es exigible. Además, el empleador se expone a una multa, pero la cobra el Estado, no vos. Dónde reclamar depende de tu situación.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Recargo para vos:** la omisión de pago de cualquier crédito laboral genera "automáticamente, desde su exigibilidad, un recargo del 10 %" sobre lo adeudado (Ley 18.572, art. 29).',
              '**Ejemplo:** si el aguinaldo vencía el 20 de diciembre de 2026, desde el 21 te deben un 10 % más.',
              '**Multa al empleador:** el doble del sueldo anual complementario de cada trabajador (Ley 12.840, art. 7). Se acumula con el recargo.',
              '**Destino de la multa:** su percepción y destino los rige la Ley 5.427. Por eso ningún trabajador "cobra el doble".',
            ],
          },
          {
            type: 'table',
            caption: 'Dónde ir según tu situación',
            headers: [{ title: 'Situación' }, { title: 'Dónde' }],
            rows: [
              [
                'Seguís en la empresa y la infracción está ocurriendo',
                'Inspección General del Trabajo del MTSS',
              ],
              [
                'Seguís en la empresa y te deben el del semestre pasado',
                'División Consultas de DINATRA, con agenda al 0800 7171',
              ],
              [
                'Ya no trabajás ahí',
                'Centro de Asesoramiento del MTSS, en planta baja, u Oficinas de Trabajo del Interior',
              ],
              ['La empresa quebró', 'Fondo de Garantía de Créditos Laborales del BPS (Ley 19.690)'],
            ],
          },
          {
            type: 'list',
            items: [
              '**Inspección, contacto:** Oficina 108, Juncal 1511, lunes a viernes de 9 a 16, asesoramientoydenuncias@mtss.gub.uy.',
              '**Inspección, qué hace:** recibe denuncias anónimas y lista el aguinaldo entre sus materias. No calcula liquidaciones: eso lo hace DINATRA.',
              '**Fondo de Garantía, qué cubre:** aguinaldos, licencias y salarios vacacionales de los dos últimos años previos al cese de pago, más la multa del 10 %.',
              '**Fondo de Garantía, tope:** hasta 105.000 UI en un único pago.',
            ],
          },
        ],
        links: [
          {
            label: 'Cuánto me tienen que pagar',
            to: '/cuanto-me-tienen-que-pagar-uruguay',
          },
        ],
      },
      {
        heading: 'Construcción, jubilados, IRPF y las dos preguntas que no son de Uruguay',
        body: 'En la construcción el aguinaldo lo paga el BPS, no el patrón. Los jubilados y pensionistas no cobran aguinaldo. El IRPF grava el aguinaldo legal aparte, así que no te sube de franja.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Construcción, quiénes:** trabajadores de la Ley 14.411 con aportación Construcción. El BPS les paga también la antigüedad, la licencia y el salario vacacional.',
              '**Por qué el BPS:** la aportación unificada incluye aportes "para el pago de la licencia anual, del sueldo anual complementario y de las sumas para el mejor goce de la licencia" (Decreto 951/975, art. 1).',
              '**Períodos:** junio liquida de noviembre del año anterior a abril; diciembre, de mayo a octubre. No cobran quienes tienen nóminas impagas.',
              'El Fondo Social de la Construcción es otra prestación y su página no menciona el aguinaldo.',
              '**IRPF:** la DGI aplica al aguinaldo legal una tasa proporcional igual a la marginal máxima que ya pagás por el resto de tus rentas de trabajo.',
              '**IRPF, excedente:** sólo lo que exceda el mínimo legal por convenio se suma a los ingresos comunes.',
            ],
          },
          { type: 'text', text: 'Jubilados, y las dos preguntas que vienen de otros países:' },
          {
            type: 'list',
            items: [
              '**Canasta de fin de año del BPS:** partida única de $ 3.151 en la edición 2025, pagada desde el 2 de diciembre de 2025.',
              '**Quiénes la cobraron:** pasivos residentes con ingresos personales menores a $ 20.458 mensuales; los pensionistas, además, con 65 años o más.',
              '**Canasta 2026:** al 22 de setiembre de 2026 el BPS no publicó la edición 2026 ni su tope.',
              '**"15 días de sueldo":** es de la ley mexicana. El aguinaldo uruguayo no se mide en días: es la doceava parte de lo pagado en dinero.',
              '**Fiestas Patrias:** en Uruguay no existe un aguinaldo por Fiestas Patrias, que es una partida de Perú.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Construcción: declaración jurada',
            text: 'Cobrar del BPS te pone en multiempleo, con obligación de presentar la declaración jurada de IRPF.',
          },
        ],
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
        a:
          'El BPS, no tu empleador, paga la parte proporcional del aguinaldo por el tiempo en subsidio. Los días trabajados los liquida el empleador.\n' +
          'Lo manda el Decreto-Ley 14.407 (art. 28) y lo confirma la página del BPS (actualizada el 8 de setiembre de 2026): 70 % de la materia gravada, tope $ 67.754 (valor 01/2026), más la cuota parte de aguinaldo.\n' +
          'En el BSE por accidente, ninguna fuente primaria dice quién liquida esa cuota parte: consultalo.',
      },
      {
        q: '¿Me corresponde aguinaldo si estoy en negro?',
        a: 'Sí: el derecho nace de la relación de trabajo, no del registro (Ley 12.840, art. 1). Para cobrarlo hay que probar el vínculo: denuncia en línea al BPS de actividades no declaradas con recibos, mensajes u otros documentos, asesoramiento en el MTSS y, si hace falta, juicio laboral. El plazo es un año desde que terminó la relación (Ley 18.091) y la presentación en el MTSS lo interrumpe.',
      },
      {
        q: '¿Qué pasa si no me pagan el aguinaldo a tiempo?',
        a:
          'Desde el día en que venció corre automáticamente un recargo del 10 % a tu favor (Ley 18.572, art. 29).\n' +
          'El empleador queda expuesto, además, a una multa del doble del sueldo anual complementario (Ley 12.840, art. 7), que cobra el Estado.\n' +
          'Dónde ir según el caso:\n' +
          '- Con vínculo vigente: denunciás en la Inspección General del Trabajo (Oficina 108, Juncal 1511).\n' +
          '- Si ya te fuiste: denunciás en el Centro de Asesoramiento del MTSS.\n' +
          '- Liquidaciones: las hace DINATRA (0800 7171).\n' +
          'Tenés un año desde el cese.',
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
        body: 'El subsidio es de 4,6 BPC, que el BPS publica como $ 31.574,40 por mes, por un mínimo de 80 horas mensuales. Casi nadie lo cobra entero: el porcentaje baja con el ingreso del hogar y el resto lo pone la familia.',
        blocks: [
          {
            type: 'text',
            text: 'No es un sueldo. Ese monto del Programa de Asistentes Personales tiene que cubrir el salario del asistente, los aportes patronales, el aguinaldo y el salario vacacional.',
          },
          {
            type: 'stats',
            stats: [
              {
                label: 'Salario nominal por esas 80 horas',
                value: '$ 24.377',
                note: 'Publicado en la ficha, vigencia 1/2026',
              },
              { label: 'Lo que queda para todo lo demás', value: '$ 7.197,40' },
            ],
          },
        ],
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
        body: 'Personas con dependencia severa «de hasta 29 años de edad o mayores de 80», según la ficha del BPS. Entre los 30 y los 79 no hay programa, por más severa que sea la dependencia.',
        blocks: [
          {
            type: 'text',
            text: 'En esa franja no es que falte un papel: la prestación la deja fuera. Además de la edad, hay otros tres requisitos:',
          },
          {
            type: 'list',
            items: [
              '**Nivel de dependencia:** lo determina un equipo del MIDES en una visita al domicilio. No es un certificado que se presente.',
              '**Domicilio particular:** hay que residir en él, dentro del territorio nacional. Una persona institucionalizada queda afuera.',
              '**Ciudadanía o residencia:** ciudadanía natural o legal, o diez años de residencia en el país.',
            ],
          },
        ],
      },
      {
        heading: 'Cuánto te cubren según el ingreso del hogar',
        body: 'El BPS cubre el total, el 67 %, el 33 % o nada, según el ingreso del hogar. Si la cobertura es parcial, el beneficiario le paga la diferencia al asistente personal.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'La diferencia es sobre todo el paquete',
            text: 'No se calcula sólo sobre el salario. La obligación con el asistente no baja porque baje el subsidio: en el tramo del 33 %, el hogar pone más plata que el programa.',
          },
          {
            type: 'list',
            items: [
              '**Tramos oficiales:** los cuatro están publicados sólo en BPC.',
              '**Columna en pesos:** es una cuenta nuestra con la BPC de 2026 ($ 6.864).',
              '**Dos últimas columnas:** también son cuenta nuestra. Son el 67 % y el 33 % de $ 31.574,40.',
            ],
          },
        ],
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
        body: 'No está claro: el BPS habla del ingreso del hogar, pero el primer tramo dice «hasta 3 BPC POR PERSONA» y los otros tres no aclaran nada. No encontramos norma que lo resuelva.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué dice el BPS:** «el porcentaje de cobertura variará en función de los ingresos del núcleo familiar».',
              '**Cómo define ese núcleo:** «personas que vivan bajo el mismo techo», o sea el total del hogar.',
            ],
          },
          {
            type: 'table',
            caption: 'Hogar de cuatro personas con $ 80.000 de ingreso total',
            headers: [{ title: 'Si se mide' }, { title: 'Ingreso' }, { title: 'Cobertura' }],
            rows: [
              ['Por persona', '$ 20.000 cada una', 'Subsidio total'],
              ['Sobre el total', '$ 80.000, pasa las 11 BPC', '0 %'],
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Qué nivel vale',
            text: 'Acá no elegimos una lectura. Vale el nivel que el BPS informa con los ingresos reales del hogar, después de la visita del MIDES y antes de ir a la oficina. Tenelo en cuenta antes de hacer cuentas.',
          },
        ],
      },
      {
        heading: 'Quien recibe el subsidio es el empleador del asistente',
        body: 'El subsidio no contrata a nadie: contrata el beneficiario, que queda como patrón del asistente personal. Ninguna de las dos fichas lo dice de frente, y es lo que más plata mueve.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'El despido lo pagás vos',
            text: 'El subsidio no lo cubre nunca, ni con cobertura total: «en caso de despido, la indemnización siempre es a cargo del beneficiario». Fijate cuánto es antes de contratar, no después.',
          },
          {
            type: 'list',
            items: [
              '**Qué incluye el monto:** por ser patrón el beneficiario, abarca los aportes patronales, el aguinaldo y el salario vacacional.',
              '**Aguinaldo y salario vacacional:** se rigen por las mismas reglas que los de cualquier trabajador.',
            ],
          },
        ],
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
        body: 'Tres cosas: si la persona califica como dependencia severa, cuál de las dos lecturas de los tramos rige y cuánto se espera.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Si califica:** el nivel lo determina el equipo del MIDES en el domicilio y no se publica como puntaje. No se puede anticipar desde una pantalla.',
              '**Qué lectura rige:** está explicado arriba. Dar una de las dos por buena haría planificar mal a la mitad de los lectores.',
              '**Cuánto se espera:** ninguna de las dos fichas oficiales publica plazos ni una lista de prioridad. Con un cuidado de por medio, un plazo inventado es peor que ninguno.',
            ],
          },
        ],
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
        body: 'Cobrás el mismo porcentaje de tu jubilación total que el que reducís de tu remuneración. Si la reducís en un 40 %, cobrás el 40 % del monto de la jubilación, sin dejar el trabajo.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué acordás:** con tu empleador, una reducción «de entre una tercera parte y la mitad de la carga horaria semanal o mensual y de la remuneración».',
              '**Los dos recortes van juntos:** no podés bajar el horario dejando el sueldo igual, ni al revés.',
              '**Sobre qué se calcula:** la jubilación entera que te correspondería. No es tu sueldo ni se parece necesariamente a él.',
            ],
          },
          {
            type: 'text',
            text: 'El BPS lo define así: paga «una cuota parte de la jubilación total que le correspondería, que será equivalente al porcentaje en que se reduce la remuneración». El ejemplo del 40 % es de su propia ficha.',
          },
        ],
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
        body: 'Mientras sigas en actividad, la jubilación parcial se paga sin ajuste al mínimo ni suplemento solidario. Si hoy cobrarías alguno de los dos, no es la mitad de lo que esperabas: es la mitad de la prestación sin esos complementos.',
        blocks: [
          {
            type: 'text',
            text: 'El ejemplo del 40 % no muestra esta parte, y es la que decide si te conviene.',
          },
          {
            type: 'list',
            items: [
              '**Regímenes jubilatorios anteriores:** el BPS avisa que «no se realizará el ajuste al valor mínimo de la jubilación».',
              '**Nuevo Sistema Previsional Común:** según el BPS, «no corresponderá el pago del Suplemento solidario».',
              '**Monto, según el decreto:** es proporcional a la reducción y «no incluirá ninguna partida adicional para alcanzar los montos mínimos de prestación jubilatoria».',
              '**Remuneración por esta actividad, según el decreto:** «será deducible en su totalidad del suplemento solidario», sin el mínimo no deducible que rige en otros casos.',
            ],
          },
          {
            type: 'text',
            text: 'El mismo artículo 13 prevé un incremento del 30 % de esa proporción para las personas sin otros ingresos del literal D del artículo 177 de la Ley 20.130.',
          },
          {
            type: 'text',
            text: 'Ese incremento corre sólo cuando lo que suman los dos conceptos queda por debajo del 50 % del valor base del suplemento solidario.',
          },
        ],
        links: [{ label: 'Qué es el suplemento solidario', to: '/suplemento-solidario-bps' }],
      },
      {
        heading: 'El acuerdo es con tu empleador, y seis meses no se toca',
        body: 'Necesitás un acuerdo escrito con tu empleador. Si la empresa no acepta, no hay jubilación parcial flexible, y la norma no da una vía para saltearla.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué exige el decreto:** seguir en tiempo parcial «requerirá el acuerdo escrito entre empleador y afiliado», con las condiciones por escrito.',
              '**Seis meses sin cambios:** las condiciones no pueden variar en ese plazo, salvo fuerza mayor o circunstancias que constituyan notoria mala conducta.',
              '**Si se modifican después:** hay que fijarlas por un plazo similar.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si ya venías trabajando menos',
            text: 'El recorte no se mide contra lo que hacías el mes pasado. Se mide contra la carga horaria, los días de trabajo y la remuneración del último año de servicios, debidamente actualizados.',
          },
        ],
      },
      {
        heading: 'Las cuatro incompatibilidades',
        body: 'La ficha del BPS las lista por nombre. Tres son jubilaciones que YA tenés o estás pidiendo, no situaciones de la empresa. La cuarta deja afuera a quien no es trabajador dependiente. Miralas antes de pedir una cita.',
        blocks: [
          {
            type: 'text',
            text: 'La cuarta afecta a mucha gente que llega buscando esto: la jubilación parcial flexible es para trabajadores DEPENDIENTES.',
          },
          {
            type: 'list',
            items: [
              '**Actividad por cuenta propia:** no entra, aunque recortes las horas.',
              '**Afiliación notarial o profesional:** tampoco entra, aunque recortes las horas.',
            ],
          },
        ],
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
        body: 'Empieza con la solicitud de jubilación, como cualquier otra. La reducción arranca en la fecha que informa el BPS, no el día en que firmás el acuerdo.',
        blocks: [
          {
            type: 'steps',
            headings: false,
            steps: [
              { title: 'Iniciá la jubilación', text: 'Presentá la solicitud de jubilación.' },
              {
                title: 'Presentá el acuerdo',
                text: 'Va después de iniciado el trámite, en la oficina del BPS donde se está haciendo.',
              },
              {
                title: 'Esperá la fecha',
                text: 'El BPS les informa a los dos por correo electrónico desde cuándo se puede reducir, «que siempre debe ser desde el primer día hábil del mes». Un acuerdo firmado un 12 no arranca ese día.',
              },
              {
                title: 'La empresa cambia el vínculo',
                text: 'Tiene que modificar el vínculo funcional del trabajador a «163 - Jubilación parcial flexible» en Modificar actividad.',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'El error más fácil de cometer',
            text: 'La empresa tiene que hacer ese cambio y además mantener el VF 163 en la declaración mensual de nómina.',
          },
        ],
      },
      {
        heading: 'Cuando dejás de trabajar, el 100 % hay que pedirlo',
        body: 'No es automático: cuando dejás de trabajar, tenés que pedirle al BPS el 100 % de tu jubilación. Es un trámite más.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'Si no lo pedís',
            text: 'Te quedás cobrando la cuota parte. La prestación parcial va «hasta el cese de la actividad» y, «una vez cesante, el beneficiario debe solicitar el 100 % del monto jubilatorio».',
          },
          {
            type: 'text',
            text: 'El BPS garantiza que «la asignación jubilatoria no podrá ser inferior a la que le hubiera correspondido». Haber pasado por el régimen parcial no puede dejarte con una jubilación más baja que la de jubilarte entero.',
          },
        ],
      },
      {
        heading: 'Y lo que leíste en otra parte: la Ley 19.160 está derogada',
        body: 'Si leíste sobre una «jubilación parcial» sin la palabra flexible y con un único empleador, es la Ley 19.160, ya derogada. Sigue valiendo para quien ya estaba adentro, no para quien pregunta hoy.',
        blocks: [
          {
            type: 'text',
            text: 'La Ley 19.160 es del 1/11/2013. La derogó el artículo 208 de la Ley 20.130, con una salvedad: «las situaciones jurídicas constituidas a su amparo continuarán rigiéndose por sus disposiciones».',
          },
          {
            type: 'list',
            items: [
              '**A quién comprendía (artículo 2):** sólo a quien trabajaba únicamente como dependiente «para un único empleador», con afiliación «Industria y Comercio» o «Rural o Doméstico».',
              '**Qué régimen abarcaba (artículo 3):** sólo la solidaridad intergeneracional del BPS.',
              '**Ahorro individual (artículo 3):** determinaba el cese de la aportación al régimen de ahorro individual obligatorio de la Ley 16.713.',
            ],
          },
        ],
      },
      {
        heading: 'Lo que esta guía no te puede decir',
        body: 'No podemos decirte cuánto es tu jubilación entera, si tu empleador va a aceptar ni cuánto es en pesos el incremento del 30 % del artículo 13.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tu jubilación entera:** depende de tu historia laboral y de tu generación. Aplicá el porcentaje sobre el monto que el BPS te estime, no sobre una cifra de ejemplo.',
              '**Tu empleador:** la norma pide el acuerdo escrito y no obliga a nadie a firmarlo.',
              '**El incremento del 30 %:** se mide contra el valor base del suplemento solidario, que se actualiza. Preferimos no publicar un número viejo para una decisión de este tamaño.',
            ],
          },
        ],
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
        body: 'En el régimen contributivo, con vigencia 1/2026: $ 2.694 por mes por beneficiario con discapacidad si los ingresos del hogar no pasan de $ 50.502, y $ 1.348 si no pasan de $ 84.688. Es cálculo nuestro: el doble de los importes simples que publica el BPS.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Régimen contributivo:** es el que se genera por trabajar, el del Decreto-Ley 15.084.',
              '**Hogar hasta $ 50.502:** la asignación simple es de $ 1.347.',
              '**Hogar hasta $ 84.688:** la asignación simple es de $ 674.',
              '**Liquidación y redondeo:** son del BPS.',
            ],
          },
          {
            type: 'text',
            text: 'La ficha del BPS lo dice así: «Las personas con discapacidad tendrán derecho a la asignación familiar doble, de por vida o hasta que perciban otra prestación del BPS».',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Los montos caducan',
            text: 'Se ajustan en las mismas oportunidades que las remuneraciones de la Administración Central. Mirá siempre la vigencia junto al número.',
          },
        ],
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
        body: 'Según la ficha del BPS, hace falta el certificado de la Comisión Honoraria del Centro Martínez Visca (ex Patronato) y pedirla antes de cumplir los 18 años.',
        blocks: [
          {
            type: 'note',
            tone: 'warning',
            title: 'El plazo no se recupera',
            text: 'La ficha dice: «deben solicitarla antes de cumplir los 18 años de edad». Después de ese cumpleaños no se entra por esta vía. No esperes a que el trámite «haga falta».',
          },
          {
            type: 'list',
            items: [
              '**Certificado:** «Los niños deben contar con certificado de la Comisión Honoraria del Centro Martínez Visca (ex Patronato)».',
              '**Sin pensión:** «Si no perciben pensión por invalidez, tendrán derecho a una asignación especial de por vida».',
              '**Con pensión por invalidez:** «De lo contrario, podrán acceder a una asignación simple hasta los 15 años».',
            ],
          },
          {
            type: 'text',
            text: 'La duración sale del numeral 3 del artículo 5 del Decreto-Ley 15.084:',
          },
          {
            type: 'text',
            text: '«De por vida o hasta que perciba otra prestación de la seguridad social, cuando el beneficiario padezca de una incapacidad síquica o física tal que impida su incorporación a todo tipo de tarea remunerada».',
          },
        ],
      },
      {
        heading: 'En el Plan de Equidad no es doble: es un monto fijo, y más alto',
        body: 'No se duplica: son $ 3.837,89 por cada beneficiario con discapacidad (Ley 18.227, vigencia 1/2026), sólo si el BPS determina vulnerabilidad socioeconómica. No se puede sumar a la asignación del régimen contributivo (Decreto-Ley 15.084) ni a otra asignación familiar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para comparar:** el beneficiario en gestación, menor de 5 años o escolar cobra $ 2.686,51.',
              '**Monto fijo:** según la ficha del BPS, «El monto es fijo para beneficiarios que padezcan incapacidad física o psíquica».',
              '**Monto para el resto:** varía según la cantidad de beneficiarios del hogar y el nivel educativo.',
              '**Estudio:** la exigencia de asistir a una institución educativa rige «a excepción de las personas con discapacidad».',
              '**Revisión médica:** «Los mayores de 18 años de edad con discapacidad deberán asistir a revisión médica cada tres años». Es el máximo que fija el literal D del artículo 6 de la ley.',
              '**Discapacidad psíquica de niños y adolescentes:** ese literal admite el certificado del Registro creado por la Ley 13.711, además del de los servicios médicos del BPS.',
            ],
          },
          { type: 'text', text: 'Con qué otras prestaciones no va:' },
          {
            type: 'list',
            items: [
              '**Incompatible, según la ficha:** «Es incompatible con cualquier otro tipo de asignación familiar».',
              '**Incompatible, según la ley:** el artículo 9 de la Ley 18.227 impide cobrarla con las del Decreto-Ley 15.084.',
              '**Cambio de régimen:** el mismo artículo 9 le deja al beneficiario la opción de pasarse de las del Decreto-Ley 15.084 al Plan de Equidad en cualquier momento.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'No se elige por el monto',
            text: 'Las cifras no son una recomendación. Al Plan de Equidad se entra porque el BPS determina vulnerabilidad socioeconómica, no eligiendo el monto más alto.',
          },
        ],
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
        body: 'También hay asignación doble por nacimientos múltiples, pero sólo para niños y niñas nacidos antes del 1.º de agosto de 2024 que tengan entre 6 y 12 años.',
        blocks: [
          {
            type: 'text',
            text: 'Es el segundo de los dos casos que nombra la ficha del BPS, junto con la discapacidad: «nacimientos múltiples (dos hijos o más)», «para niños y niñas nacidos antes del 1.º de agosto de 2024, que tengan entre 6 y 12 años».',
          },
          {
            type: 'text',
            text: 'Si el nacimiento múltiple es posterior a esa fecha, corresponde la asignación común. Este caso se termina solo con el paso del tiempo.',
          },
        ],
      },
      {
        heading: 'Lo que esta guía no publica, y por qué',
        body: 'Las ayudas extraordinarias existen, pero no publicamos un importe porque la ficha del BPS no publica uno vigente: preguntá en el BPS. Del Plan de Equidad va el valor actual, no el legal de 2007. El doble contributivo lo afirma el BPS: no lo leímos en el Decreto-Ley 15.084.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Ayudas extraordinarias:** la ficha del BPS no publica un importe vigente. Los montos que circulan son de 2022 y no inventamos la cifra.',
              '**Para qué son:** según la ficha del BPS, las personas con discapacidad «tienen derecho a percibir ayudas económicas, destinadas a favorecer su inserción social, educativa y cultural».',
              '**Monto de la Ley 18.227:** el artículo 4 literal C fija uno propio para beneficiarios con incapacidad, en pesos de 2007 y ajustado desde entonces. No sirve como el de hoy: va el que publica el BPS.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'De dónde sale el doble',
            text: 'La duplicación en el régimen contributivo la afirma el BPS, que es quien liquida: el texto del Decreto-Ley 15.084 que consultamos no la contiene. Sí contiene la duración de por vida, en el numeral 3 del artículo 5.',
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuánto es la asignación familiar doble en 2026?',
        a:
          'En el régimen contributivo, $ 2.694 o $ 1.348 por mes por beneficiario, según los ingresos del hogar. En el Plan de Equidad no se duplica nada.\n' +
          '- Si no pasan de $ 50.502: $ 2.694, el doble de los $ 1.347 que publica el BPS con vigencia 1/2026.\n' +
          '- Si no pasan de $ 84.688: $ 1.348, el doble de los $ 674 de esa misma publicación.\n' +
          '- Plan de Equidad: el valor propio del beneficiario con discapacidad es de $ 3.837,89 por mes, también con vigencia 1/2026.\n' +
          'Los tres son pesos y se ajustan, así que verificá la vigencia antes de hacer cuentas.',
      },
      {
        q: '¿Hasta cuándo se puede pedir?',
        a: 'Antes de cumplir los 18 años. Lo dicen las dos fichas del BPS, la del régimen contributivo y la del Plan de Equidad, y es una fecha límite para SOLICITARLA: una vez otorgada, el beneficio es de por vida o hasta que la persona perciba otra prestación del BPS si no tiene derecho a pensión por invalidez.',
      },
      {
        q: '¿Qué certificado hay que presentar?',
        a:
          'El de la Comisión Honoraria del Centro Martínez Visca (ex Patronato), que es el que nombran las dos fichas del BPS.\n' +
          'En el Plan de Equidad, el literal D del artículo 6 de la Ley 18.227 agrega dos puntos:\n' +
          '- Certificado del BPS: la discapacidad se acredita con certificado de los servicios médicos del BPS.\n' +
          '- Discapacidad psíquica de niños y adolescentes: también sirve el certificado del Registro creado por la Ley 13.711, con revisiones periódicas como máximo cada tres años.',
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
    updatedAt: '2026-12-28',
    sections: [
      {
        heading: '¿Cuánto hay que pagar como mínimo?',
        body: `Depende de la tarea PRINCIPAL de la jornada: desde el 1.º de julio de 2026 hay tres categorías, cada una con su mínimo. El 1.º de enero de 2027 los tres suben: la tabla muestra los de 2026, según el comunicado R 14/2026 del BPS, y los nuevos, según el acta del Consejo de Salarios.`,
        blocks: [
          {
            type: 'list',
            items: [
              '**Tarea principal:** es la que ocupa el 50 % más una hora, dice el BPS. No cuenta todo lo que la persona haga.',
              '**Menos de 44 horas semanales:** usá el valor por hora o una regla de tres sobre el mensual, nunca el mensual entero.',
              '**Mensual y por hora:** se publican por separado y no se derivan uno del otro.',
              '**El sueldo de diciembre:** va con el mínimo de 2026 aunque lo pagues en enero. Los valores nuevos son para lo que se trabaja desde el 1.º de enero de 2027.',
              `**Si ya pagás más que el mínimo:** el sueldo también sube, según cuánto sea por 44 horas semanales: ${aumSalFranjasActa(GRUPO21.franjas)}.`,
              `**Hasta cuándo rigen los de enero:** hasta el ${aumSalFechaCorta(GRUPO21.minimosHasta)}.`,
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Dos fuentes oficiales no coinciden',
            text: 'El MTSS sigue publicando los mínimos «de referencia» al 30 de junio de 2026, del acuerdo del 5 de diciembre de 2025: $ 32.875 para cocina y $ 33.935 para cuidados. Son anteriores al ajuste de julio. Usamos los del BPS porque es el organismo que liquida y emite la factura.',
          },
        ],
        table: {
          headers: [
            'Categoría',
            `Mensual por 44 h (${DOMESTIC_WORK_WAGE_PERIOD.label})`,
            'Por hora en 2026',
            'Mensual desde el 1/1/2027',
            'Por hora desde el 1/1/2027',
          ],
          rows: DOMESTIC_WORK_CATEGORIES.map(category => [
            category.name,
            `$ ${uyu(category.monthlyUyu)}`,
            `$ ${uyu(category.hourlyUyu)}`,
            `$ ${uyu(minimoEnero(category.slug).mensual)}`,
            `$ ${uyu(minimoEnero(category.slug).hora)}`,
          ]),
        },
        links: [{ label: 'Aumento salarial de enero 2027', to: '/guias/aumento-salarial-uruguay' }],
      },
      {
        heading: 'Qué tarea cae en cada categoría',
        body: 'La categoría la decide la tarea principal, no el hogar.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tareas de otra categoría:** se pueden hacer las de categorías de menor remuneración. Al revés no, porque la tarea principal pasó a ser otra.',
              '**Servir o lavar la vajilla:** según el MTSS, servir comida ya preparada o lavar la vajilla no convierten la tarea en cocina.',
              '**Cocinar o cuidar hasta el 50 % del tiempo trabajado:** sigue siendo categoría general, también según el MTSS.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Revisá la categoría asignada',
            text: 'El BPS puso de oficio en la categoría general a todas las personas que ya estaban activas al 1.º de julio de 2026. Si la tarea principal es cocina o cuidados, hay que modificarla en el trámite de trabajo doméstico.',
          },
        ],
        table: {
          headers: ['Categoría', 'Qué comprende'],
          rows: DOMESTIC_WORK_CATEGORIES.map(category => [category.name, category.tasks]),
        },
      },
      {
        heading: 'Lo que se paga además del sueldo',
        body: 'El mínimo de la tabla es el sueldo, no el costo. Se suman siete cosas, todas obligatorias: aguinaldo, licencia, salario vacacional y su complementario, presentismo, antigüedad y nocturnidad.',
        blocks: [
          { type: 'text', text: 'Con el aguinaldo se paga también el presentismo:' },
          {
            type: 'list',
            items: [
              '**Aguinaldo:** en dos fracciones, en junio y en diciembre.',
              '**Presentismo:** es la cuarta parte del aguinaldo si no hubo inasistencias en el semestre. Se prorratea mes a mes.',
              '**Faltas que no hacen perder el presentismo:** enfermedad, huelga o licencias autorizadas.',
            ],
          },
          { type: 'text', text: 'Por las vacaciones:' },
          {
            type: 'list',
            items: [
              '**Licencia anual:** 20 días continuos por año completo, o 1,67 días por mes cada 25 días trabajados.',
              '**Salario vacacional:** se paga ANTES de la licencia, no después.',
              '**Vacacional complementario:** suma adicional equivalente al 15 % del salario vacacional vigente.',
            ],
          },
          { type: 'text', text: 'Según la antigüedad, el horario y el régimen:' },
          {
            type: 'list',
            items: [
              '**Antigüedad:** 0,5 % por año trabajado, con tope de 10 años, ajustable cada 1.º de enero.',
              '**Nocturnidad:** 15 % entre las 22:00 y las 6:00. Sube al 20 % si en ese horario se trabajan 5 horas o más.',
              '**Sin retiro, además:** dos obligaciones que no son dinero: alimentación completa y una habitación privada, amueblada e higiénica.',
            ],
          },
          {
            type: 'text',
            text: 'El 19 de agosto, Día de la Trabajadora y el Trabajador Doméstico, es feriado pago.',
          },
        ],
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
        body: 'Los aportes se calculan sobre la remuneración nominal REAL, que no puede ser menor al mínimo del laudo. El cuadro sale de la guía de afiliación y aportación del BPS de junio de 2026.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Otras partidas:** también aportan las que correspondan, como la prima por antigüedad.',
              '**Seguro de accidentes del BSE:** ya no se contrata aparte. Viene en la factura mensual del BPS, con una tasa del 1,87 % desde julio de 2025.',
              '**Cobertura del BSE:** es automática para toda persona registrada.',
              '**Fonasa personal:** del 3 % al 8 %, según cónyuge o concubino, hijos a cargo y si la remuneración pasa de 2,5 BPC.',
              '**Fonasa patronal:** lleva además el complemento de cuota mutual.',
              '**IRPF:** si corresponde, el hogar empleador también es agente de retención.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Por qué no hay un total',
            text: 'Fonasa es el único concepto sin un número cerrado. No publicamos «lo que sale por mes» porque depende del caso y escribirlo sería inventarlo.',
          },
        ],
        table: {
          headers: ['Concepto', 'Aporte personal', 'Aporte patronal'],
          rows: DOMESTIC_WORK_CONTRIBUTIONS.map(row => [row.concept, row.personal, row.employer]),
        },
      },
      {
        heading: 'El alta tiene fecha, y vencerla cuesta 1 UR',
        body: 'Cuando la persona empieza a trabajar ya tiene que estar registrada en el BPS. El alta se hace desde 10 días corridos antes del comienzo de la actividad y hasta el día de ingreso.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué incluye el alta:** la afiliación del titular y el ingreso de la persona trabajadora.',
              '**Egreso:** se comunica hasta 5 días hábiles después.',
              '**Si es el primer trabajador:** el registro del empleador se hace en la misma gestión, por única vez. Sólo hace falta el usuario personal BPS.',
              '**Usuario personal BPS:** se obtiene con la cédula en Abitab, Red Pagos, ANDA o cualquier sucursal del organismo.',
            ],
          },
          { type: 'text', text: 'Después del alta, cada mes:' },
          {
            type: 'list',
            items: [
              '**Recibo de sueldo:** entregá copia en cada pago. Es la constancia laboral de la persona trabajadora.',
              '**Factura mensual:** pagá la que el BPS calcula con los jornales y salarios declarados.',
              '**Pago electrónico:** la ley de inclusión financiera lo exige para el sueldo de las personas registradas como mensuales.',
              '**Excepción al pago electrónico:** acotada al empleador que al 31 de diciembre de 2017 ya percibía jubilación, pensión o retiro.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Multas por atraso',
            text: 'Vencido el plazo, se genera una multa de 1 UR por la afiliación fuera de fecha y otra por el ingreso o egreso tardío.',
          },
        ],
      },
      {
        heading: 'Las horas y los descansos los fija la ley, no el acuerdo',
        body: 'El Consejo de Salarios fija cuánto se paga. La Ley 18.065 fija el resto, y lo escribió en horas: tope de jornada por día y por semana, descanso semanal, descanso intermedio y, sin retiro, también nocturno.',
        blocks: [
          {
            type: 'text',
            text: 'El descanso semanal (artículo 4) «será de treinta y seis horas ininterrumpidas, que comprenderá todo el día domingo, pudiendo acordar las partes el día de la semana en que se gozará el descanso restante».',
          },
          {
            type: 'list',
            items: [
              '**Jornada (artículo 2):** «en un máximo legal de ocho horas diarias, y de cuarenta y cuatro horas semanales».',
              '**Descanso intermedio con retiro:** 30 minutos, pagados como trabajo efectivo.',
              '**Descanso intermedio sin retiro:** mínimo de dos horas. No se pagan, pero la persona dispone de ellas libremente.',
              '**Descanso nocturno sin retiro:** nueve horas continuas que el empleador no puede interrumpir.',
            ],
          },
          { type: 'text', text: 'Edad mínima y despido:' },
          {
            type: 'list',
            items: [
              '**Despido:** según la Ley 18.065, la indemnización se gana desde los 90 días corridos de iniciada la relación laboral, tanto para mensuales como para jornaleros.',
              '**Edad mínima:** 18 años, según la Ley 18.065. Desde los 15, con autorización del INAU por razones fundadas.',
              '**Despido en el embarazo:** la ley remite a una indemnización especial, que el BPS cuantifica en 6 sueldos.',
              '**Plazo de la especial:** desde la notificación del embarazo y hasta 180 días después del reintegro de la licencia por maternidad.',
            ],
          },
        ],
        table: {
          headers: ['Lo que fija la ley', 'Valor', 'Ley 18.065'],
          rows: DOMESTIC_WORK_LEGAL_LIMITS.map(limit => [limit.label, limit.value, limit.article]),
        },
      },
      {
        heading: 'La cobertura de salud tiene un mínimo de actividad',
        body: 'Registrar no alcanza por sí solo para entrar al Seguro Nacional de Salud: el BPS pide un mínimo de actividad. Basta con cumplir una de tres condiciones.',
        blocks: [
          {
            type: 'list',
            items: [
              `${DOMESTIC_WORK_HEALTH_MINIMUM.jornales} jornales mensuales.`,
              `${DOMESTIC_WORK_HEALTH_MINIMUM.monthlyHours} horas mensuales.`,
              'Remuneración mayor o igual a 1,25 bases de prestación y contribución (BPC). Va en BPC y no en pesos porque la BPC se ajusta.',
            ],
          },
          { type: 'text', text: 'Casos particulares:' },
          {
            type: 'list',
            items: [
              '**Varios empleadores:** se puede llegar sumándolos. Cada uno aporta su parte proporcional del complemento de cuota mutual.',
              '**Si alcanza con UN empleador:** ese debe otorgar la cobertura y no hay acumulación posible.',
              '**Si el hogar no llega a los mínimos:** puede igual dar el beneficio haciéndose cargo del complemento.',
              '**Hijos cubiertos:** menores de 18 años o mayores con discapacidad, propios o del cónyuge o concubino.',
              '**Cónyuge o concubino:** cubierto si no tiene cobertura propia.',
            ],
          },
        ],
        links: [
          { label: 'Cuánto vale la BPC hoy', to: '/indicadores/bpc' },
          { label: 'Pedir los lentes por BPS', to: '/guias/lentes-bps-uruguay' },
        ],
      },
      {
        heading: 'Lo que esta guía no publica, y por qué',
        body: 'Dejamos afuera cuatro datos a propósito: el costo total por mes, Fonasa en pesos, el mínimo de la categoría general al 30 de junio de 2026, que el MTSS no publica, y los ejemplos de aportación del BPS.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Total:** no decimos «contratar sale tanto por mes», porque un total promedio no describe a ningún hogar.',
              '**De qué depende el total:** la cobertura de salud, la prima por antigüedad, la nocturnidad y el IRPF que pueda corresponder.',
              '**Fonasa:** la tasa personal tiene seis combinaciones y la patronal lleva un complemento que depende del valor de la cuota mutual.',
              '**Categoría general:** del corte al 30 de junio de 2026, el MTSS publica los mínimos de cocina y cuidados, pero no el de general. No completamos el que falta.',
              '**Folleto BPS:** sus ejemplos sirven para ver el mecanismo, no como referencia de lo que paga un hogar hoy.',
              '**Sueldos del folleto:** usa nominales muy por debajo de los mínimos vigentes: $ 4.628, $ 7.267 y $ 23.920.',
            ],
          },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Cuál es el salario mínimo del trabajo doméstico en Uruguay?',
        a: `Depende de la categoría, y las tres rigen ${DOMESTIC_WORK_WAGE_PERIOD.label}: $ ${minimo('general')} mensuales por 44 horas semanales en la categoría general, $ ${minimo('cocina')} en cocina y $ ${minimo('cuidados')} en cuidados, según el comunicado R 14/2026 del BPS. Por hora, para jornaleros, son $ 169, $ 178 y $ 184. Desde el 1.º de enero de 2027 pasan a $ ${uyu(minimoEnero('general').mensual)}, $ ${uyu(minimoEnero('cocina').mensual)} y $ ${uyu(minimoEnero('cuidados').mensual)} por mes, y a $ ${minimoEnero('general').hora}, $ ${minimoEnero('cocina').hora} y $ ${minimoEnero('cuidados').hora} por hora, según el acta del Consejo de Salarios.`,
      },
      {
        q: '¿Cuánto se paga de aportes al BPS por una trabajadora doméstica?',
        a:
          'El aporte jubilatorio es del 22,5 % en total: 15 % que se le descuenta a la persona trabajadora y 7,5 % a cargo del hogar. Aparte van los otros aportes y Fonasa.\n' +
          'Arriba del aporte jubilatorio se suman:\n' +
          '- FRL: 0,10 % cada parte.\n' +
          '- Seguro de accidentes del BSE: 1,87 % patronal, que viene en la misma factura del BPS.\n' +
          '- Fondo de garantía de créditos laborales: 0,025 % patronal.\n' +
          '- Fondo social: 0,03 % por parte, que es opcional.\n' +
          'Fonasa no tiene un número único:\n' +
          '- Tasa personal: va del 3 % al 8 % según cónyuge e hijos a cargo y la remuneración.\n' +
          '- Tasa patronal: es 5 % más el complemento de cuota mutual.',
      },
      {
        q: '¿Cuándo hay que inscribirla en el BPS?',
        a: 'Antes de que empiece a trabajar: el plazo va desde 10 días corridos antes del comienzo de la actividad y hasta el día de ingreso, y cuando empieza ya debe estar registrada. La baja, hasta 5 días hábiles después del egreso. Fuera de plazo el BPS aplica una multa de 1 UR por la afiliación tardía del titular y otra por el ingreso o egreso tardío del trabajador.',
      },
      {
        q: '¿Cuántas horas puede trabajar y qué descansos le corresponden?',
        a:
          'La Ley 18.065 limita la jornada a 8 horas diarias y 44 semanales. Los descansos son el semanal, el intermedio y, sin retiro, también el nocturno.\n' +
          '- Descanso semanal: 36 horas ininterrumpidas que comprenden todo el domingo, y las partes acuerdan el día del descanso restante.\n' +
          '- Descanso intermedio con retiro: 30 minutos pagados.\n' +
          '- Descanso intermedio sin retiro: un mínimo de 2 horas, no remuneradas.\n' +
          '- Descanso nocturno sin retiro: 9 horas continuas que no se pueden interrumpir.',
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
    sources: [
      ...DOMESTIC_WORK_SOURCES.map(source => ({ ...source })),
      {
        label: `MTSS, acta del Consejo de Salarios del Grupo 21 del ${aumSalFechaCorta(GRUPO21.actaFecha)}: el ajuste y los mínimos desde el 1/1/2027`,
        url: GRUPO21.pdfUrl,
        publisher: 'MTSS',
      },
    ],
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
        body: 'No. Si el sueldo se paga por acreditación, elegís vos dónde cobrarlo, sin condiciones. La empresa sólo elige si vos no elegiste, y podés reemplazar su elección sin esperar plazo ni pedir permiso. Si elegiste vos, tu elección vale por un año.',
        blocks: [
          { type: 'text', text: 'Lo dice el artículo 11 de la Ley 19.210:' },
          {
            type: 'text',
            text: '«el trabajador tendrá derecho a elegir libremente la institución de intermediación financiera o la institución emisora de dinero electrónico en la cual cobrar su remuneración y toda otra partida en dinero que tenga derecho a percibir».',
          },
          {
            type: 'list',
            items: [
              '**Si eligió la empresa:** vale «hasta tanto el trabajador haga uso de su facultad de elegir la institución».',
              '**Si elegiste vos:** la vigencia de tu elección la fija el mismo artículo.',
            ],
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Institución no es forma de pago',
            text: 'Efectivo o cuenta es una modalidad que, por el artículo 11, acuerdan trabajador y empleador al inicio de la relación laboral. El artículo 10 sigue empezando con «sin perjuicio de la modalidad de pago en efectivo».',
          },
        ],
      },
      {
        heading: 'Los dos plazos de diez días hábiles del Decreto 263/015',
        body: `Si no elegís al empezar, elige el empleador y tenés los ${PAYROLL_ACCOUNT_CHOICE_DAYS} días hábiles siguientes al aviso para elegir vos. Si no lo hacés, recién podés cambiar al año de la apertura. Ese año no se exige si el cambio está asociado al inicio de un trabajo nuevo.`,
        blocks: [
          {
            type: 'list',
            items: [
              '**De dónde sale:** el derecho lo da la ley; los plazos, el Decreto 263/015. Su artículo 1.º exige «previa notificación» para que el empleador elija.',
              `**Cuándo te avisan:** como mínimo ${PAYROLL_ACCOUNT_NOTICE_DAYS} días hábiles antes de abrir la cuenta.`,
              '**Qué debe informar el aviso:** tu plazo para elegir y qué pasa si no lo usás. El año se cuenta desde que se concreta la apertura.',
              '**Copia de los avisos:** el empleador debe conservarla por un año.',
              '**Si te discuten el cambio:** el inciso que obligaba al empleador a no dar curso a un cambio antes del año fue derogado en 2017 por el Decreto 106/017.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: '¿Trabajo nuevo? No esperás el año',
            text: 'Vale aunque al entrar te digan que cobrás en tal banco. El artículo 11 del Decreto 263/015 dice que ese mínimo «no será exigible (…) cuando el cambio de institución esté asociado al inicio de una nueva relación laboral».',
          },
        ],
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
        body: 'Primero vas al banco y pedís el papel con los datos de la cuenta; después se lo presentás al empleador. Él te tiene que dar una copia firmada, con la fecha en que recibió tu aviso.',
        blocks: [
          { type: 'text', text: 'El trámite está en el artículo 14 del decreto.' },
          {
            type: 'steps',
            headings: false,
            steps: [
              {
                title: 'Pedí el papel',
                text: 'Como mínimo tiene que traer tus datos identificatorios y los de la cuenta o del instrumento de dinero electrónico donde acreditar los fondos.',
              },
              {
                title: 'Avisale al empleador',
                text: 'Notificás la institución elegida «presentando la documentación que les haya entregado dicha institución». Decir el nombre del banco no alcanza.',
              },
              {
                title: 'Reclamá tu constancia',
                text: 'El empleador «deberá entregar al trabajador una copia firmada de la documentación emitida por la institución elegida como constancia de recepción, indicando la fecha en que recibió la comunicación».',
              },
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá la copia con la fecha',
            text: 'Es la única prueba de que avisaste y de cuándo. Es lo que hace falta si el sueldo sigue cayendo en la cuenta vieja.',
          },
        ],
        links: [
          {
            label: 'Entender tu recibo de sueldo',
            to: '/guias/entender-tu-recibo-de-sueldo-uruguay',
          },
        ],
      },
      {
        heading: 'Qué tiene que ser gratis en esa cuenta',
        body: 'Los servicios de pago del sueldo: la institución elegida no puede cobrarte cargos a vos ni a la empresa. Tampoco puede exigirte contratar otra cosa para darte la cuenta. La tabla muestra el mínimo gratuito.',
        blocks: [
          { type: 'text', text: 'El artículo 15 del decreto fija las dos prohibiciones:' },
          {
            type: 'list',
            items: [
              '**Sin cargos:** la institución «no podrá cobrar cargo alguno a ninguna de las partes» por estos servicios de pago.',
              '**Sin condiciones:** el banco no puede pedirte un paquete, una tarjeta de crédito ni un seguro para darte la cuenta donde cobrás.',
            ],
          },
          { type: 'text', text: 'Para leer la tabla, que sale del artículo 16:' },
          {
            type: 'list',
            items: [
              '**Son mínimos:** lo que el banco dé por encima es su oferta, y lo que cobre por encima es su tarifario. No publicamos tarifas porque cambian sin aviso.',
              '**Tope de la transferencia gratuita:** está en unidades indexadas, no en pesos. Para saber cuánto es hoy, mirá el valor de la UI.',
              '**Una cuenta por titular:** tenés derecho a una sola con estas características, no a una por empleo.',
            ],
          },
        ],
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
        body: `En la red de tu institución: sus propios puntos más los de otras entidades que habilite. Las ${PAYROLL_FREE_WITHDRAWALS} extracciones gratis del mes no son «en cualquier cajero».`,
        blocks: [
          {
            type: 'list',
            items: [
              `**Cobertura obligatoria:** la red del artículo 23 debe tener puntos en todas las localidades de más de ${payrollMiles(PAYROLL_NETWORK_MIN_POPULATION)} habitantes.`,
              `**Excepción:** las localidades a menos de ${PAYROLL_NETWORK_NEARBY_KM} kilómetros de otra que ya tenga un punto.`,
              '**Qué te pueden cobrar:** las extracciones fuera de la red y las que superen el mínimo gratuito. El artículo 23 obliga a informarte el costo de ambas.',
              '**Retiro total, aparte de esas cinco:** el literal B) del artículo 16 garantiza al menos un mecanismo para retirar TODO lo acreditado del mes en un único movimiento y sin costo.',
            ],
          },
          {
            type: 'text',
            text: 'Al abrir la cuenta, la pregunta útil no es «¿cuántas extracciones gratis tengo?», porque eso ya lo fija la norma. Preguntá «¿qué red es, y hay un punto donde vivo?».',
          },
        ],
        links: [{ label: 'Dónde retirar efectivo', to: '/retirar-efectivo-uruguay' }],
      },
      {
        heading: 'Jubilaciones y pensiones: el mismo derecho, otro plazo',
        body: 'Podés cobrar en efectivo u optar «en cualquier momento» por la acreditación en cuenta, en la institución que elijas. Si elegiste después del 1.º de enero de 2019, podés cambiar pasado un año; si elegiste antes, ese año no se te exige.',
        blocks: [
          {
            type: 'list',
            items: [
              '**La norma:** el derecho de quien cobra jubilación, pensión o retiro está en el artículo 15 de la Ley 19.210.',
              '**A quién le avisás:** al organismo que paga, no a un empleador. Lo hacés directamente o a través de la institución elegida.',
              '**Qué podés cambiar:** pasar a otra institución, o volver al efectivo o a los otros medios que el organismo ponga a disposición.',
              '**La cuenta es la misma:** las características mínimas del artículo 16 valen también para estas prestaciones.',
            ],
          },
        ],
      },
      {
        heading: 'Si igual te condicionan el pago',
        body: 'Tenés dos vías gratis: la consulta laboral y salarial del MTSS, para preguntar antes de discutir, y la denuncia ante la Inspección General del Trabajo y la Seguridad Social.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Para consultar:** tené a mano los recibos y las fechas.',
              '**Para denunciar:** llevá los recibos que muestren dónde se acreditó el sueldo y, si ya notificaste tu elección, la copia firmada del artículo 14.',
            ],
          },
          {
            type: 'text',
            text: 'El artículo 9 del decreto le da la competencia a la Inspección. Las obligaciones de las que habla son el aviso previo y sus plazos:',
          },
          {
            type: 'text',
            text: '«competerá a la Inspección General del Trabajo y la Seguridad Social del Ministerio de Trabajo y Seguridad Social las actuaciones derivadas de las denuncias por incumplimiento de las obligaciones dispuestas en el presente artículo».',
          },
        ],
        links: [{ label: 'A quién le reclamo cada cosa', to: '/a-quien-le-reclamo-uruguay' }],
      },
      {
        heading: 'Lo que esta guía no publica, y por qué',
        body: 'No publicamos tarifas de bancos, ni el tope de la transferencia gratuita en pesos, ni nombres comerciales de cuentas. Es a propósito.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Tarifas:** la norma fija un mínimo gratuito. Lo que se cobra por encima está en el tarifario de cada institución y cambia sin aviso: un número acá quedaría viejo y no sería el derecho de nadie.',
              '**Tope en pesos:** el decreto lo escribe en unidades indexadas y la UI se ajusta a diario. Publicamos la cifra en esa unidad y la conversión queda de tu lado.',
              '**Nombres comerciales:** «cuenta sueldo» es como le dice la gente, y cada banco bautiza su producto como quiere.',
            ],
          },
          {
            type: 'text',
            text: 'La norma habla de cuentas en instituciones de intermediación financiera e instrumentos de dinero electrónico. Pedir la cuenta por el nombre del artículo 16 funciona mejor que pedirla por el nombre que usa otro banco.',
          },
        ],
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
        a:
          'Sí, si lo acordás con tu empleador: la ley no derogó el efectivo, pero la modalidad no la elige una sola parte.\n' +
          '- Acuerdo: el artículo 11 de la Ley 19.210 dice que la modalidad se acuerda entre trabajador y empleador al inicio de la relación laboral.\n' +
          '- Plazo: rige por un año, prorrogable por igual período si no se acuerda otra.\n' +
          '- Efectivo: el artículo 10 arranca con «sin perjuicio de la modalidad de pago en efectivo».\n' +
          'Distinto es el derecho a elegir la institución, que ahí sí es tuyo y unilateral.',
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
        body: 'Es lo que las empresas declararon a tu nombre en el BPS, y con eso se calcula tu jubilación. Conviene mirarla ya porque la ley te da un año para observarla desde que el BPS la pone de manifiesto. Después, lo registrado queda firme.',
        blocks: [
          {
            type: 'text',
            text: 'El BPS define la historia laboral nominada como «un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996».',
          },
          {
            type: 'list',
            items: [
              `**Desde cuándo:** reúne lo declarado desde el ${hilaFecha(HILA_START)}.`,
              '**Cómo se baja:** en el momento, desde los servicios en línea.',
              '**Costo:** no cuesta nada.',
              '**Lo que casi nadie sabe:** ese registro no queda abierto para siempre. Es el motivo de esta guía.',
            ],
          },
        ],
        links: [
          {
            label: 'Lo anterior a abril de 1996',
            to: '/reconocer-anos-trabajados-uruguay',
          },
        ],
      },
      {
        heading: `El reloj todavía no arrancó: ${hilaFecha(HILA_FIRST_DISCLOSURE)}`,
        body: `Todavía no hay plazo corriendo. El año para observar se cuenta desde que la información se pone de manifiesto, y la primera vez será el ${hilaFecha(HILA_FIRST_DISCLOSURE)}.`,
        blocks: [
          {
            type: 'text',
            text: 'Son dos normas que hay que leer juntas: la Ley 16.713 y el Decreto 228/023.',
          },
          {
            type: 'list',
            items: [
              '**Plazo de un año:** el afiliado «dispondrá de un plazo de un año para observar la información del registro de historia laboral» (artículo 90, Ley 16.713, redacción del artículo 226 de la Ley 20.130).',
              `**Primera vez:** la puesta de manifiesto «se efectuará por primera vez el ${hilaFecha(HILA_FIRST_DISCLOSURE)}» (artículo 19, Decreto 228/023).`,
              `**Después:** «en lo sucesivo se pondrá de manifiesto actualizada cada ${HILA_DISCLOSURE_EVERY_YEARS} años en igual fecha» (mismo artículo 19).`,
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Consultarla te toca a vos',
            text: 'El artículo 89 de la Ley 16.713 dice que la información «estará en todo momento disponible para sus titulares en la página web» y pone en cabeza del interesado la carga de consultarla periódicamente.',
          },
        ],
      },
      {
        heading: 'Qué pasa si no la observás, y las dos excepciones',
        body: 'Si no observás en plazo, lo registrado queda inmodificable, salvo inspección o investigación del BPS o sentencia firme en un juicio con el BPS como parte. Si seguís trabajando al vencer, podés reservar tu derecho, pero sólo por el período del vínculo laboral vigente entonces.',
        blocks: [
          {
            type: 'text',
            text: 'Lo dice el numeral 7 del mismo artículo 90: no observar es aceptar lo registrado, a todos los efectos. Ninguna de las dos excepciones depende de vos: cuenta lo que surja de la inspección o investigación, o lo que pruebe la sentencia judicial.',
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Si seguís trabajando al vencer',
            text: 'La ley te permite reservar tu derecho a observar. Sólo si hacés la reserva, el año corre desde que termina la relación laboral. No alcanza a toda tu historia (artículo 20 del decreto).',
          },
        ],
      },
      {
        heading: 'Qué revisar, además de si el período figura',
        body: `El plazo cierra la información entera y no sólo la existencia de un empleo, así que una fecha de alta corrida o un sueldo declarado por menos también quedan firmes si nadie los observa.`,
        blocks: [
          {
            type: 'list',
            items: HILA_CHECKS.map(
              check =>
                `**${check.title}:** ${check.body.charAt(0).toLowerCase()}${check.body.slice(1)}`
            ),
          },
        ],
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
        body: 'Porque el registro se arma con las declaraciones que presentan los empleadores, no con los pagos. Si un período no figura, lo que falta es la declaración.',
        blocks: [
          {
            type: 'text',
            text: 'El artículo 87 de la Ley 16.713 obliga a presentar esa declaración y agrega que «deberá presentarse se hayan o no efectuado los aportes correspondientes». Por eso una actividad puede figurar con el aporte impago.',
          },
          {
            type: 'text',
            text: 'El trámite de denuncia pide corregir la declaración que falta. El BPS lo admite también cuando lo declarado está mal:',
          },
          {
            type: 'list',
            items: [
              '**Sueldo:** declararon menos de lo que cobrabas.',
              '**Fechas:** la entrada y la salida declaradas son distintas de las reales.',
            ],
          },
        ],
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
        body: 'La Ley 18.561 cubre sólo el acoso sexual. El maltrato laboral que no es sexual queda fuera de esa ley, pero entra en el Convenio 190 de la OIT, vigente en Uruguay.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Ley 18.561**, del 11 de setiembre de 2009: «Ley de acoso sexual. Prevención y sanción en el ámbito laboral y en las relaciones docente alumno». Es la que todo el mundo cita.',
              '**Qué define su artículo 2:** «todo comportamiento de naturaleza sexual» no deseado por la persona a quien va dirigido, entre personas de igual o de distinto sexo.',
              '**Cuándo se configura:** si rechazarlo le perjudica el trabajo, o si la conducta le crea un ambiente intimidatorio, hostil o humillante.',
              '**Qué deja afuera:** los gritos, el aislamiento, la sobrecarga como castigo y el vaciamiento de tareas, cuando no son de naturaleza sexual.',
            ],
          },
          {
            type: 'text',
            text: 'El Convenio 190 de la Organización Internacional del Trabajo abarca el acoso sin limitarlo a lo sexual. Uruguay lo aprobó por la Ley 19.849, del 23 de diciembre de 2019.',
          },
          {
            type: 'text',
            text: 'Su artículo único dice: «Apruébase el Convenio Internacional del Trabajo sobre la violencia y el acoso, 2019 (núm. 190)». Por eso esta guía separa dónde se denuncia cada acoso y cuál tiene una cifra escrita.',
          },
        ],
      },
      {
        heading: 'La denuncia en el Ministerio de Trabajo cubre el acoso moral y no tiene costo',
        body: 'Podés denunciar acoso moral, y no sólo sexual, ante la Inspección General del Trabajo y de la Seguridad Social. Es gratis y no hace falta esperar ninguna ley nueva.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Nombre del trámite:** «Denuncia de acoso y violencia en el trabajo».',
              '**Casos que nombra gub.uy:** «violencia en el trabajo, acoso sexual, acoso moral, discriminación, represión sindical», con un «etc.» que deja la lista abierta.',
              '**Precio, según la página:** «No tiene costo».',
              '**En línea:** con usuario gub.uy u otra identidad electrónica, adjuntando los documentos.',
              '**En persona:** en la Oficina de Asesoramiento y Denuncias del Ministerio, que además asesora. En el interior, en las Oficinas de Trabajo.',
              '**No reemplaza ni consume el juicio:** es «independiente de todo trámite y/o procedimiento que sea necesario iniciar en el Poder Judicial».',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La denuncia no es anónima',
            text: 'La denuncia escrita por acoso «debe tener la firma del trabajador o la trabajadora afectada».',
          },
        ],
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
        body: 'Según la página del trámite, la denuncia no otorga compensación económica: ni por el daño ni por salarios o indemnizaciones que te deban. Si querés cobrar, la vía es otra y conviene saberlo antes de elegir.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Qué hace la Inspección:** recibe la denuncia, asesora e investiga. No te liquida plata.',
              '**Si el acoso es tan grave que te empuja a irte:** la figura se llama despido indirecto. Se cobra la misma indemnización por despido que si te hubieran echado.',
              '**Las dos cosas pueden ir en paralelo:** el trámite administrativo es independiente del judicial.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'La prueba corre por tu cuenta',
            text: 'En el despido indirecto, el incumplimiento lo tenés que probar vos.',
          },
        ],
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
        body: 'La víctima de acoso sexual puede reclamar al responsable al menos seis mensualidades por daño moral, o considerarse despedida y cobrar el despido común más seis mensualidades. Es una opción o la otra.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Daño moral (artículo 11, Ley 18.561):** «una indemnización por daño moral mínima equivalente a seis mensualidades, de acuerdo con la última remuneración».',
              '**No frena otras vías:** ese reclamo es sin perjuicio de la denuncia administrativa o de la acción penal.',
              '**La opción, según la ley:** «optar por la indemnización prevista en el inciso precedente o por considerarse indirectamente despedido/a».',
              '**Si elegís el despido indirecto:** «revestirá el carácter de abusivo» y habilita «una indemnización especial tarifada de seis mensualidades», «acumulable a la indemnización común».',
            ],
          },
          {
            type: 'text',
            text: 'No hay un monto fijo en pesos: la mensualidad se calcula sobre tu última remuneración, la de tu propio recibo.',
          },
        ],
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
        body: 'En acoso sexual la Ley 18.561 prohíbe despedir o sancionar disciplinariamente a la persona afectada y quienes declararon como testigos. Si pasa dentro de los 180 días de presentada la denuncia en sede administrativa o judicial, se presume represalia, salvo prueba en contrario.',
        blocks: [
          {
            type: 'text',
            text: 'Lo dice el artículo 12, que casi nadie conoce y conviene tener a mano antes de denunciar. La prohibición es para el empleador o jerarca. Por ese tiempo, la ley invierte la carga de la prueba:',
          },
          {
            type: 'text',
            text: '«se presume —salvo prueba en contrario— que el despido o las sanciones obedecen a motivos de represalia cuando tengan lugar dentro del plazo de ciento ochenta días de interpuesta la denuncia de acoso en sede administrativa o judicial».',
          },
          {
            type: 'list',
            items: [
              '**Qué se paga:** un despido así se califica de abusivo y lleva la misma indemnización especial tarifada.',
              '**El límite que pone la ley:** «con la salvaguarda de la notoria mala conducta».',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Guardá el comprobante',
            text: 'El plazo arranca en la fecha en que presentás esa denuncia.',
          },
        ],
      },
      {
        heading: 'Qué está obligado a hacer tu empleador, esté o no la denuncia',
        body: 'Tu empleador o jerarca tiene que prevenir y sancionar el acoso sexual, cuidar la reserva, proteger a la víctima y difundir su política, aunque nadie denuncie. Son las cuatro obligaciones del artículo 6.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Prevenir y sancionar:** «adoptar las medidas que prevengan, desalienten y sancionen las conductas de acoso sexual».',
              '**Intimidad:** «proteger la intimidad de las personas denunciantes o víctimas».',
              '**Reserva:** «mantener en reserva las actuaciones que se cumplan», incluida la identidad de quienes son llamados a declarar.',
              '**Proteger a la víctima:** «instrumentar las medidas que protejan la integridad psico-física», desde la denuncia y también después de que el caso termine.',
              '**Difundir que hay una política institucional contra el acoso sexual:** a supervisores, representantes, trabajadores, clientes y proveedores.',
              '**Donde corresponda, difundirla también** al personal docente, no docente y a los estudiantes.',
            ],
          },
          {
            type: 'text',
            text: 'La ley está reglamentada por el Decreto 256/017, del 11 de setiembre de 2017.',
          },
          {
            type: 'note',
            tone: 'info',
            title: 'Si no hay nada escrito',
            text: 'Que tu empresa no tenga nada de esto escrito ya es un incumplimiento del artículo 6, y es parte de lo que se puede denunciar.',
          },
        ],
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
        body: 'Presentá la denuncia con las pruebas que tengas; en el formulario en línea podés adjuntar documentación. Lo que casi siempre falta es la prueba del contexto, no la del hecho.',
        blocks: [
          {
            type: 'list',
            items: [
              '**Correos y mensajes** donde se vea la orden, el cambio de tareas o el horario.',
              '**Testigos:** el artículo 12 los protege expresamente.',
              '**Cronología escrita con fechas:** es lo más fácil de armar y lo primero que se pierde con el tiempo.',
            ],
          },
          {
            type: 'note',
            tone: 'warning',
            title: 'Antes de grabar, informate',
            text: 'Sobre grabar una conversación para probar el acoso, la respuesta no es obvia: depende de quién graba y de qué se hace después con el audio. El sitio tiene una página sobre eso: leela antes de grabar, no después.',
          },
        ],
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
        a:
          'Hay una ley de acoso SEXUAL en el trabajo, que es la Ley 18.561. El maltrato que no es sexual queda fuera de esa ley, pero lo abarca el Convenio 190 de la OIT.\n' +
          '- Ley 18.561: su artículo 2 exige que la conducta sea «de naturaleza sexual».\n' +
          '- Convenio 190 de la OIT: aprobado por la Ley 19.849, es la norma vigente que abarca el acoso sin limitarlo a lo sexual.\n' +
          'Y en la práctica no te quedás sin canal: el propio trámite del Ministerio de Trabajo nombra el «acoso moral» entre los casos que recibe.\n' +
          'Si tu caso es puntual, la Oficina de Asesoramiento y Denuncias asesora antes de que denuncies.',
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
        a:
          'El artículo 12 de la Ley 18.561 dice que la persona afectada y los testigos no pueden ser despedidos ni sancionados.\n' +
          'Presume, salvo prueba en contrario, que el despido o la sanción son represalia si caen dentro de los ciento ochenta días de presentada la denuncia en sede administrativa o judicial.\n' +
          'El despido que se presume represalia se califica de abusivo y paga la indemnización especial tarifada, con la salvaguarda de la notoria mala conducta.',
      },
      {
        q: 'Si el acoso fue sexual, ¿cuánto se cobra?',
        a:
          'Un mínimo de seis mensualidades. El artículo 11 da dos opciones y hay que elegir una:\n' +
          '- Daño moral: reclamar una indemnización de ese mínimo, según la última remuneración.\n' +
          '- Despido indirecto: considerarse indirectamente despedido/a. El despido es abusivo y suma una indemnización especial tarifada de seis mensualidades, que la ley declara acumulable a la indemnización común.\n' +
          'Como se calculan sobre tu última remuneración, el monto en pesos sale de tu recibo.',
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
