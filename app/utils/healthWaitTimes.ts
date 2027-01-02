// Content of `/tiempos-de-espera-mutualista-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// The site said that a breach of the waiting times lets you leave your provider, and never said what
// the times were. Decreto 44/026 sets one per kind of appointment, study and surgery. Here are those
// limits, the sum that says whether two dates break one, and the text of the complaint.
//
// Nothing the reader types leaves the browser: the kind of appointment is health data.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { calendarioDe, diaDeLaSemana, sumarDias } from './feriadosAnuales'
import { formatIssueDate } from './newsletterIssue'
import type { PageSource } from './pageSeo'

/** Day every figure below was read from its source. */
export const HEALTH_WAIT_TIMES_VERIFIED_AT = '2027-01-01'

/** Published 5/3/2026, in force 60 days later (art. 21). Before that the limits were other ones. */
export const WAIT_DECREE_IN_FORCE = '2026-05-04'

/** Art. 13: its three studies go from 90 to 60 days «a partir de diciembre de 2027». */
const SHORTER_STUDIES_FROM = '2027-12-01'

const DECREE_URL = 'https://www.impo.com.uy/bases/decretos/44-2026'
const COMPLAINTS_URL = 'https://www.impo.com.uy/bases/decretos/192-2019'
const COMPLAINTS_PDF = 'https://medios.presidencia.gub.uy/legal/2019/decretos/06/msp_75.pdf'
const MSP_URL = 'https://www.gub.uy/tramites/sistema-unico-denuncias-instituciones-salud'
const BPS_URL =
  'https://www.bps.gub.uy/20520/cambio-de-prestador-de-salud-por-incumplimiento-de-los-tiempos-de-espera.html'

// ---------------------------------------------------------------------------
// The limits
// ---------------------------------------------------------------------------

export type WaitUnit = 'habiles' | 'corridos'
export type WaitKind = 'consulta' | 'estudio' | 'cirugia'

export interface WaitRule {
  readonly id: string
  readonly kind: WaitKind
  /** What the reader asked for, as they would say it. */
  readonly label: string
  /** The same inside the complaint: «pedí …». */
  readonly asked: string
  readonly days: number
  readonly unit: WaitUnit
  /** The limit as the decree writes it. */
  readonly limit: string
  readonly article: number
  /** What has to be true for this limit to apply. */
  readonly condition?: string
}

export const WAIT_RULES: readonly WaitRule[] = [
  {
    id: 'primer-nivel',
    kind: 'consulta',
    label: 'Médico general, pediatra o ginecólogo: el primero que haya',
    asked: 'una consulta de medicina general, pediatría o ginecología',
    days: 1,
    unit: 'habiles',
    limit: '24 horas hábiles',
    article: 5,
    condition: 'Los controles de niños y de embarazo tienen su propio calendario.',
  },
  {
    id: 'medico-tratante',
    kind: 'consulta',
    label: 'Tu médico general, de familia o pediatra de siempre',
    asked: 'una consulta con mi médico tratante',
    days: 30,
    unit: 'corridos',
    limit: '30 días corridos',
    article: 6,
    condition:
      'Vale mientras ese médico siga atendiendo. Con el primero que haya, son 24 horas hábiles.',
  },
  {
    id: 'ginecologo-tratante',
    kind: 'consulta',
    label: 'Tu ginecólogo de siempre',
    asked: 'una consulta con mi ginecólogo tratante',
    days: 90,
    unit: 'corridos',
    limit: '90 días corridos',
    article: 6,
    condition:
      'Vale mientras ese médico siga atendiendo. Con el primero que haya, son 24 horas hábiles.',
  },
  {
    id: 'especialista',
    kind: 'consulta',
    label: 'Otro especialista: el primero que haya',
    asked: 'una consulta con un especialista',
    days: 30,
    unit: 'corridos',
    limit: '30 días corridos',
    article: 8,
    condition: 'Vale si te derivó un médico o si ya estás en seguimiento.',
  },
  {
    id: 'especialista-tratante',
    kind: 'consulta',
    label: 'Tu especialista de siempre',
    asked: 'una consulta con mi especialista tratante',
    days: 90,
    unit: 'corridos',
    limit: '90 días corridos',
    article: 8,
    condition:
      'Es para quien sigue una enfermedad crónica, oncológica o un tratamiento psiquiátrico.',
  },
  {
    id: 'consulta-priorizada',
    kind: 'consulta',
    label: 'Especialista, con consulta priorizada',
    asked: 'una consulta priorizada con un especialista',
    days: 10,
    unit: 'habiles',
    limit: '10 días hábiles',
    article: 9,
    condition:
      'Sólo en las especialidades que define el Ministerio. Preguntá en tu mutualista si la tuya entra.',
  },
  {
    id: 'cirujano',
    kind: 'consulta',
    label: 'Consulta con cirugía general',
    asked: 'una consulta con cirugía general',
    days: 2,
    unit: 'habiles',
    limit: '48 horas hábiles',
    article: 7,
  },
  {
    id: 'tomografia',
    kind: 'estudio',
    label: 'Tomografía',
    asked: 'una tomografía',
    days: 60,
    unit: 'corridos',
    limit: '60 días corridos',
    article: 12,
  },
  {
    id: 'resonancia',
    kind: 'estudio',
    label: 'Resonancia, ecocardiograma o endoscopía digestiva',
    asked: 'un estudio (resonancia, ecocardiograma o endoscopía digestiva)',
    days: 90,
    unit: 'corridos',
    limit: '90 días corridos',
    article: 13,
    condition: 'Desde diciembre de 2027 son 60 días.',
  },
  {
    id: 'estudio-priorizado',
    kind: 'estudio',
    label: 'Tomografía, resonancia o endoscopía priorizada',
    asked: 'un estudio priorizado (tomografía, resonancia o endoscopía digestiva)',
    days: 30,
    unit: 'corridos',
    limit: '30 días corridos',
    article: 14,
    condition: 'La orden tiene que decir que es prioritario.',
  },
  {
    id: 'cirugia-oncologica',
    kind: 'cirugia',
    label: 'Cirugía por cáncer',
    asked: 'una cirugía oncológica',
    days: 30,
    unit: 'corridos',
    limit: '30 días corridos',
    article: 10,
    condition: 'Se cuenta desde el día en que te la indicaron.',
  },
  {
    id: 'otra-cirugia',
    kind: 'cirugia',
    label: 'Otra cirugía que no es urgente',
    asked: 'una cirugía coordinada',
    // «En un plazo inferior a 180 días»: the last day that complies is 179.
    days: 179,
    unit: 'corridos',
    limit: 'Menos de 180 días corridos',
    article: 11,
    condition: 'Se cuenta desde el día en que el especialista te la indicó.',
  },
]

export const waitRuleById = (id: string): WaitRule => {
  const rule = WAIT_RULES.find(r => r.id === id)
  if (!rule) throw new Error(`Unknown waiting time: ${id}`)
  return rule
}

/** The limit in force for a request made that day: three studies shorten in December 2027. */
function limitFor(rule: WaitRule, requested: string): Pick<WaitRule, 'days' | 'limit'> {
  return rule.id === 'resonancia' && requested >= SHORTER_STUDIES_FROM
    ? { days: 60, limit: '60 días corridos' }
    : rule
}

// ---------------------------------------------------------------------------
// The sum
// ---------------------------------------------------------------------------

/** Art. 4: a working day is not a Saturday, a Sunday or a holiday, paid or not. */
export function isWorkingDay(iso: string): boolean {
  const weekday = diaDeLaSemana(iso)
  if (weekday === 0 || weekday === 6) return false
  return !calendarioDe(Number(iso.slice(0, 4))).some(f => f.observado === iso)
}

/**
 * The last day that still complies. The day of the request is day zero, 24 working hours are one
 * working day, a last day that is not a working one moves to the next (art. 4), and working days
 * asked for on a weekend or a holiday start on the next working one. Each of them favours the
 * provider, so the page does not call late a date the provider could defend.
 */
export function waitDeadline(rule: WaitRule, requested: string): string {
  const { days } = limitFor(rule, requested)
  let day = requested
  if (rule.unit === 'habiles') {
    while (!isWorkingDay(day)) day = sumarDias(day, 1)
    for (let left = days; left > 0;) {
      day = sumarDias(day, 1)
      if (isWorkingDay(day)) left--
    }
  } else {
    day = sumarDias(day, days)
    while (!isWorkingDay(day)) day = sumarDias(day, 1)
  }
  return day
}

const DAY_MS = 86_400_000
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)

export interface WaitInput {
  readonly rule: WaitRule
  /** Day of the request, or of the surgeon's indication. */
  readonly requested: string
  /** Day they gave, or null while there is none. */
  readonly given: string | null
  /** Today in Montevideo. */
  readonly today: string
}

export type WaitProblem = 'requested-in-future' | 'given-before-request' | 'before-decree'

export interface WaitResult {
  /** `late` and `overdue` are breaches: with a date given, and still without one. */
  readonly status: 'late' | 'overdue' | 'on-time' | 'waiting'
  readonly deadline: string
  /** The deadline is already behind: a date given too late can be known while it still runs. */
  readonly expired: boolean
  /** From the request to the date given, or to today. */
  readonly waited: number
  /** Days past the deadline; zero when it complies. */
  readonly overBy: number
  readonly limit: string
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** What is wrong with the dates, or null. An unfinished date is not a problem yet. */
export function waitProblem({ requested, given, today }: WaitInput): WaitProblem | null {
  if (!ISO_DAY.test(requested)) return null
  if (requested > today) return 'requested-in-future'
  if (given && ISO_DAY.test(given) && given < requested) return 'given-before-request'
  return requested < WAIT_DECREE_IN_FORCE ? 'before-decree' : null
}

export function checkWait(input: WaitInput): WaitResult | null {
  const { rule, requested, given, today } = input
  if (!ISO_DAY.test(requested) || (given !== null && !ISO_DAY.test(given))) return null
  if (waitProblem(input)) return null
  const deadline = waitDeadline(rule, requested)
  const end = given ?? today
  const breached = end > deadline
  return {
    status: given ? (breached ? 'late' : 'on-time') : breached ? 'overdue' : 'waiting',
    deadline,
    expired: today > deadline,
    waited: daysBetween(requested, end),
    overBy: breached ? daysBetween(deadline, end) : 0,
    limit: limitFor(rule, requested).limit,
  }
}

// ---------------------------------------------------------------------------
// The complaint
// ---------------------------------------------------------------------------

/**
 * The text for the provider's user office. Between brackets goes what this page does not ask for:
 * who the person is. It carries what art. 14 of the complaints procedure requires (provider, person,
 * facts, request and signature) and quotes the answer time of its art. 20, literal B.
 */
export function waitComplaint(
  { rule, requested, given }: Pick<WaitInput, 'rule' | 'requested' | 'given'>,
  result: WaitResult
): string {
  const asked =
    rule.kind === 'cirugia'
      ? `El ${formatIssueDate(requested)} me indicaron ${rule.asked}.`
      : `El ${formatIssueDate(requested)} pedí ${rule.asked}.`
  const date = given
    ? `Me dieron fecha para el ${formatIssueDate(given)}, ${result.waited} días después.`
    : 'Todavía no me dieron fecha.'
  return [
    'A la Oficina de Atención al Usuario de [nombre de la mutualista o ASSE, y sede]:',
    'Soy [nombre y apellido], cédula [número]. Mi domicilio es [dirección]. Mi teléfono y correo son [teléfono y correo].',
    `${asked} ${date}`,
    `El artículo ${rule.article} del Decreto 44/026 fija este máximo: ${result.limit.toLowerCase()}. El plazo ${result.expired ? 'venció' : 'vence'} el ${formatIssueDate(result.deadline)}.`,
    [
      'Pido:',
      '1. Una fecha cuanto antes. Si no tienen lugar, que resuelvan la atención dentro o fuera del departamento (artículo 18 del mismo decreto).',
      '2. Un comprobante con el día en que pedí y la fecha que me dieron.',
      '3. La respuesta por escrito en 10 días corridos (Decreto 192/019, artículo 20, literal B del procedimiento).',
    ].join('\n'),
    'Adjunto: [captura, mensaje o constancia de la fecha].',
    'Firma: [firma y aclaración]\nFecha: [día en que lo presentás]',
  ].join('\n\n')
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

/** The four limits most people come for; the twelve go in the table below. */
export const WAIT_TILES = [
  {
    key: 'consulta',
    title: 'Médico general, pediatra o ginecólogo',
    photo: '/img/grabados/salud/consulta.webp',
    alt: 'Grabado de un escritorio con un estetoscopio y un reloj',
    value: '24 horas hábiles',
    note: 'Con el primero que haya',
  },
  {
    key: 'especialista',
    title: 'Otros especialistas',
    photo: '/img/grabados/salud/especialista.webp',
    alt: 'Grabado de un modelo de corazón junto a un otoscopio y una lupa',
    value: '30 días corridos',
    note: '90 con tu especialista de siempre',
  },
  {
    key: 'estudio',
    title: 'Resonancia o endoscopía',
    photo: '/img/grabados/salud/estudio.webp',
    alt: 'Grabado de un resonador',
    value: '90 días corridos',
    note: 'Tomografía, 60',
  },
  {
    key: 'cirugia',
    title: 'Cirugía coordinada',
    photo: '/img/grabados/salud/cirugia.webp',
    alt: 'Grabado de una lámpara sobre una mesa de operaciones',
    value: 'Menos de 180 días',
    note: 'Por cáncer, 30',
  },
] as const

export const WAIT_TABLE_HEADERS = [
  { key: 'label', title: 'Qué pediste' },
  { key: 'limit', title: 'Máximo' },
  { key: 'article', title: 'Artículo' },
  { key: 'condition', title: 'Ojo con esto', prose: true },
] as const

export const WAIT_STEPS = [
  {
    title: 'Guardá la prueba',
    text: 'Pedí un comprobante con dos datos: el día en que pediste y la fecha que te dieron. Sirve una captura de la app o el mensaje.',
  },
  {
    title: 'Reclamá en tu mutualista o en ASSE',
    text: 'Presentá el texto en la Oficina de Atención al Usuario y quedate con la constancia. Tienen 10 días corridos para resolver.',
  },
  {
    title: 'Si no contestan o no te sirve, andá al Ministerio',
    text: 'El reclamo es gratis: por internet con tu usuario gub.uy, por correo a atencionalusuario@msp.gub.uy o al 1934, internos 5023 y 5026.',
  },
  {
    title: 'O pedí cambiar de mutualista',
    text: 'El BPS tiene un trámite para este caso. Pide cédula, declaración jurada, una carta firmada y el comprobante con las dos fechas. Si es una cirugía, también copia de la historia clínica con la indicación.',
  },
] as const

export const WAIT_EXCLUDED = [
  'Lo urgente: eso se atiende en el momento.',
  'Los estudios de control para gente sin síntomas (tamizaje).',
  'Los controles de niños y de embarazo, que siguen su propio calendario.',
  'Los estudios que el decreto no nombra, como una radiografía o un análisis de sangre.',
] as const

export const HEALTH_WAIT_TIMES_SOURCES: readonly PageSource[] = [
  { label: 'Decreto 44/026 — plazos máximos de espera', url: DECREE_URL, publisher: 'IMPO' },
  {
    label: 'Decreto 192/019 — cómo se tramita un reclamo en salud',
    url: COMPLAINTS_URL,
    publisher: 'IMPO',
  },
  {
    label: 'Decreto 192/019, texto del procedimiento (arts. 13, 14, 20, 23 y 24)',
    url: COMPLAINTS_PDF,
    publisher: 'Presidencia',
  },
  {
    label: 'Sistema único de denuncias a instituciones de salud',
    url: MSP_URL,
    publisher: 'Ministerio de Salud Pública',
  },
  {
    label: 'Cambio de prestador por incumplimiento de los tiempos de espera',
    url: BPS_URL,
    publisher: 'BPS',
  },
]

export const HEALTH_WAIT_TIMES_FAQS: readonly FaqItem[] = [
  {
    id: 'especialista',
    question: '¿Cuánto puede demorar un especialista?',
    answer:
      'Hasta 30 días corridos, con el primero que haya en esa especialidad.\nSi pedís con tu especialista de siempre, hasta 90 días.\nVale si te derivó un médico o si ya estás en seguimiento (artículo 8).',
  },
  {
    id: 'asse',
    question: '¿También vale para ASSE?',
    answer:
      'Sí. El decreto obliga a ASSE, a las mutualistas, a los seguros integrales y a las sanidades Militar y Policial.',
  },
  {
    id: 'dias-habiles',
    question: '¿Cómo se cuentan los días?',
    answer:
      'Los días corridos cuentan sábados, domingos y feriados. Los hábiles, no. El decreto dice cuál usar en cada caso. Si el último día cae en feriado o fin de semana, pasa al siguiente hábil.',
  },
  {
    id: 'decreto-viejo',
    question: '¿El Decreto 359/007 sigue vigente?',
    answer:
      'No. El Decreto 44/026 lo derogó y rige desde mayo de 2026. La página del trámite del BPS todavía nombra el viejo: en el reclamo citá el nuevo.',
  },
  {
    id: 'respuesta',
    question: '¿Cuánto tienen para contestar el reclamo?',
    answer:
      'Diez días corridos, cuando el reclamo es por dificultad de acceso o porque no cumplieron. Si no contestan, podés ir al Ministerio de Salud Pública.',
  },
  {
    id: 'lejos',
    question: '¿Me pueden mandar a otro departamento?',
    answer:
      'La consulta tiene que ser en el departamento de la sede principal de tu prestador. Si ahí no tienen cómo, deben resolverla igual en plazo, dentro o fuera del departamento (artículo 18).',
  },
]

export const HEALTH_WAIT_TIMES_PAGE: ContentPageMeta = {
  path: '/tiempos-de-espera-mutualista-uruguay',
  title: 'Tiempos de espera en mutualistas: plazos',
  description:
    'Cuánto puede tardar tu mutualista o ASSE en darte consulta, estudio o cirugía. Poné las dos fechas, mirá si se pasó y copiá el reclamo.',
  h1: '¿Tu mutualista se pasó del plazo para atenderte?',
  crumb: 'Tiempos de espera en salud',
  eyebrow: 'SALUD',
  icon: 'mdi-clock-alert-outline',
  lead: 'Hay un máximo de días para cada consulta, estudio y cirugía, en mutualistas y en ASSE. Poné las fechas: te decimos si se pasaron y te damos el reclamo escrito.',
  verifiedAt: HEALTH_WAIT_TIMES_VERIFIED_AT,
  card: {
    title: '¿Tu mutualista se pasó del plazo?',
    subtitle: 'Poné las dos fechas y copiá el reclamo',
    tag: 'SALUD',
  },
  keywords: [
    'tiempos de espera mutualista',
    'decreto 44/026',
    'plazo maximo especialista',
    'reclamo mutualista demora',
    'reclamo asse',
  ],
  sources: HEALTH_WAIT_TIMES_SOURCES,
  faqs: HEALTH_WAIT_TIMES_FAQS,
  related: [
    {
      to: '/cambiar-de-mutualista-uruguay',
      label: 'Cambiar de mutualista',
      note: 'Cuándo te toca y qué salidas hay fuera de fecha.',
    },
    {
      to: '/tickets-mutualistas-uruguay',
      label: 'Tickets y órdenes',
      note: 'Lo que cobra cada mutualista.',
    },
    {
      to: '/a-quien-le-reclamo-uruguay',
      label: 'A quién le reclamo',
      note: 'El organismo que toma cada reclamo.',
    },
  ],
}
