// Content of `/uruguay-abraza-asignacion-unificada`. PURE module: no Vue or Nuxt, relative imports only.
// Published without a build (docs/app/CONTENIDO_SIN_BUILD.md).
//
// IMPO publica la tabla de montos del art. 226 como imagen: está transcripta de la página 43 del
// Diario Oficial del 16/10/2026. Los textos del BPS no dicen los montos.

import { tableBlock } from '../../utils/contentBlocks'
import type { FaqItem } from '../../utils/faqAnswers'
import type { JsonPage } from '../../utils/jsonPage'
import type { PageSource } from '../../utils/pageSeo'
import { TUS } from '../../utils/stateSupport'

/** Day every figure below was read from its source. */
export const UNIFIED_ALLOWANCE_VERIFIED_AT = '2026-12-24'

const LAW_URL = 'https://www.impo.com.uy/bases/leyes/20531-2026'
const MIDES_CARD_URL =
  'https://www.gub.uy/ministerio-desarrollo-social/politicas-y-gestion/programas/tarjeta-uruguay-social'
const DECLARATION_URL = 'https://declaracion.mides.gub.uy'
const LAW_ARTICLE_URL = (article: number) => `${LAW_URL}/${article}`

export const UNIFIED_ALLOWANCE_SOURCES: readonly PageSource[] = [
  {
    label: 'Ley 20.531, artículos 222 a 237: quién entra, cuánto se paga y qué sustituye',
    url: LAW_URL,
    publisher: 'IMPO',
  },
  {
    label: 'Diario Oficial del 16/10/2026, página 43: la tabla de montos del artículo 226',
    url: 'https://www.impo.com.uy/diariooficial/2026/10/16/43',
    publisher: 'IMPO',
  },
  {
    label: 'Asignación unificada Uruguay Abraza: preguntas frecuentes',
    url: 'https://www.bps.gub.uy/24913/asignacion-unificada-uruguay-abraza.html',
    publisher: 'BPS',
  },
  {
    label: '¡Llega Uruguay Abraza! (18/12/2026)',
    url: 'https://www.bps.gub.uy/24941/llega-uruguay-abraza.html',
    publisher: 'BPS',
  },
  {
    label: 'Sitio del programa Uruguay Abraza',
    url: 'https://www.uruguayabraza.gub.uy',
    publisher: 'BPS y MIDES',
  },
  {
    label: 'Asignación Única para Infancia y Adolescencia: nota técnica con ejemplos por hogar',
    url: 'https://opp.gub.uy/sites/default/files/inline-files/Asignaci%C3%B3n%20%C3%9Anica_Infancia%20y%20Adolescencia_Nota%20T%C3%A9cnica_1.pdf',
    publisher: 'Oficina de Planeamiento y Presupuesto',
  },
  {
    label: 'Tarjeta Uruguay Social: montos de enero de 2026 y días de depósito',
    url: MIDES_CARD_URL,
    publisher: 'MIDES',
  },
  {
    label: 'Bono Crianza: montos de 2026',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/comunicados/bono-crianza',
    publisher: 'MIDES',
  },
]

const pesos = (value: number) => `$\u00A0${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

/** Pesos por mes y por beneficiario, a valores del 1/1/2026 (Ley 20.531, arts. 226 y 234). */
export const UNIFIED_AMOUNTS = {
  /** Embarazo, 0 a 3 años, o discapacidad moderada o severa. */
  early: { most: 10000, middle: 6600, least: 3300 },
  /** 4 a 17 años sin esa discapacidad: rige recién cuando una ley incorpore esas edades. */
  older: { most: 6600, middle: 4400, least: 2200 },
} as const

const AMOUNT_MAX = pesos(UNIFIED_AMOUNTS.early.most)
const AMOUNT_MIDDLE = pesos(UNIFIED_AMOUNTS.early.middle)
const AMOUNT_MIN = pesos(UNIFIED_AMOUNTS.early.least)

const amountRow = (who: string, amounts: { most: number; middle: number; least: number }) => ({
  who,
  most: pesos(amounts.most),
  middle: pesos(amounts.middle),
  least: pesos(amounts.least),
})

const AMOUNT_ROWS = [
  amountRow(
    'Embarazo, niños de 0 a 3 años, o discapacidad moderada o severa',
    UNIFIED_AMOUNTS.early
  ),
  amountRow('De 4 a 17 años, cuando les toque entrar', UNIFIED_AMOUNTS.older),
]

/** Porción que se suspende si faltan los controles de salud o el centro de estudio (art. 230). */
const SUSPENDED_SHARE_PERCENT = 40

export interface HomeExample {
  readonly home: string
  readonly today: string
  readonly now: number
  readonly next: number
}

/** Los ejemplos de la nota técnica de la OPP, a valores de enero de 2026. */
export const HOME_EXAMPLES: readonly HomeExample[] = [
  {
    home: 'Embarazada que vive sola',
    today: 'Plan de Equidad, TUS y Bono Crianza',
    now: 7500,
    next: 10000,
  },
  { home: 'Embarazada que vive sola', today: 'Plan de Equidad', now: 2687, next: 6600 },
  { home: 'Embarazada que vive sola', today: 'Asignación común', now: 1347, next: 3300 },
  {
    home: 'Dos niños chicos, o uno y un embarazo',
    today: 'Plan de Equidad, TUS y Bono Crianza',
    now: 12574,
    next: 20000,
  },
  {
    home: 'Dos niños chicos, o uno y un embarazo',
    today: 'Plan de Equidad',
    now: 4072,
    next: 13200,
  },
  {
    home: 'Dos niños chicos, o uno y un embarazo',
    today: 'Asignación común',
    now: 2694,
    next: 6600,
  },
  {
    home: 'Un niño chico y un hermano de 4 a 17',
    today: 'Plan de Equidad',
    now: 4072,
    next: 8636,
  },
  {
    home: 'Un niño chico y un hermano de 4 a 17',
    today: 'Asignación común',
    now: 2694,
    next: 4647,
  },
]

const HOME_ROWS = HOME_EXAMPLES.map(({ home, today, now, next }) => ({
  home,
  today,
  now: pesos(now),
  next: pesos(next),
}))

export const SITUATION_ROWS = [
  {
    situation: 'Hijo nacido desde 2025, y cobrás Plan de Equidad, TUS o Bono Crianza',
    todo: 'Nada: pasás solo',
    when: 'Cobrás desde febrero de 2027',
  },
  {
    situation: 'Hijo nacido desde 2025, y cobrás la asignación común, la de cada dos meses',
    todo: 'Declaración jurada por internet',
    when: 'Desde enero de 2027',
  },
  {
    situation: 'Hijo nacido desde 2025, y no cobrás nada',
    todo: 'Declaración jurada por internet',
    when: 'Desde enero de 2027',
  },
  {
    situation: 'Embarazo por el que ya cobrás Plan de Equidad',
    todo: 'Nada: pasás solo',
    when: 'Cobrás desde febrero de 2027',
  },
  {
    situation: 'Embarazo por el que no cobrás',
    todo: 'Pedirla en bps.gub.uy, o en una oficina del BPS o del MIDES',
    when: 'Cuando tengas el carné obstétrico',
  },
  {
    situation: 'Embarazo o nacimiento múltiple, aunque ya cobres asignación por eso',
    todo: 'Declaración jurada: no pasás solo',
    when: 'Desde enero de 2027',
  },
  {
    situation: 'Hijos nacidos hasta 2024',
    todo: 'Nada: seguís con lo de siempre',
    when: 'Hasta que una ley los incorpore',
  },
]

/** Día del depósito de la TUS por el último dígito de la cédula, sin el verificador (MIDES). */
export const CARD_DEPOSIT_DAYS = [
  { digits: '1 y 2', day: 10 },
  { digits: '3 y 4', day: 12 },
  { digits: '5 y 6', day: 14 },
  { digits: '7 y 8', day: 16 },
  { digits: '9 y 0', day: 18 },
] as const

const CARD_DAY_ROWS = CARD_DEPOSIT_DAYS.map(({ digits, day }) => ({
  digits,
  day: `Día ${day}`,
}))

const CARD_HOMES = ['Sin menores o con uno', 'Dos menores', 'Tres menores', 'Cuatro o más']

/** Los montos de la TUS salen de `stateSupport`: es el mismo dato que usa /vivir-con-25000-pesos. */
export const CARD_AMOUNT_ROWS = CARD_HOMES.map((home, index) => {
  const single = TUS.simplePorMenores[index + 1]!
  return { home, single: pesos(single), double: pesos(single * TUS.factorDuplicada) }
})

const PARENTING_BONUS_2026 = { single: pesos(2783), double: pesos(3339) } as const

export const UNIFIED_ALLOWANCE_FAQS: readonly FaqItem[] = [
  {
    id: 'que-es',
    question: '¿Qué es Uruguay Abraza?',
    answer:
      'Es el programa del BPS y el MIDES que paga la asignación unificada: una sola prestación mensual en lugar de la asignación familiar común, la del Plan de Equidad, la Tarjeta Uruguay Social y el Bono Crianza. La creó la Ley 20.531, que la llama Asignación Única para la Infancia y la Adolescencia, y empieza el 1.º de enero de 2027.',
  },
  {
    id: 'cuando-se-cobra',
    question: '¿Cuándo es el primer pago?',
    answer:
      'En febrero de 2027. El BPS todavía no publicó el día. Desde enero vas a poder consultar tu situación en los servicios en línea y en la app BPS Personas.',
  },
  {
    id: 'cuanto-paga',
    question: '¿Cuánto paga por mes?',
    answer: `Por cada embarazo y por cada niño de 0 a 3 años, ${AMOUNT_MAX}, ${AMOUNT_MIDDLE} o ${AMOUNT_MIN}, según la vulnerabilidad del hogar. Son valores de enero de 2026: la ley manda ajustarlos por inflación junto con los sueldos de la Administración Central, y el valor de 2027 todavía no está publicado.`,
  },
  {
    id: 'hijos-mas-grandes',
    question: 'Mi hijo nació antes de 2025, ¿pierdo la asignación?',
    answer:
      'No. Quienes nacieron hasta el 31 de diciembre de 2024 siguen con la asignación, la TUS o el Bono Crianza que tenían, y también pueden pedirlos si les corresponden. Lo que cambia es que desde febrero de 2027 todas las asignaciones se pagan todos los meses.',
  },
  {
    id: 'dos-hijos',
    question: '¿Puedo cobrar la unificada por un hijo y el Plan de Equidad por otro?',
    answer:
      'Sí. Por el que nació desde 2025 cobrás la unificada y por el mayor, la que ya te corresponde. Para calcular la del mayor se siguen contando todos los chicos del hogar, así que su parte no sube porque el más chico haya pasado a la nueva.',
  },
  {
    id: 'trabajo-en-blanco',
    question: '¿Puedo pedirla si trabajo en blanco?',
    answer:
      'Sí. Lo que se mira es la vulnerabilidad del hogar, no si el trabajo está declarado. La ley abarca a la mitad de los hogares con mayor vulnerabilidad. Si no quedás adentro, seguís cobrando la asignación común.',
  },
  {
    id: 'descuentos',
    question: '¿Se mantienen los descuentos de UTE, OSE y la garrafa?',
    answer: 'Sí. El BPS confirma que la asignación unificada mantiene esos beneficios.',
  },
  {
    id: 'tarjeta',
    question: '¿Cómo se pide la tarjeta Uruguay Abraza?',
    answer:
      'En la web del BROU, desde enero de 2027. Hay que activarla para que el BPS empiece a depositar ahí. Descuenta el IVA en los comercios adheridos y permite retirar efectivo, pero lo que pagás en efectivo no tiene ese descuento. Si ya tenés la tarjeta BPS Prestaciones activa, sirve la misma.',
  },
  {
    id: 'embargo',
    question: '¿La pueden embargar?',
    answer:
      'No. El artículo 235 de la Ley 20.531 dice que es inalienable e inembargable, y que cualquier venta o cesión es nula.',
  },
]

export const UNIFIED_ALLOWANCE_PAGE: JsonPage = {
  path: '/uruguay-abraza-asignacion-unificada',
  title: 'Uruguay Abraza: quién cobra, montos y fecha',
  description:
    'De $ 3.300 a $ 10.000 por mes por cada embarazo o hijo nacido desde 2025. Primer pago en febrero de 2027: quién pasa solo y quién se tiene que anotar.',
  h1: 'Uruguay Abraza: quién cobra la asignación unificada en 2027, cuánto paga y desde cuándo',
  eyebrow: 'BPS Y PRESTACIONES',
  icon: 'mdi-hand-heart-outline',
  verifiedAt: UNIFIED_ALLOWANCE_VERIFIED_AT,
  sources: UNIFIED_ALLOWANCE_SOURCES,
  sourcesNote:
    'La ley manda reglamentar la asignación. No encontramos el decreto publicado al cerrar esta lectura.',
  faqs: UNIFIED_ALLOWANCE_FAQS,
  related: [
    {
      to: '/asignacion-familiar-uruguay',
      label: 'Asignación familiar: las dos de hoy y sus topes',
    },
    { to: '/fecha-de-cobro-bps-uruguay', label: 'Fecha de cobro del BPS: cómo saber la tuya' },
    {
      to: '/licencia-por-maternidad-y-paternidad-uruguay',
      label: 'Licencia por maternidad y paternidad: días y quién paga',
    },
    {
      to: '/guias/asignacion-familiar-doble-uruguay',
      label: 'Asignación familiar doble por discapacidad',
    },
  ],
  lead: `Desde febrero de 2027 el BPS paga una sola asignación por cada embarazo y por cada niño nacido desde el 1.º de enero de 2025: **${AMOUNT_MAX}**, **${AMOUNT_MIDDLE}** o **${AMOUNT_MIN}** por mes, según la situación del hogar. Si ya cobrás Plan de Equidad, Tarjeta Uruguay Social o Bono Crianza por ese hijo, **pasás sin hacer ningún trámite**.`,
  after: [
    {
      type: 'note',
      tone: 'primary',
      icon: 'mdi-calendar-alert',
      label: 'Si tenés que anotarte, no lo dejes para después',
      text: 'La ley paga desde la fecha en que presentás la solicitud, no desde que nació tu hijo. Cada mes que esperás después de enero es un mes que no se cobra.',
    },
  ],
  sections: [
    {
      id: 'que-tengo-que-hacer',
      title: 'Qué tenés que hacer según tu caso',
      intro:
        'Buscá tu situación. Si tenés hijos de edades distintas, puede tocarte más de una fila.',
      blocks: [
        tableBlock(
          [
            { key: 'situation', title: 'Tu caso', prose: true },
            { key: 'todo', title: 'Qué hacés', prose: true },
            { key: 'when', title: 'Cuándo', prose: true },
          ],
          SITUATION_ROWS
        ),
      ],
      note: `La declaración jurada se completa en [declaracion.mides.gub.uy](${DECLARATION_URL}). Con ella el BPS y el MIDES evalúan tu hogar. Por consultas, 0800 1997, opción 6.`,
    },
    {
      id: 'cuanto-paga',
      title: 'Cuánto paga por mes',
      blocks: [
        {
          type: 'text',
          text: 'El monto es por cada chico y no baja por tener más de uno. En un embarazo se cuenta cada bebé. La ley ordena los hogares en diez grupos según su vulnerabilidad y paga a los cinco primeros.',
        },
        tableBlock(
          [
            { key: 'who', title: 'Por quién', prose: true },
            { key: 'most', title: 'Más vulnerables (grupos 1 y 2)' },
            { key: 'middle', title: 'Intermedios (3 y 4)' },
            { key: 'least', title: 'Grupo 5' },
          ],
          AMOUNT_ROWS
        ),
      ],
      note: `Son los montos del [artículo 226 de la ley](${LAW_ARTICLE_URL(226)}), a valores de enero de 2026. Se ajustan por inflación y el valor de 2027 no estaba publicado cuando escribimos esto. En qué grupo queda tu hogar lo decide el MIDES con tus ingresos, tu vivienda y quiénes viven con vos: ninguna calculadora puede decírtelo antes.`,
    },
    {
      id: 'cuanto-cambia',
      title: 'Cuánto cambia contra lo que se cobra hoy',
      intro:
        'Son ejemplos de la Oficina de Planeamiento y Presupuesto, por hogar y por mes, en pesos de enero de 2026.',
      blocks: [
        tableBlock(
          [
            { key: 'home', title: 'Hogar', prose: true },
            { key: 'today', title: 'Qué cobra hoy', prose: true },
            { key: 'now', title: 'Hoy' },
            { key: 'next', title: 'Con la unificada' },
          ],
          HOME_ROWS
        ),
      ],
      note: 'Son casos tipo: lo que cobrás hoy no define en qué grupo vas a quedar. La asignación común y la del Plan de Equidad están explicadas en [cuánto es la asignación familiar](/asignacion-familiar-uruguay).',
    },
    {
      id: 'como-se-cobra',
      title: 'Cómo se cobra, y qué pasa el 30 de junio',
      blocks: [
        {
          type: 'list',
          items: [
            '**Desde febrero, todos los meses.** También la asignación común, que hasta ahora se depositaba cada dos.',
            '**Si cobrás en banco o en una tarjeta prepaga,** seguís igual y no hacés nada.',
            '**Si cobrás en efectivo o por la Tarjeta Uruguay Social,** tenés hasta el 30 de junio de 2027 para elegir un banco, una tarjeta de dinero electrónico o la tarjeta Uruguay Abraza.',
            '**Si no elegís,** te pagan por el medio electrónico que ya tengas registrado para la asignación. Si no tenés ninguno, el pago queda suspendido hasta que elijas.',
          ],
        },
      ],
      note: 'El día y el lugar se consultan como siempre: están en [fecha de cobro del BPS](/fecha-de-cobro-bps-uruguay).',
    },
    {
      id: 'tarjeta-uruguay-social',
      title: 'Si hoy cobrás con la Tarjeta Uruguay Social (TUS) del MIDES',
      blocks: [
        {
          type: 'text',
          text: 'Por un hijo que pasa a la asignación unificada, la TUS y el Bono Crianza dejan de pagarse aparte: quedan adentro del monto nuevo. Por los nacidos hasta 2024 siguen, y hasta el 30 de junio de 2027 podés seguir cobrando en la misma tarjeta.',
        },
        tableBlock(
          [
            { key: 'home', title: 'Menores en el hogar' },
            { key: 'single', title: 'TUS simple' },
            { key: 'double', title: 'TUS doble' },
          ],
          CARD_AMOUNT_ROWS
        ),
        {
          type: 'text',
          text: `A eso se suman $ 470 por cada menor de 0 a 3 años y $ 470 por embarazo. El Bono Crianza es de ${PARENTING_BONUS_2026.single} por beneficiario con TUS simple y de ${PARENTING_BONUS_2026.double} con TUS doble. El depósito depende del último número de tu cédula, sin contar el que va después del guion:`,
        },
        tableBlock(
          [
            { key: 'digits', title: 'Tu cédula termina en' },
            { key: 'day', title: 'Depósito' },
          ],
          CARD_DAY_ROWS
        ),
      ],
      note: `Montos de enero de 2026. El acceso para consultar el saldo está en [la página de la TUS del MIDES](${MIDES_CARD_URL}), y el teléfono del ministerio es el 0800 7263.`,
    },
    {
      id: 'condiciones',
      title: 'Qué te piden para seguir cobrando',
      blocks: [
        {
          type: 'list',
          items: [
            'Los controles de salud del niño al día.',
            'Que esté inscripto y vaya al centro de estudio, cuando tenga edad para eso. Si pasa a un liceo público, el certificado lo llevás vos; los privados se lo mandan al BPS.',
            'Que los datos del hogar sean ciertos. Si se comprueba una falsedad, el BPS suspende el pago y puede reclamar lo cobrado.',
          ],
        },
        {
          type: 'norm',
          headline: 'Si falta la salud o el estudio, no se pierde todo',
          detail:
            'Primero hay instancias para volver a vincular al niño con el centro de salud o de estudio. Si no alcanza, se suspende una parte hasta que se regularice.',
          quote: `se suspenderá el pago del ${SUSPENDED_SHARE_PERCENT}% (cuarenta por ciento) de la prestación, hasta tanto se produzca la referida vinculación o revinculación`,
          article: 'Ley 20.531, artículo 230',
          url: LAW_ARTICLE_URL(230),
        },
      ],
    },
    {
      id: 'estafas',
      title: 'Cuidado con los mensajes',
      blocks: [
        {
          type: 'text',
          text: 'El BPS avisa que no hay que dar datos ni claves por teléfono, correo o mensaje, y que desconfíes de las cadenas con montos o fechas que no estén en su página. Las formas más comunes de engaño están en [estafas en Uruguay](/estafas-uruguay).',
        },
      ],
    },
  ],
}
