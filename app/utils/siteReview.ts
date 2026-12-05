/**
 * The detailed review of the site (/opinion-detallada): a link sent to someone whose comment was
 * vague ("demasiadas opciones", "no sigue lineamientos de UX", "el contraste no creo que pase") so
 * the comment comes back specific and testable — which filter is too much, how they would do it,
 * the steps that make a failure happen again, the element that is hard to read — with screenshots.
 *
 * Every question is described here once and checked against the same lists on the server
 * (utils/surveyAnswers.ts), so the stored rows (`sitereviews`) can be read without cleaning them.
 * The screenshots travel as data URLs and are validated by server/utils/reviewShots.ts.
 *
 * Spanish only, like the page. PURE: the page, the endpoint and the tests import it as is.
 */
import { renderEmail, type EmailBlock } from './emailTemplate'
import {
  isAnswered,
  oneLine,
  oneOf,
  sanitizeSurveyAnswers,
  surveyOptionLabel,
  type SurveyAnswers,
  type SurveyOption,
  type SurveyQuestion,
} from './surveyAnswers'

/** Where the link was shared. Anything else is stored as `otro`. */
export const SITE_REVIEW_SOURCES = ['whatsapp', 'correo', 'redes', 'otro'] as const
export type SiteReviewSource = (typeof SITE_REVIEW_SOURCES)[number]

/** Bumped when a question changes, so answers to different wordings are never pooled. */
export const SITE_REVIEW_VERSION = '2026-12'

export const SITE_REVIEW_TEXT_MAX = 1000
export const SITE_REVIEW_URL_MAX = 300

/** Screenshots: how many, and how big once the browser has shrunk them (the server's limit). */
export const SITE_REVIEW_SHOTS_MAX = 3
export const SITE_REVIEW_SHOT_MAX_BYTES = 1_500_000
/**
 * The size a stored screenshot may declare. The browser sends at most SITE_REVIEW_SHOT_LONG_SIDE;
 * a direct upload with a bigger canvas (a small file that opens as a gigantic picture) is refused.
 */
export const SITE_REVIEW_SHOT_MAX_SIDE = 4096
export const SITE_REVIEW_SHOT_MAX_PIXELS = 16_000_000
/** The file the person picks, before shrinking: a phone screenshot is 1–5 MB. */
export const SITE_REVIEW_ORIGINAL_MAX_BYTES = 10 * 1024 * 1024
/** Long side after shrinking: enough to read a label on a phone screenshot. */
export const SITE_REVIEW_SHOT_LONG_SIDE = 1600
export const SITE_REVIEW_SHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
/**
 * The request's hard cap: three screenshots at the cap (base64 grows 4/3) plus the texts. The
 * browser aims well under it; the server refuses anything bigger before parsing it.
 */
export const SITE_REVIEW_BODY_MAX_BYTES =
  Math.ceil((SITE_REVIEW_SHOTS_MAX * SITE_REVIEW_SHOT_MAX_BYTES * 4) / 3) + 500_000
/**
 * Screenshots the whole site stores in 24 hours. Honest screenshots weigh 100–400 KB once shrunk,
 * so this is hundreds a day; it only bounds what a bot rotating addresses could pile up.
 */
export const SITE_REVIEW_SHOT_DAILY_BYTES = 50_000_000
/** Days a screenshot is kept (TTL index on `sitereviewshots`). */
export const SITE_REVIEW_SHOT_DAYS = 180

/** The site's main sections, as the question "¿En qué página?" offers them. */
export const SITE_REVIEW_SECTIONS: SurveyOption[] = [
  { value: 'alquileres', label: 'Alquileres' },
  { value: 'portada', label: 'Cotizaciones o portada' },
  { value: 'autos', label: 'Autos usados' },
  { value: 'equipar', label: 'Equipar la casa' },
  { value: 'tarjetas', label: 'Tarjetas y descuentos' },
  { value: 'otra', label: 'Otra' },
]

/** The section a path belongs to, to prefill the question from `?pagina=`. */
const SECTION_PREFIXES: ReadonlyArray<[string, string]> = [
  ['/alquiler', 'alquileres'],
  ['/autos-usados-uruguay', 'autos'],
  ['/oportunidades-autos-usados-uruguay', 'autos'],
  ['/equipar-casa-uruguay', 'equipar'],
  ['/descuentos-con-tarjeta-uruguay', 'tarjetas'],
  ['/tarjetas', 'tarjetas'],
  ['/dolar-hoy', 'portada'],
  ['/cotizaciones', 'portada'],
]

/**
 * The filter groups of the rental directory's filter panel, by their on-screen names
 * (components/rentals/SearchFilters.vue, the Spanish strings of utils/rentalMessages.ts).
 */
const RENTAL_FILTER_GROUPS: SurveyOption[] = [
  { value: 'filtro-ubicacion', label: 'Filtro «Ubicación»' },
  { value: 'filtro-alquiler-pesos', label: 'Filtro «Alquiler en pesos»' },
  { value: 'filtro-que-buscas', label: 'Filtro «Qué buscás»' },
  { value: 'filtro-total-gastos', label: 'Filtro «Total mensual y gastos comunes»' },
  { value: 'filtro-caracteristicas', label: 'Filtro «Características»' },
  { value: 'filtro-condiciones', label: 'Filtro «Condiciones y garantías»' },
  { value: 'filtro-datos-barrio', label: 'Filtro «Datos del barrio»' },
  { value: 'filtro-portal', label: 'Filtro «Portal y disponibilidad»' },
  { value: 'filtro-salud', label: 'Filtro «Cerca de un centro de salud»' },
]

const text = (id: string, title: string, label: string, hint?: string): SurveyQuestion => ({
  id,
  kind: 'text',
  title,
  label,
  maxLength: SITE_REVIEW_TEXT_MAX,
  ...(hint ? { hint } : {}),
})

export interface SiteReviewSection {
  id: string
  title: string
  lead?: string
  questions: SurveyQuestion[]
}

/** The questions, in the order the page shows them, grouped as the page groups them. */
export const SITE_REVIEW_GROUPS: SiteReviewSection[] = [
  {
    id: 'donde',
    title: 'Dónde',
    lead: 'Para poder abrir lo mismo que viste vos.',
    questions: [
      {
        id: 'seccion',
        kind: 'single',
        title: '¿En qué parte del sitio?',
        options: SITE_REVIEW_SECTIONS,
        display: 'select',
        label: 'Sección',
      },
      {
        id: 'url',
        kind: 'text',
        title: '¿Qué página exactamente?',
        hint: 'Opcional. Pegá la dirección si la tenés a mano.',
        label: 'Dirección de la página',
        maxLength: SITE_REVIEW_URL_MAX,
        singleLine: true,
        inputMode: 'url',
      },
      {
        id: 'dispositivo',
        kind: 'single',
        title: '¿Desde qué aparato?',
        options: [
          { value: 'android', label: 'Celular Android' },
          { value: 'iphone', label: 'iPhone' },
          { value: 'tablet', label: 'Tablet' },
          { value: 'computadora', label: 'Computadora' },
        ],
      },
      {
        id: 'navegador',
        kind: 'single',
        title: '¿Con qué navegador?',
        options: [
          { value: 'chrome', label: 'Chrome' },
          { value: 'safari', label: 'Safari' },
          { value: 'brave', label: 'Brave' },
          { value: 'firefox', label: 'Firefox' },
          { value: 'samsung', label: 'Samsung Internet' },
          { value: 'edge', label: 'Edge' },
          { value: 'otro', label: 'Otro' },
        ],
        display: 'select',
        label: 'Navegador',
      },
    ],
  },
  {
    id: 'sobra',
    title: 'Lo que sobra',
    questions: [
      {
        id: 'sobra',
        kind: 'multi',
        title: '¿Qué te resultó excesivo o te distrajo?',
        hint: 'Marcá todo lo que aplique.',
        options: [
          ...RENTAL_FILTER_GROUPS,
          { value: 'menu-seccion', label: 'El menú «En esta sección» (la lista de páginas)' },
          { value: 'cookies', label: 'El aviso de cookies' },
          { value: 'anuncios', label: 'Los anuncios' },
          { value: 'encabezado', label: 'Los botones del encabezado' },
          { value: 'tarjeta-aviso', label: 'Los datos en cada tarjeta de aviso' },
          { value: 'textos-largos', label: 'Textos largos' },
          { value: 'otro', label: 'Otra cosa' },
        ],
      },
      text(
        'sobra_como',
        '¿Qué sacarías, juntarías o esconderías? ¿Cómo lo harías vos?',
        'Cómo lo harías',
        'Por ejemplo: «juntaría los filtros de precio en uno solo» o «el menú lo pondría al final».'
      ),
    ],
  },
  {
    id: 'falto',
    title: 'Lo que faltó o confundió',
    questions: [
      text(
        'falto',
        '¿Qué buscaste y no encontraste, o qué no se entendía?',
        'Lo que faltó o confundió'
      ),
    ],
  },
  {
    id: 'fallo',
    title: 'Algo que falló',
    lead: 'Si algo no anduvo, con los pasos lo podemos repetir y arreglar.',
    questions: [
      {
        id: 'fallo',
        kind: 'multi',
        title: '¿Qué falló?',
        hint: 'Marcá todo lo que aplique.',
        options: [
          { value: 'login-google', label: 'Iniciar sesión con Google' },
          { value: 'login-correo', label: 'Iniciar sesión con correo' },
          { value: 'filtros', label: 'Los filtros no aplican' },
          { value: 'mapa', label: 'El mapa' },
          { value: 'lento', label: 'Carga lenta' },
          { value: 'celular', label: 'Se ve mal en el celular' },
          { value: 'legibilidad', label: 'Texto difícil de leer (contraste o tamaño)' },
          { value: 'otro', label: 'Otra cosa' },
        ],
      },
      text(
        'pasos',
        'Pasos para que nos pase a nosotros',
        'Los pasos, en orden',
        'Por ejemplo: 1. Abrí Alquileres. 2. Toqué «Filtros». 3. Elegí Pocitos y apliqué.'
      ),
      text('esperaba', 'Qué esperabas que pasara', 'Lo que esperabas'),
      text('paso', 'Qué pasó', 'Lo que pasó', 'Si apareció un mensaje de error, copialo tal cual.'),
    ],
  },
  {
    id: 'accesibilidad',
    title: 'Accesibilidad',
    questions: [
      text(
        'accesibilidad',
        '¿Algún elemento te costó leer o usar (lector de pantalla, teclado, zoom)? ¿Cuál y dónde?',
        'El elemento y dónde está'
      ),
    ],
  },
  {
    id: 'prioridad',
    title: 'Prioridad',
    questions: [
      text('una_cosa', 'Si pudieras cambiar UNA sola cosa, ¿cuál sería?', 'La única cosa'),
      {
        id: 'facilidad',
        kind: 'scale',
        title: '¿Qué tan fácil te resultó encontrar lo que buscabas?',
        min: 1,
        max: 5,
        minLabel: 'Muy difícil',
        maxLabel: 'Muy fácil',
      },
    ],
  },
]

export const SITE_REVIEW_QUESTIONS: SurveyQuestion[] = SITE_REVIEW_GROUPS.flatMap(
  group => group.questions
)

/** "Dónde" only locates the rest: on its own it says nothing that can be acted on. */
const LOCATING = new Set(['seccion', 'url', 'dispositivo', 'navegador'])

/** The questions that say something (all but "Dónde"): the page counts these. */
export const SITE_REVIEW_CONTENT_QUESTIONS: SurveyQuestion[] = SITE_REVIEW_QUESTIONS.filter(
  question => !LOCATING.has(question.id)
)

/**
 * Whether a review says something: an answer outside "Dónde" or a screenshot. The page enables
 * "Enviar" with it and the server refuses a review without it.
 */
export function siteReviewHasContent(answers: Record<string, unknown>, shots: number): boolean {
  return (
    shots > 0 || SITE_REVIEW_CONTENT_QUESTIONS.some(question => isAnswered(answers[question.id]))
  )
}

/** Answers that make the person's device worth recording (the user agent), as site-feedback does. */
const TECHNICAL = new Set(['fallo', 'pasos', 'paso', 'accesibilidad'])

export function siteReviewSource(value: unknown): SiteReviewSource {
  return (oneOf(value, SITE_REVIEW_SOURCES) as SiteReviewSource | null) ?? 'otro'
}

/** A same-site path from `?pagina=`, or '' (an outside address is never prefilled). */
export function siteReviewPagePath(value: unknown): string {
  const raw = oneLine(value, SITE_REVIEW_URL_MAX)
  const path = raw.replace(/^https?:\/\/(?:www\.)?cambio-uruguay\.com(?=\/|$)/i, '') || ''
  return /^\/(?!\/)[^\s<>"'\\]*$/.test(path) ? path : ''
}

/** The section of a path, for `?pagina=`: unknown paths are `otra`, no path is no answer. */
export function siteReviewSectionFor(path: string): string | null {
  if (!path) return null
  const bare = path.replace(/^\/[a-z]{2}(?:-[a-z]{2,4})?(?=\/|$)/i, '') || '/'
  if (bare === '/' || bare.startsWith('/?')) return 'portada'
  const hit = SECTION_PREFIXES.find(([prefix]) => bare.startsWith(prefix))
  return hit ? hit[1] : 'otra'
}

export function isSiteReviewEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]{2,}$/.test(value)
}

export interface SiteReviewInput {
  source?: unknown
  answers?: unknown
  email?: unknown
  contactOk?: unknown
}

export interface SiteReviewRecord {
  source: SiteReviewSource
  surveyVersion: string
  section: string | null
  page: string | null
  device: string | null
  browser: string | null
  /** The closed-list answers (what was too much, what failed, the 1–5 scale). */
  answers: SurveyAnswers
  /** The written answers, by question id. */
  texts: Record<string, string>
  email: string | null
  /** May we write back with more questions? Only meaningful with an address. */
  contactOk: boolean
  /** Whether the answer is about something that broke: then the user agent is worth keeping. */
  technical: boolean
}

/**
 * A review as it may be stored, or the reason it may not. Nothing outside the closed lists is kept,
 * every text is bounded, and a review that says nothing (only where it happened, no screenshot) is
 * refused: `shots` is how many screenshots passed validation, since a screenshot alone is an answer.
 */
export function sanitizeSiteReview(
  input: SiteReviewInput,
  shots = 0
): { record: SiteReviewRecord } | { error: 'empty' | 'email' } {
  const all = sanitizeSurveyAnswers(SITE_REVIEW_QUESTIONS, input?.answers)
  const rawEmail = oneLine(input?.email, 254).toLowerCase()
  if (rawEmail && !isSiteReviewEmail(rawEmail)) return { error: 'email' }

  const answers: SurveyAnswers = {}
  const texts: Record<string, string> = {}
  for (const question of SITE_REVIEW_QUESTIONS) {
    const value = all[question.id]
    if (value === undefined || LOCATING.has(question.id)) continue
    if (question.kind === 'text') texts[question.id] = String(value)
    else answers[question.id] = value
  }
  if (!siteReviewHasContent(all, shots)) return { error: 'empty' }

  const page = typeof all.url === 'string' ? all.url : null
  return {
    record: {
      source: siteReviewSource(input?.source),
      surveyVersion: SITE_REVIEW_VERSION,
      section: typeof all.seccion === 'string' ? all.seccion : null,
      page,
      device: typeof all.dispositivo === 'string' ? all.dispositivo : null,
      browser: typeof all.navegador === 'string' ? all.navegador : null,
      answers,
      texts,
      email: rawEmail || null,
      contactOk: !!rawEmail && input?.contactOk === true,
      technical: [...TECHNICAL].some(id => isAnswered(all[id])),
    },
  }
}

/** What the page tells the person when sending failed, and which screenshot it was about. */
export interface SiteReviewFailure {
  message: string
  /** Index of the screenshot the server refused, when it named one the person still has. */
  shot?: number
}

const SHOT_REFUSED: Record<string, string> = {
  count: `hay más de ${SITE_REVIEW_SHOTS_MAX} capturas.`,
  size: 'pesa demasiado o es demasiado grande.',
  type: 'no es una imagen PNG, JPG o WebP.',
  format: 'no se pudo leer como imagen.',
  corrupt: 'no se pudo leer como imagen.',
}

/** Nothing outside "Dónde" was answered and no screenshot: what the page says instead of sending. */
export const SITE_REVIEW_EMPTY_MESSAGE =
  'Contanos algo más allá de dónde pasó: una respuesta de «Lo que sobra» en adelante o una captura.'

/**
 * The message for a failed send, read from what server/api/site-review/index.post.ts answers:
 * `shot:<reason>:<index>` names a screenshot, `bot-check:*` the proof of work, `Invalid review:
 * <reason>` the answers, and 413/429/503 the request itself. PURE: the page passes the status, the
 * reasons (utils/proofOfWork.ts requestErrorReasons) and the names of its screenshots.
 */
export function siteReviewFailure(input: {
  status?: number
  reasons: readonly string[]
  shotNames: readonly string[]
}): SiteReviewFailure {
  const { status, reasons, shotNames } = input
  const shot = reasons.map(reason => /^shot:([a-z]+):(\d+)$/.exec(reason)).find(Boolean)
  if (shot) {
    const index = Number(shot[2])
    const name = shotNames[index]
    return {
      message: `${name ? `La captura «${name}»` : 'Una captura'}: ${
        SHOT_REFUSED[shot[1]!] ?? 'no se pudo usar.'
      } Quitala y probá de nuevo.`,
      ...(name ? { shot: index } : {}),
    }
  }
  if (reasons.some(reason => reason.startsWith('bot-check')))
    return {
      message: 'No pudimos comprobar que no sos un robot. Esperá unos segundos y probá de nuevo.',
    }
  if (status === 413)
    return { message: 'Las capturas pesan demasiado juntas. Quitá una y probá de nuevo.' }
  if (status === 429)
    return { message: 'Mandaste varias seguidas. Esperá un minuto y probá de nuevo.' }
  if (status === 503)
    return { message: 'Hay mucha gente enviando a la vez. Probá de nuevo en un minuto.' }
  if (reasons.some(reason => reason.endsWith(': empty')))
    return { message: SITE_REVIEW_EMPTY_MESSAGE }
  if (reasons.some(reason => reason.endsWith(': email'))) return { message: 'Revisá el correo.' }
  return { message: 'No pudimos enviarlo. Probá de nuevo en un momento.' }
}

const SOURCE_LABEL: Record<SiteReviewSource, string> = {
  whatsapp: 'WhatsApp',
  correo: 'Correo',
  redes: 'Redes',
  otro: 'Otro',
}

const questionById = new Map(SITE_REVIEW_QUESTIONS.map(question => [question.id, question]))

const labelOf = (id: string, value: string | null): string => {
  const question = questionById.get(id)
  if (!value || !question || (question.kind !== 'single' && question.kind !== 'multi'))
    return value ?? '—'
  return surveyOptionLabel(question.options, value)
}

/** The email the owner gets for each review: every answer in the page's order, screenshots attached. */
export function siteReviewEmail(
  record: SiteReviewRecord,
  opts: { at?: Date; shots?: number; userAgent?: string | null }
): { subject: string; text: string; html: string } {
  const lead =
    record.texts.una_cosa || record.texts.paso || record.texts.sobra_como || record.texts.falto
  const where = labelOf('seccion', record.section)
  const subject = `[Cambio Uruguay] Opinión detallada (${where}): ${
    (lead ?? '').split('\n')[0]?.slice(0, 60) || 'sin texto'
  }`.replace(/[\r\n]+/g, ' ')

  const blocks: EmailBlock[] = []
  for (const group of SITE_REVIEW_GROUPS) {
    const lines: EmailBlock[] = []
    for (const question of group.questions) {
      if (LOCATING.has(question.id)) continue
      if (question.kind === 'text') {
        const value = record.texts[question.id]
        if (value)
          lines.push(
            { type: 'paragraph', content: { text: question.title, strong: true } },
            { type: 'paragraph', content: value, preserveLines: true }
          )
      } else {
        const value = record.answers[question.id]
        if (value === undefined) continue
        const shown = Array.isArray(value)
          ? value.map(item => labelOf(question.id, item)).join(' · ')
          : question.kind === 'scale'
            ? `${value} de ${question.max} (${question.minLabel} → ${question.maxLabel})`
            : labelOf(question.id, String(value))
        lines.push(
          { type: 'paragraph', content: { text: question.title, strong: true } },
          { type: 'paragraph', content: shown }
        )
      }
    }
    if (lines.length) blocks.push({ type: 'heading', text: group.title }, ...lines)
  }
  const facts: Array<[string, string]> = [
    ['Llegó desde', SOURCE_LABEL[record.source]],
    ['Sección', where],
    ['Página', record.page ?? '—'],
    ['Aparato', labelOf('dispositivo', record.device)],
    ['Navegador', labelOf('navegador', record.browser)],
    ['Capturas', String(opts.shots ?? 0)],
    [
      'Correo para responder',
      record.email
        ? `${record.email}${record.contactOk ? ' (acepta más preguntas)' : ''}`
        : '— (no dejó correo)',
    ],
    ['Fecha', (opts.at ?? new Date()).toISOString()],
  ]
  if (opts.userAgent) facts.push(['Navegador (técnico)', opts.userAgent.slice(0, 300)])
  blocks.push({ type: 'facts', rows: facts })

  const { html, text: plain } = renderEmail({
    lang: 'es',
    preheader: (lead ?? '').replace(/\s+/g, ' ').trim().slice(0, 140) || 'Opinión detallada',
    title: 'Opinión detallada del sitio',
    blocks,
    footer: {
      reason: 'Te llega porque alguien respondió /opinion-detallada en cambio-uruguay.com.',
    },
  })
  return { subject, text: plain, html }
}
