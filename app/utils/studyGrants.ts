// Content of `/becas-para-estudiar-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// El sitio decía quién paga el Fondo de Solidaridad y no quién cobra su beca, ni cuáles se pueden juntar.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { SourceDiscrepancy } from './sourceDiscrepancy'

/** Day every figure below was read from its source. */
export const STUDY_GRANTS_VERIFIED_AT = '2026-12-23'

const BUTIA_CALL_URL =
  'https://www.dges.edu.uy/comunicacion/noticias/se-lanzo-edicion-2027-becas-butia-mas-cupos-nuevos-criterios-acceso'
const BUTIA_GUIDE_URL =
  'https://www.gub.uy/ministerio-educacion-cultura/comunicacion/publicaciones/guia-del-usuario-beca-butia/guia-del-usuario-beca-butia/requisitos-beca'

export const STUDY_GRANTS_SOURCES: readonly PageSource[] = [
  {
    label: 'Abren las postulaciones a becas 2027',
    url: 'https://becas.fondodesolidaridad.edu.uy/abren-las-postulaciones-a-becas-2027/',
    publisher: 'Fondo de Solidaridad',
  },
  {
    label: 'Criterios para la solicitud y el estudio de becas 2027: topes de ingreso y bienes',
    url: 'https://becas.fondodesolidaridad.edu.uy/wp-content/uploads/2026/10/CRITERIOS_BECAS_VIGENTE_2027.pdf',
    publisher: 'Fondo de Solidaridad',
  },
  {
    label: 'Beneficiarios: edades, categorías y estudio de la solicitud',
    url: 'https://becas.fondodesolidaridad.edu.uy/beneficiarios/',
    publisher: 'Fondo de Solidaridad',
  },
  {
    label: 'Preguntas frecuentes: otras becas, escolaridad y documentos',
    url: 'https://becas.fondodesolidaridad.edu.uy/preguntas-frecuentes/',
    publisher: 'Fondo de Solidaridad',
  },
  {
    label: 'Info becarios: cantidad de pagos y forma de cobro',
    url: 'https://becas.fondodesolidaridad.edu.uy/info-becarios/',
    publisher: 'Fondo de Solidaridad',
  },
  {
    label: 'Programa Becas: tipos de beca y fechas 2027',
    url: 'https://bienestar.udelar.edu.uy/programa-becas/',
    publisher: 'Bienestar Universitario, Udelar',
  },
  {
    label: 'Beca de apoyo económico',
    url: 'https://bienestar.udelar.edu.uy/2026/09/16/beca-de-apoyo-economico/',
    publisher: 'Bienestar Universitario, Udelar',
  },
  {
    label: 'Lanzamiento de la edición 2027 de las Becas Butiá',
    url: BUTIA_CALL_URL,
    publisher: 'Dirección General de Educación Secundaria',
  },
  {
    label: 'Becas Butiá 2027: cupos y montos de 2026',
    url: 'https://www.gub.uy/presidencia/comunicacion/noticias/becas-butia-2027-como-acceder-presentacion',
    publisher: 'Presidencia de la República',
  },
  {
    label: 'Guía del usuario de la beca Butiá: requisitos',
    url: BUTIA_GUIDE_URL,
    publisher: 'Ministerio de Educación y Cultura',
  },
]

/** Valor de la BPC en 2026 (Decreto 11/026), con el que el Fondo publica $ 13.728 por mes. */
const BPC_2026 = 6864
/** Lo que pagan por mes el Fondo y el apoyo económico de Bienestar, en BPC. */
export const GRANT_BPC = 2
export const GRANT_2026_UYU = GRANT_BPC * BPC_2026
/** Estimación del propio Fondo para 2027: la BPC de ese año todavía no se fijó. */
export const GRANT_2027_ESTIMATE_UYU = 14400

/** Pagos por año de la beca del Fondo: de mayo a diciembre la nueva, de marzo a diciembre la renovada. */
export const FUND_PAYMENTS = { first: 8, renewal: 10 } as const

/** Edad máxima del Fondo, cumplida al 31 de marzo del año de la beca. */
export const FUND_MAX_AGE = { entrant: 25, enrolled: 28, renewal: 32 } as const

const pesos = (value: number) => `$\u00A0${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

export const GRANT_2026 = pesos(GRANT_2026_UYU)
export const GRANT_2027_ESTIMATE = pesos(GRANT_2027_ESTIMATE_UYU)
export const FUND_FIRST_YEAR_2026 = pesos(GRANT_2026_UYU * FUND_PAYMENTS.first)
export const FUND_RENEWAL_YEAR_2026 = pesos(GRANT_2026_UYU * FUND_PAYMENTS.renewal)

export type FundKind = 'first' | 'renewal'

/** Tope de ingreso por persona del hogar, en BPC: el común y el de excepción (criterios 2027, 4.1 y 4.2). */
export const FUND_INCOME_LIMIT_BPC: Record<FundKind, { limit: number; exception: number }> = {
  first: { limit: 3.25, exception: 4.25 },
  renewal: { limit: 4.15, exception: 4.8 },
}

export const FUND_LIMIT_ROWS = [
  { kind: 'Nueva', id: 'first' as const },
  { kind: 'Renovación', id: 'renewal' as const },
].map(({ kind, id }) => {
  const { limit, exception } = FUND_INCOME_LIMIT_BPC[id]
  const cell = (bpc: number) =>
    `${String(bpc).replace('.', ',')} BPC (${pesos(Math.round(bpc * BPC_2026))})`
  return { kind, limit: cell(limit), exception: cell(exception) }
})

export interface FundIncomeCheck {
  readonly perPerson: number
  readonly limit: number
  readonly exceptionLimit: number
  readonly verdict: 'within' | 'exception' | 'over'
}

/** Ingreso por persona contra el tope, con la BPC de 2026. Sin un ingreso válido, `null`. */
export function fundIncomeCheck(input: {
  income: number | null
  /** Se cuenta por la mitad (criterio 4.9). */
  siblingsIncome?: number | null
  people: number
  kind: FundKind
}): FundIncomeCheck | null {
  const { income, people, kind } = input
  const siblings = input.siblingsIncome ?? 0
  if (income === null || !Number.isFinite(income) || income < 0) return null
  if (!Number.isFinite(siblings) || siblings < 0) return null
  if (!Number.isInteger(people) || people < 1) return null
  const perPerson = (income + siblings / 2) / people
  const limit = FUND_INCOME_LIMIT_BPC[kind].limit * BPC_2026
  const exceptionLimit = FUND_INCOME_LIMIT_BPC[kind].exception * BPC_2026
  const verdict = perPerson <= limit ? 'within' : perPerson <= exceptionLimit ? 'exception' : 'over'
  return { perPerson, limit, exceptionLimit, verdict }
}

/** Una convocatoria 2027, con el primer y el último día para pedirla. */
export interface GrantWindow {
  readonly id: string
  readonly who: string
  readonly grant: string
  readonly opens: string
  readonly closes: string
}

export const GRANT_WINDOWS: readonly GrantWindow[] = [
  {
    id: 'fondo-nueva',
    who: 'Empezás o ya cursás en Udelar, UTEC o UTU terciaria, sin la beca del Fondo',
    grant: 'Fondo de Solidaridad, solicitud nueva',
    opens: '2026-11-01',
    closes: '2027-02-28',
  },
  {
    id: 'fondo-renovacion',
    who: 'Cobraste la beca del Fondo hasta diciembre',
    grant: 'Fondo de Solidaridad, renovación',
    opens: '2027-01-02',
    closes: '2027-02-28',
  },
  {
    id: 'bienestar-ingreso',
    who: 'Entrás a la Udelar por primera vez en 2027',
    grant: 'Bienestar Universitario, ingresos',
    opens: '2027-02-25',
    closes: '2027-03-18',
  },
  {
    id: 'bienestar-renovacion',
    who: 'Tenés o tuviste una beca de Bienestar',
    grant: 'Bienestar Universitario, renovación',
    opens: '2027-02-02',
    closes: '2027-02-23',
  },
  {
    id: 'bienestar-cursando',
    who: 'Ya cursás en la Udelar y nunca tuviste beca de Bienestar',
    grant: 'Bienestar Universitario, primera vez cursando',
    opens: '2026-10-13',
    closes: '2026-10-27',
  },
  {
    id: 'butia',
    who: 'Vas a un liceo público o a la UTU, en ciclo básico o bachillerato',
    grant: 'Butiá',
    opens: '2026-11-30',
    closes: '2027-03-15',
  },
]

const MONTHS = [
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

/** «28 de febrero de 2027», sin pasar por Date: el huso no puede correr el día. */
export function longDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return `${day} de ${MONTHS[month - 1]} de ${year}`
}

export const WINDOW_ROWS = GRANT_WINDOWS.map(w => ({
  who: w.who,
  grant: w.grant,
  opens: longDay(w.opens),
  closes: longDay(w.closes),
}))

export const FUND_AGE_ROWS = [
  {
    situation: 'Empezás una carrera, o te recibiste y empezás otra',
    age: `${FUND_MAX_AGE.entrant} años`,
  },
  {
    situation: 'Ya cursás y no tenés la beca, o la perdiste',
    age: `${FUND_MAX_AGE.enrolled} años`,
  },
  { situation: 'Renovás la beca', age: `${FUND_MAX_AGE.renewal} años` },
]

export const WELFARE_ROWS = [
  { grant: 'Apoyo económico', amount: '2 BPC', detail: 'Por mes, de marzo a diciembre.' },
  {
    grant: 'Alojamiento',
    amount: '2 BPC',
    detail:
      'Por mes, de marzo a diciembre, si pagás alojamiento en otra localidad que la de tu familia.',
  },
  {
    grant: 'Guardería',
    amount: '2 BPC',
    detail: 'Para estudiantes con hijos de 0 a 3 años a cargo.',
  },
  {
    grant: 'Materiales de estudio',
    amount: '½ BPC',
    detail: 'Para los materiales de tus materias.',
  },
  {
    grant: 'Transporte',
    amount: '¼ BPC',
    detail: 'Para trayectos interdepartamentales de menos de 60 km o suburbanos sin subsidio.',
  },
  {
    grant: 'Alimentación',
    amount: 'Servicio',
    detail: 'Almuerzo o cena en los comedores universitarios.',
  },
  {
    grant: 'Pasajes interdepartamentales',
    amount: '10 %',
    detail: 'De descuento, que se suma al 20 % de ANETRA.',
  },
  { grant: 'Laptop', amount: 'Préstamo', detail: 'Un equipo prestado por el año.' },
]

export const FUND_STEPS = [
  {
    title: 'Sacá el usuario gub.uy de nivel intermedio',
    text: 'Sin él no se entra al portal. Es lo primero, porque verificar la identidad lleva su tiempo.',
  },
  {
    title: 'Completá el formulario',
    text: 'Es una declaración jurada sobre los ingresos y los bienes de tu familia. El Fondo pide hacerlo en una computadora, no en el celular; se puede guardar y seguir después.',
  },
  {
    title: 'Revisá y confirmá',
    text: 'Una vez confirmada, la solicitud no se puede editar.',
  },
  {
    title: 'Subí los documentos',
    text: 'La cédula, los comprobantes de ingresos de cada integrante y la historia laboral del BPS de todos los mayores de 18, trabajen o no. Si algo falta te dan otra oportunidad, hasta el 31 de marzo; mientras tanto no se estudia.',
  },
  {
    title: 'Mirá los mensajes del portal',
    text: 'Ahí piden lo que falta y ahí sale el resultado. No lo informan por teléfono ni por correo.',
  },
]

/** La convocatoria 2027 y la guía del MEC no dan la misma edad; ninguna norma leída lo resuelve. */
export const BUTIA_AGE_DISCREPANCY: SourceDiscrepancy = {
  summary: 'Dos páginas oficiales no coinciden sobre la edad máxima para la beca Butiá.',
  versions: [
    {
      source: 'La convocatoria 2027, publicada por Secundaria',
      says: 'entre 11 y 21 años cumplidos al 30 de abril',
      url: BUTIA_CALL_URL,
    },
    {
      source: 'La guía del usuario del MEC',
      says: 'hasta 29 años cumplidos al 30 de abril',
      url: BUTIA_GUIDE_URL,
    },
  ],
  advice:
    'Seguimos la convocatoria, que es la de este año. Si tenés entre 22 y 29, preguntá antes de descartarla: 0800 8304, o *8304 desde un celular.',
  checkedOn: STUDY_GRANTS_VERIFIED_AT,
}

export const STUDY_GRANTS_FAQS: readonly FaqItem[] = [
  {
    id: 'cuanto-paga-fondo',
    question: '¿Cuánto paga la beca del Fondo de Solidaridad?',
    answer: `2 BPC por mes: ${GRANT_2026} con el valor de 2026. Para 2027 el Fondo estima ${GRANT_2027_ESTIMATE}, porque la BPC de ese año todavía no está fijada. La beca nueva tiene hasta ${FUND_PAYMENTS.first} pagos, de mayo a diciembre; la renovada, hasta ${FUND_PAYMENTS.renewal}, de marzo a diciembre.`,
  },
  {
    id: 'hasta-cuando',
    question: '¿Hasta cuándo me puedo anotar a la beca del Fondo para 2027?',
    answer:
      'Hasta el 28 de febrero de 2027, tanto para pedirla por primera vez como para renovarla. Las renovaciones abren el 2 de enero.',
  },
  {
    id: 'sin-terminar-bachillerato',
    question: '¿Puedo pedirla si todavía no terminé el bachillerato?',
    answer:
      'Sí. Podés empezar la solicitud aunque estés cursando o te queden exámenes, y sin haberte inscripto en la carrera. El Fondo da tiempo hasta abril para aprobar todas las materias, y no pide la escolaridad del liceo.',
  },
  {
    id: 'trabajando',
    question: '¿Puedo tener la beca del Fondo si trabajo?',
    answer:
      'Sí. Trabajar no impide pedirla. Lo que se estudia son los ingresos de todo el hogar y los tuyos.',
  },
  {
    id: 'tope-de-ingresos',
    question: '¿Cuánto puede ganar mi familia para que me den la beca del Fondo?',
    answer: `Para una beca nueva, hasta 3,25 BPC líquidas por persona del hogar: ${pesos(Math.round(3.25 * BPC_2026))} con la BPC de 2026. Para renovar, hasta 4,15 BPC. El Fondo puede hacer una excepción hasta 4,25 y 4,8 BPC si ve una situación más vulnerable. También mira los inmuebles y los vehículos.`,
  },
  {
    id: 'cupos',
    question: '¿Hay cupos?',
    answer:
      'El Fondo dice que hasta ahora la recibió todo el que cumple los criterios. Si un año las solicitudes superaran lo que puede pagar, elige por ingreso por persona y vulnerabilidad. Bienestar Universitario sí puede dejar solicitudes afuera por cupo, y Butiá prevé 35.000 becas para 2027.',
  },
  {
    id: 'magisterio',
    question: '¿Sirve para magisterio o profesorado?',
    answer:
      'La del Fondo no: es para carreras terciarias de la Udelar, la UTEC y la UTU, y el Fondo aclara que magisterio y profesorado quedan afuera.',
  },
  {
    id: 'renovar-escolaridad',
    question: '¿Cuántas materias tengo que aprobar para no perderla?',
    answer:
      'La mitad de lo que tu plan prevé para el año y también la mitad del total acumulado desde que entraste. En las carreras técnicas alcanza con el 40 %. Si una de las dos cuentas no llega, la beca no se renueva. En la primera renovación la exigencia baja: la cuenta se hace sobre el 75 % de lo que prevé el plan, salvo en las carreras técnicas y los ciclos iniciales optativos.',
  },
]

export const STUDY_GRANTS_PAGE: ContentPageMeta = {
  path: '/becas-para-estudiar-uruguay',
  title: 'Becas 2027 en Uruguay: montos y plazos',
  description:
    'Fondo de Solidaridad: 2 BPC por mes si tu hogar no pasa de 3,25 BPC por persona, hasta el 28 de febrero. Bienestar Universitario y Butiá.',
  h1: 'Becas para estudiar en Uruguay en 2027: cuál te toca, cuánto pagan y hasta cuándo se piden',
  eyebrow: 'BECAS',
  icon: 'mdi-school-outline',
  verifiedAt: STUDY_GRANTS_VERIFIED_AT,
  sources: STUDY_GRANTS_SOURCES,
  faqs: STUDY_GRANTS_FAQS,
  related: [
    {
      to: '/guias/inscripciones-utu-liceo-y-facultad-uruguay',
      label: 'Inscripciones 2027: UTU, liceo y facultad',
    },
    { to: '/fondo-de-solidaridad-uruguay', label: 'Fondo de Solidaridad: quién lo paga y cuánto' },
    {
      to: '/pensiones-estudiantiles-uruguay',
      label: 'Pensiones y hogares estudiantiles: precios y plazas gratis',
    },
    { to: '/asignacion-familiar-uruguay', label: 'Asignación familiar: montos y requisitos' },
    { to: '/indicadores/bpc', label: 'Cuánto vale hoy la BPC' },
  ],
}
