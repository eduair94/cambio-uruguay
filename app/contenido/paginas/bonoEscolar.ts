// Content of `/bono-escolar-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
// Published without a build (docs/app/CONTENIDO_SIN_BUILD.md).
//
// El sitio no nombraba el bono. Lo confirmado de 2027 (quién entra) va separado de lo que la ANEP
// todavía no anunció (monto y día): los dos valen null hasta que se publiquen.

import {
  BPS_MONTH_CALENDARS,
  bpsAsignacionRows,
  bpsPaymentRange,
} from '../../utils/bpsPaymentDates'
import { tableBlock } from '../../utils/contentBlocks'
import type { FaqItem } from '../../utils/faqAnswers'
import type { JsonPage } from '../../utils/jsonPage'
import type { PageSource } from '../../utils/pageSeo'

/** Day every figure below was read from its source. */
export const SCHOOL_BONUS_VERIFIED_AT = '2026-12-25'

export const SCHOOL_BONUS_SOURCES: readonly PageSource[] = [
  {
    label: 'Más de 170.000 niños y niñas recibirán el bono escolar en marzo (19/2/2026)',
    url: 'https://www.dgeip.edu.uy/prensa/5448-m%C3%A1s-de-170-000-ni%C3%B1os-y-ni%C3%B1as-recibir%C3%A1n-el-bono-escolar-en-marzo/',
    publisher: 'Dirección General de Educación Inicial y Primaria, ANEP',
  },
  {
    label: 'Gobierno universalizará bono escolar (9/7/2026)',
    url: 'https://www.dgeip.edu.uy/prensa/5614-gobierno-universalizar%C3%A1-bono-escolar-y-triplicar%C3%A1-becarios-de-educaci%C3%B3n-media-antes-de-finalizar-su-gesti%C3%B3n/',
    publisher: 'Dirección General de Educación Inicial y Primaria, ANEP',
  },
  {
    label: 'Bono escolar 2026: monto, forma de pago y consulta (10/2/2026)',
    url: 'https://www.bps.gub.uy/23890/bono-escolar-2026.html',
    publisher: 'BPS',
  },
  {
    label: 'Bono Escolar abarcará a 170.000 escolares en 2026 (23/2/2026)',
    url: 'https://www.gub.uy/presidencia/comunicacion/noticias/bono-escolar-abarcara-170000-escolares-2026',
    publisher: 'Presidencia',
  },
  {
    label: 'Bono de apoyo económico a escolares: el primer pago, julio de 2025',
    url: 'https://www.bps.gub.uy/23104/bono-de-apoyo-economico-a-escolares-de-contextos-vulnerables.html',
    publisher: 'BPS',
  },
  {
    label: 'R.D. 3-1/2026: convenio entre el BPS y la ANEP para pagar el bono (PDF)',
    url: 'https://www.bps.gub.uy/bps/file/23901/1/rd-3-1-2026---aprobacion-del-convenio-especifico-bps---anep---codicen.pdf',
    publisher: 'BPS',
  },
  {
    label: 'Buscador de beneficiarios del Bono de Apoyo Económico',
    url: 'https://bono.anep.edu.uy/',
    publisher: 'ANEP',
  },
  {
    label: 'Calendario de actividades del año lectivo 2027 (11/12/2026)',
    url: 'https://www.anep.edu.uy/calendario-actividades-ano-lectivo-2027',
    publisher: 'ANEP',
  },
]

const SEARCH_URL = 'https://bono.anep.edu.uy/'

const count = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const pesos = (value: number) => `$\u00A0${count(value)}`

export interface BonusEdition {
  readonly year: number
  /** Último quintil de escuelas que entra: el bono avanza de las más vulnerables al resto. */
  readonly lastQuintile: number
  readonly pupils: number
  /** `true` si el organismo dio la cifra como «más de». */
  readonly rounded?: boolean
  /** `true` cuando es la previsión de la ANEP y no un pago hecho. */
  readonly planned: boolean
  /** Pesos por escolar, o null si no se anunció. */
  readonly amount: number | null
  /** Primer día de cobro junto con la asignación, YYYY-MM-DD, o null si no se anunció. */
  readonly firstDay: string | null
}

export const BONUS_EDITIONS: readonly BonusEdition[] = [
  {
    year: 2025,
    lastQuintile: 2,
    pupils: 114337,
    planned: false,
    amount: 2500,
    firstDay: '2025-07-02',
  },
  {
    year: 2026,
    lastQuintile: 3,
    pupils: 170000,
    rounded: true,
    planned: false,
    amount: 2500,
    firstDay: '2026-03-03',
  },
  {
    year: 2027,
    lastQuintile: 4,
    pupils: 229922,
    planned: true,
    amount: null,
    firstDay: null,
  },
  {
    year: 2028,
    lastQuintile: 5,
    pupils: 305798,
    planned: true,
    amount: null,
    firstDay: null,
  },
]

const edition = (year: number) => BONUS_EDITIONS.find(row => row.year === year)!

/** Lo último que se pagó: la referencia mientras no haya monto de 2027. */
export const LAST_AMOUNT = pesos(edition(2026).amount!)

const longDay = (iso: string) => bpsPaymentRange({ from: iso, to: null })

export const EDITION_ROWS = BONUS_EDITIONS.map(row => ({
  year: String(row.year),
  schools:
    row.lastQuintile === 5
      ? 'Todas las públicas'
      : `Quintiles 1 ${row.lastQuintile === 2 ? 'y' : 'a'} ${row.lastQuintile}`,
  pupils: `${row.planned ? 'Previstos: ' : row.rounded ? 'Más de ' : ''}${count(row.pupils)}`,
  amount: row.amount === null ? 'Sin anunciar' : pesos(row.amount),
  firstDay: row.firstDay === null ? 'Sin anunciar' : longDay(row.firstDay),
}))

export const CASE_ROWS = [
  {
    situation: 'Va a una escuela o jardín público que ya cobró en 2026',
    answer: 'Sí: los quintiles 1, 2 y 3 siguen adentro',
  },
  {
    situation: 'Va a una escuela o jardín público del quintil 4',
    answer: 'Sí, por primera vez',
  },
  {
    situation: 'Va a una escuela o jardín público del quintil 5',
    answer: 'No en 2027: está previsto para 2028',
  },
  {
    situation: 'Va a un colegio privado',
    answer: 'No: el bono es para la escuela pública',
  },
  {
    situation: 'Va al liceo o a UTU',
    answer: 'No: para esa edad está la beca Butiá, que se pide',
  },
]

/** Cobro de asignaciones en marzo de 2027, mes en que se pagó el bono de 2026. */
export const MARCH_ROWS = bpsAsignacionRows(
  BPS_MONTH_CALENDARS.find(calendar => calendar.month === '2027-03')!
).map(row => ({ how: row.how, when: bpsPaymentRange(row) }))

export const CHECK_STEPS = [
  {
    title: 'Entrá a bono.anep.edu.uy',
    text: `[Abrir el buscador de la ANEP](${SEARCH_URL}). No pide clave, ni cuenta bancaria, ni datos del adulto.`,
  },
  {
    title: 'Escribí la cédula del niño',
    text: 'Va el número completo, con el dígito que está después del guion, sin puntos ni guion.',
  },
  {
    title: 'Mirá cuándo lo consultás',
    text: 'La página no dice de qué año es la lista. En 2026 se habilitó el 18 de febrero: una consulta hecha antes de que la ANEP anuncie la de 2027 puede contestar por la edición anterior.',
  },
  {
    title: 'Si no aparece, preguntá en la escuela',
    text: 'Quién cobra lo define la ANEP a través de sus centros. El BPS sólo paga la lista que recibe.',
  },
]

export const SCHOOL_BONUS_FAQS: readonly FaqItem[] = [
  {
    id: 'cuando-se-paga',
    question: '¿Cuándo se paga el bono escolar 2027?',
    answer:
      'La ANEP todavía no anunció el día. En 2026 se pagó desde el 3 de marzo, junto con la asignación familiar. En 2027 las clases de Inicial y Primaria empiezan el 1.º de marzo y las asignaciones de ese mes se cobran desde el 2.',
  },
  {
    id: 'monto-2027',
    question: '¿De cuánto es el bono escolar 2027?',
    answer: `No está anunciado. En 2025 y en 2026 fueron ${LAST_AMOUNT} por escolar, en un solo pago.`,
  },
  {
    id: 'anotarse',
    question: '¿Hay que anotarse para cobrar el bono escolar?',
    answer:
      'No. El BPS dice que no se requiere ninguna inscripción previa: la ANEP le manda la lista de alumnos y el BPS paga. Un mensaje que te pide anotarte, o tu clave del banco, no es del bono.',
  },
  {
    id: 'sin-asignacion',
    question: 'No cobro asignación familiar, ¿me corresponde igual?',
    answer:
      'Sí, si la escuela está incluida. En 2026 unos 27.000 escolares cobraron así: con la cédula del niño, en Abitab, Anda, Redpagos o los supermercados El Dorado.',
  },
  {
    id: 'ingresos',
    question: '¿Depende de cuánto gana mi familia?',
    answer:
      'No. Lo que cuenta es la escuela: la ANEP ordena sus centros por nivel de vulnerabilidad y paga a todos los alumnos de los que entran.',
  },
  {
    id: 'dos-hijos',
    question: 'Tengo dos hijos en la escuela, ¿son dos bonos?',
    answer:
      'Sí. El bono es por alumno: el convenio entre el BPS y la ANEP dice que se acredita a cada alumno beneficiario. Si van a escuelas distintas, puede tocarle a uno y al otro no.',
  },
  {
    id: 'quintil',
    question: '¿Cómo sé de qué quintil es la escuela?',
    answer:
      'Para saber si cobrás no hace falta: el buscador contesta con la cédula del niño. Si querés el dato, preguntalo en la dirección de la escuela.',
  },
]

export const SCHOOL_BONUS_PAGE: JsonPage = {
  path: '/bono-escolar-uruguay',
  title: 'Bono escolar 2027: quién cobra y cuándo',
  description:
    'En 2027 suma a las escuelas públicas del quintil 4. No hay que anotarse: se consulta con la cédula del niño. En 2026 fueron $ 2.500 por escolar, en marzo.',
  h1: 'Bono escolar 2027 en Uruguay: quién lo cobra, cuánto es y cuándo se paga',
  eyebrow: 'FAMILIA Y ESCUELA',
  icon: 'mdi-bag-personal-outline',
  verifiedAt: SCHOOL_BONUS_VERIFIED_AT,
  sources: SCHOOL_BONUS_SOURCES,
  sourcesNote:
    'Hasta esa fecha ni la ANEP ni el BPS habían publicado el monto ni el día de pago de 2027.',
  faqs: SCHOOL_BONUS_FAQS,
  related: [
    {
      to: '/asignacion-familiar-uruguay',
      label: 'Asignación familiar: cuánto es y quién la cobra',
    },
    {
      to: '/uruguay-abraza-asignacion-unificada',
      label: 'Uruguay Abraza: la asignación que empieza en 2027',
    },
    { to: '/fecha-de-cobro-bps-uruguay', label: 'Fecha de cobro del BPS: cómo saber la tuya' },
    {
      to: '/becas-para-estudiar-uruguay',
      label: 'Becas para estudiar: Butiá, Fondo de Solidaridad y Bienestar',
    },
  ],
  lead: `En 2027 el bono suma a las escuelas y jardines públicos del quintil 4, además de los que ya cobraron. **No hay que anotarse**: se consulta con la cédula del niño. La ANEP todavía no anunció el monto ni el día. En 2026 fueron **${LAST_AMOUNT} por escolar** y se pagaron desde el 3 de marzo.`,
  after: [
    {
      type: 'note',
      tone: 'primary',
      icon: 'mdi-school-outline',
      label: 'Lo que decide es la escuela, no tu sueldo',
      text: 'La ANEP ordena sus centros en cinco grupos, del más vulnerable al menos: son los quintiles. Si la escuela entra, cobran todos sus alumnos, tengan o no asignación familiar.',
    },
  ],
  sections: [
    {
      id: 'me-toca',
      title: '¿Me toca en 2027?',
      intro: 'Buscá a qué centro va tu hijo.',
      blocks: [
        tableBlock(
          [
            { key: 'situation', title: 'Tu caso', prose: true },
            { key: 'answer', title: '¿Cobra en 2027?', prose: true },
          ],
          CASE_ROWS
        ),
      ],
      note: 'Es el plan que publicó la ANEP. La beca del liceo y de UTU está explicada en [becas para estudiar](/becas-para-estudiar-uruguay), y las fechas para anotarse, en [inscripciones 2027](/guias/inscripciones-utu-liceo-y-facultad-uruguay).',
    },
    {
      id: 'consultar',
      title: 'Cómo consultar si te corresponde',
      blocks: [{ type: 'steps', steps: CHECK_STEPS, headings: false }],
      note: `El buscador: [bono.anep.edu.uy](${SEARCH_URL}).`,
    },
    {
      id: 'cuando-se-paga',
      title: 'Cuándo y dónde se cobra',
      intro: 'En 2026 hubo dos formas de pago, según si el niño cobraba asignación.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Con asignación familiar:** el bono llega junto con la asignación, en el mismo lugar.',
            '**Sin asignación:** se retira con la cédula del niño en Abitab, Anda, Redpagos o los supermercados El Dorado.',
          ],
        },
        {
          type: 'text',
          text: 'Para 2027 falta el anuncio. Lo que ya tiene fecha es el inicio de clases en Inicial y Primaria, el **1.º de marzo**, y el cobro de las asignaciones de ese mes:',
        },
        tableBlock(
          [
            { key: 'how', title: 'Cómo cobrás la asignación', prose: true },
            { key: 'when', title: 'Marzo de 2027' },
          ],
          MARCH_ROWS
        ),
      ],
      note: 'Son las fechas de la asignación en marzo de 2027. Que el bono salga esos días es lo que pasó en 2026, no algo confirmado. Cómo saber tu día: [fecha de cobro del BPS](/fecha-de-cobro-bps-uruguay).',
    },
    {
      id: 'ano-por-ano',
      title: 'Cómo fue creciendo, año por año',
      blocks: [
        tableBlock(
          [
            { key: 'year', title: 'Año' },
            { key: 'schools', title: 'Escuelas' },
            { key: 'pupils', title: 'Escolares' },
            { key: 'amount', title: 'Por escolar' },
            { key: 'firstDay', title: 'Primer día' },
          ],
          EDITION_ROWS
        ),
      ],
      note: 'El primer día es el de quienes cobran asignación; en 2025 el resto empezó a cobrar el lunes siguiente.',
    },
    {
      id: 'estafas',
      title: 'Cuidado con los mensajes que piden anotarse',
      blocks: [
        {
          type: 'text',
          text: 'El bono no tiene formulario, así que un enlace para inscribirse no es de la ANEP ni del BPS. Las formas más comunes de engaño están en [estafas en Uruguay](/estafas-uruguay).',
        },
      ],
    },
  ],
}
