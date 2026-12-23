// Content of `/programas-de-empleo-uruguay`: the public programmes, courses and exams someone looking for
// work can sign up to, each with who it is for, what it gives and its dates. PURE module: no Vue or Nuxt,
// relative imports only.
//
// Most of these open a few days a year, and the pages that explain them are full of dead ones. So the
// state is never written by hand: `windows` holds the dates of the official page and `programmeState`
// compares them with today. A programme whose dates passed says so on its own.

import type { ContentPageMeta } from './contentPage'
import { countedOptions, type Term } from './countedOptions'
import type { FaqItem } from './faqAnswers'
import { formatIsoDay } from './format'
import { PLAN_AGES, type PlanAge } from './jobPlan'
import { multiFilterList } from './multiFilter'
import type { PageSource } from './pageSeo'

export const PROGRAMMES_VERIFIED_AT = '2026-12-23'

export const PROGRAMME_KINDS = [
  { id: 'trabajo', label: 'Trabajo pago', icon: 'mdi-briefcase-outline' },
  { id: 'ayuda', label: 'Ayuda para buscar', icon: 'mdi-account-voice' },
  { id: 'curso', label: 'Curso u oficio', icon: 'mdi-hammer-wrench' },
  { id: 'liceo', label: 'Terminar el liceo', icon: 'mdi-school-outline' },
] as const satisfies readonly (Term & { icon: string })[]
export type ProgrammeKind = (typeof PROGRAMME_KINDS)[number]['id']

export interface JobProgramme {
  readonly id: string
  readonly name: string
  readonly kind: ProgrammeKind
  /** Who can go in, in one line. */
  readonly who: string
  readonly gives: string
  /** How to get in, or when it opens again. */
  readonly how: string
  readonly ages: readonly PlanAge[]
  /** Sign-up dates of the official page. Without any, it takes people all year round. */
  readonly windows?: readonly { readonly from: string; readonly to: string }[]
  readonly url: string
  readonly action: string
}

const ADULTS: readonly PlanAge[] = ['joven', 'adulto', 'mayor']
const EVERYONE: readonly PlanAge[] = ['menor', ...ADULTS]

export const JOB_PROGRAMMES: readonly JobProgramme[] = [
  {
    id: 'yo-estudio-y-trabajo',
    name: 'Yo Estudio y Trabajo',
    kind: 'trabajo',
    who: 'De 15 a 24 años, estudiando.',
    gives:
      'Primer empleo en un organismo público, de 6 a 12 meses. En 2026 pagó $ 27.456 nominales por 30 horas.',
    how: 'Por sorteo. Abre una vez por año, unos días de noviembre: en 2026 hubo 41.001 anotados para 764 lugares.',
    ages: ['menor', 'joven'],
    windows: [{ from: '2026-11-18', to: '2026-11-25' }],
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/yoestudioytrabajo2026',
    action: 'Ver las bases',
  },
  {
    id: 'uruguay-impulsa',
    name: 'Uruguay Impulsa',
    kind: 'trabajo',
    who: 'De 18 a 65 años, sin sueldo ni otra prestación salarial.',
    gives:
      'Trabajo de 6 horas por día y un curso, unos meses. En 2026 pagó $ 20.592 nominales por mes. Reemplazó a Jornales Solidarios.',
    how: 'Por sorteo, 5.500 lugares. El Gobierno dijo que quiere hacerlo todos los años; en 2026 se anotó en junio. Para 2027 no hay fecha.',
    ages: ADULTS,
    windows: [{ from: '2026-06-01', to: '2026-06-10' }],
    url: 'https://www.gub.uy/uruguay-impulsa',
    action: 'Ver el programa',
  },
  {
    id: 'accesos',
    name: 'Accesos, del MIDES',
    kind: 'trabajo',
    who: 'De 18 a 64 años en una situación económica muy difícil.',
    gives: 'Siete meses de práctica en un trabajo, cobrando un salario mínimo nacional.',
    how: 'No hay formulario: el MIDES propone a las personas. Andá a su oficina más cercana, contá tu caso y pedí que te tengan en cuenta.',
    ages: ADULTS,
    url: 'https://www.gub.uy/ministerio-desarrollo-social/accesos',
    action: 'Ver qué es',
  },
  {
    id: 'ejercito',
    name: 'Soldado del Ejército',
    kind: 'trabajo',
    who: 'Desde los 18, con ciclo básico, o con primaria y el compromiso de terminarlo.',
    gives: 'Sueldo fijo desde el principio: en enero de 2026 eran $ 32.597 en mano.',
    how: 'Te presentás en la unidad que te quede cerca. Hay examen médico, físico y psicológico. Cada unidad toma cuando tiene lugar.',
    ages: ['joven', 'adulto'],
    url: 'https://www.ejercito.mil.uy/index.php/ingreso-como-soldado/',
    action: 'Ver los requisitos',
  },
  {
    id: 'barrido-inclusivo',
    name: 'Barrido Inclusivo, de Montevideo',
    kind: 'trabajo',
    who: 'Mujeres que viven en Montevideo.',
    gives: 'Un año de trabajo en limpieza de calles, 36 horas por semana, con capacitación.',
    how: 'Por sorteo, 120 lugares. En 2026 se anotó entre julio y agosto.',
    ages: ADULTS,
    windows: [{ from: '2026-07-31', to: '2026-08-17' }],
    url: 'https://montevideo.gub.uy/noticias/inscripciones-para-barrido-inclusivo-2026',
    action: 'Ver la convocatoria',
  },
  {
    id: 'centros-de-empleo',
    name: 'Centros Públicos de Empleo',
    kind: 'ayuda',
    who: 'Cualquiera que busque trabajo.',
    gives: 'Una persona que te ayuda con el currículum y la entrevista. Es gratis.',
    how: 'Hay en Montevideo (Casavalle, Peñarol, Belloni y Carrasco Norte) y en casi todos los departamentos. Mirá cuál te queda cerca.',
    ages: EVERYONE,
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/son-centros',
    action: 'Ver los centros',
  },
  {
    id: 'integra-empleo',
    name: 'Integra Empleo',
    kind: 'ayuda',
    who: 'Cualquiera que busque trabajo.',
    gives: 'La bolsa de trabajo del Ministerio de Trabajo, nueva y gratis.',
    how: 'Te registrás por internet. Va a reemplazar a Vía Trabajo: si empezás ahora, empezá por ésta.',
    ages: EVERYONE,
    url: 'https://www.integraempleo.gub.uy/home',
    action: 'Registrarme',
  },
  {
    id: 'inefop-orientacion',
    name: 'Orientación de INEFOP',
    kind: 'ayuda',
    who: 'Mayores de 18.',
    gives: 'Entrevista para elegir un curso y armar el currículum y la carta. Es gratis.',
    how: 'En Montevideo y alrededores, llamando al 0800 8764. A veces es el paso previo para entrar a un curso.',
    ages: ADULTS,
    url: 'https://www.inefop.uy/servicio-orientacion-educativo-laboral',
    action: 'Pedir la entrevista',
  },
  {
    id: 'inefop-cursos',
    name: 'Cursos de INEFOP',
    kind: 'curso',
    who: 'Mayores de 18. No hace falta tener trabajo.',
    gives:
      'Cursos gratis. Si estás sin trabajo te pagan un viático: $ 190 por cada día de clase presencial.',
    how: 'Te registrás, marcás lo que te interesa y te llaman cuando hay lugar. No es inmediato, así que anotate hoy.',
    ages: ADULTS,
    url: 'https://oportunidades.inefop.uy/',
    action: 'Ver los cursos',
  },
  {
    id: 'uruguay-certifica',
    name: 'Uruguay Certifica',
    kind: 'curso',
    who: 'Quien ya sabe un oficio y no tiene ningún papel que lo diga.',
    gives:
      'Un certificado oficial de lo que sabés hacer: cuidados, comercio, turismo, tareas rurales y otros.',
    how: 'No es un curso: te evalúan. Mirá si está tu oficio y anotate.',
    ages: ADULTS,
    url: 'https://www.inefop.uy/uruguay-certifica',
    action: 'Ver los oficios',
  },
  {
    id: 'utu',
    name: 'UTU: cursos y Rumbo',
    kind: 'curso',
    who: 'Desde los 15. Rumbo es para adultos que quieren terminar el ciclo básico.',
    gives: 'Un oficio con título, gratis, y el liceo al mismo tiempo.',
    how: 'Se pide hora por internet en diciembre y otra vez en febrero.',
    ages: EVERYONE,
    windows: [
      { from: '2026-12-11', to: '2026-12-29' },
      { from: '2027-02-01', to: '2027-02-23' },
    ],
    url: 'https://www.utu.edu.uy/inscripciones-a-educacion-media-2027-mediante-agenda-web/',
    action: 'Pedir hora',
  },
  {
    id: 'acredita-emb',
    name: 'Acredita: el ciclo básico en una prueba',
    kind: 'liceo',
    who: 'Mayores de 21 con primaria terminada.',
    gives: 'El ciclo básico completo, sin cursar, con una sola prueba gratis.',
    how: 'Es todos los años. La inscripción anterior abrió en diciembre y cerró en marzo, así que mirá la página en estas semanas.',
    ages: ADULTS,
    windows: [{ from: '2025-12-08', to: '2026-03-10' }],
    url: 'https://acredita.anep.edu.uy/EMB/',
    action: 'Ver la prueba',
  },
  {
    id: 'acredita-ems',
    name: 'Acredita: el bachillerato en una prueba',
    kind: 'liceo',
    who: 'Mayores de 27 con ciclo básico, o de 24 a 27 si ya no estabas estudiando.',
    gives: 'El bachillerato completo sin cursar.',
    how: 'La primera edición fue en 2026 y se anotaron más de 40.000 personas. No hay fecha para la segunda.',
    ages: ADULTS,
    windows: [{ from: '2026-07-14', to: '2026-09-02' }],
    url: 'https://www.anep.edu.uy/inscripciones-abiertas-para-prueba-nacional-acreditacion-la-educacion-media-superior',
    action: 'Ver cómo fue',
  },
  {
    id: 'uruguay-estudia',
    name: 'Uruguay Estudia',
    kind: 'liceo',
    who: 'Mayores de 21 para el ciclo básico; desde los 18 si te faltan pocas materias del bachillerato.',
    gives: 'Ciclo básico en un año, con tutor. O apoyo para rendir hasta 4 materias que te falten.',
    how: 'Te anotás en su página. Hay que haber estado al menos un año sin estudiar.',
    ages: ADULTS,
    url: 'https://uruguayestudia.anep.edu.uy/terminar-mis-estudios',
    action: 'Ver cómo entrar',
  },
  {
    id: 'becas-butia',
    name: 'Becas Butiá',
    kind: 'liceo',
    who: 'Estudiantes de liceo o UTU públicos.',
    gives: 'Una ayuda en plata por año para seguir estudiando.',
    how: 'Se pide por internet, con la inscripción de 2027 hecha.',
    ages: ['menor', 'joven'],
    windows: [{ from: '2026-11-30', to: '2027-03-15' }],
    url: 'https://www.anep.edu.uy/becas-butia-brindara-apoyo-35000-estudiantes-media-en-2027',
    action: 'Ver la beca',
  },
]

// ── The state, from the dates ───────────────────────────────────────────────────────────────────

export const PROGRAMME_STATES = [
  { id: 'abierto', label: 'Abierto ahora' },
  { id: 'siempre', label: 'Todo el año' },
  { id: 'proximo', label: 'Abre pronto' },
  { id: 'cerrado', label: 'Cerrado' },
] as const satisfies readonly Term[]
export type ProgrammeState = (typeof PROGRAMME_STATES)[number]['id']

export interface DatedProgramme extends JobProgramme {
  state: ProgrammeState
  stateText: string
}

const dayAndMonth = (day: string): string => formatIsoDay(day).replace(/ de \d{4}$/, '')

export function programmeState(
  { windows }: Pick<JobProgramme, 'windows'>,
  today: string
): { state: ProgrammeState; stateText: string } {
  if (!windows?.length) return { state: 'siempre', stateText: 'Todo el año' }
  const open = windows.find(({ from, to }) => from <= today && today <= to)
  if (open) return { state: 'abierto', stateText: `Abierto hasta el ${dayAndMonth(open.to)}` }
  const next = windows.find(({ from }) => from > today)
  if (next) return { state: 'proximo', stateText: `Abre el ${dayAndMonth(next.from)}` }
  return { state: 'cerrado', stateText: `Cerró el ${formatIsoDay(windows.at(-1)!.to)}` }
}

const STATE_ORDER = PROGRAMME_STATES.map(state => state.id)

/** What can be used today goes first; inside each state, the order they were written in. */
export const datedProgrammes = (today: string): DatedProgramme[] =>
  JOB_PROGRAMMES.map(programme => ({ ...programme, ...programmeState(programme, today) })).sort(
    (a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state)
  )

export interface ProgrammeFilters {
  kind: string
  age: string
  state: string
}
export const NO_PROGRAMME_FILTERS: Readonly<ProgrammeFilters> = { kind: '', age: '', state: '' }

export function filterProgrammes(
  programmes: readonly DatedProgramme[],
  filters: Readonly<ProgrammeFilters>
): DatedProgramme[] {
  const kinds = multiFilterList(filters.kind)
  const ages = multiFilterList(filters.age)
  const states = multiFilterList(filters.state)
  return programmes.filter(
    programme =>
      (!kinds.length || kinds.includes(programme.kind)) &&
      (!ages.length || programme.ages.some(age => ages.includes(age))) &&
      (!states.length || states.includes(programme.state))
  )
}

export const programmeFilterOptions = (programmes: readonly DatedProgramme[]) => ({
  kind: countedOptions(PROGRAMME_KINDS, programmes, (programme, id) => programme.kind === id),
  age: countedOptions(PLAN_AGES, programmes, (programme, id) =>
    (programme.ages as readonly string[]).includes(id)
  ),
  state: countedOptions(PROGRAMME_STATES, programmes, (programme, id) => programme.state === id),
})

// ── The page ────────────────────────────────────────────────────────────────────────────────────

/** Names people still search for, and what took their place. */
export const GONE_PROGRAMMES = [
  {
    id: 'jornales',
    name: 'Jornales Solidarios',
    now: 'Lo reemplazó Uruguay Impulsa, en 2025.',
  },
  {
    id: 'uruguay-trabaja',
    name: 'Uruguay Trabaja',
    now: 'La ley que creó Accesos lo eliminó.',
  },
  {
    id: 'ley-19973',
    name: 'Ley 19.973 (subsidio por contratar)',
    now: 'Desde julio de 2026 rige la Ley de Empleo Integral, la 20.506.',
  },
  {
    id: 'via-trabajo',
    name: 'Vía Trabajo',
    now: 'Todavía anda, pero la sustituye Integra Empleo.',
  },
] as const

export const PROGRAMMES_SOURCES: readonly PageSource[] = [
  {
    label: 'Ley de Empleo Integral (Ley 20.506)',
    url: 'https://www.impo.com.uy/bases/leyes/20506-2026',
    publisher: 'IMPO',
  },
  {
    label: 'Decreto 276/026, que la reglamenta',
    url: 'https://www.impo.com.uy/bases/decretos/276-2026',
    publisher: 'IMPO',
  },
  {
    label: 'Bases de Yo Estudio y Trabajo 2026',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/basesycondiciones2026',
    publisher: 'Ministerio de Trabajo',
  },
  {
    label: 'Uruguay Impulsa: preguntas frecuentes',
    url: 'https://www.gub.uy/uruguay-impulsa-trabajo-y-capacitacion/como-participar/preguntas-frecuentes',
    publisher: 'Presidencia',
  },
  {
    label: 'Viáticos de INEFOP',
    url: 'https://www.inefop.uy/viaticos',
    publisher: 'INEFOP',
  },
  {
    label: 'Accesos',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/accesos',
    publisher: 'MIDES',
  },
]

export const PROGRAMMES_FAQS: readonly FaqItem[] = [
  {
    id: 'no-sali',
    question: 'No salí sorteado, ¿hice algo mal?',
    answer:
      'No. En Yo Estudio y Trabajo 2026 hubo un lugar cada 54 personas anotadas. Es suerte, no un juicio sobre vos. Anotate igual en cada edición, porque cuesta cinco minutos, y no lo cuentes como plan.',
  },
  {
    id: 'curso-sirve',
    question: '¿Un curso me asegura trabajo?',
    answer:
      'No, y nadie publica cuántos egresados consiguen. El único dato oficial que encontramos es de la formación dual, donde estudiás y trabajás en la empresa a la vez: según el director de INEFOP, cerca del 70 % se queda en ese rubro. Si tenés que elegir, preguntá si el curso incluye práctica en una empresa.',
  },
  {
    id: 'cobrar-curso',
    question: '¿Me pueden cobrar por anotarme o por conseguirme trabajo?',
    answer:
      'No. Los programas de esta página son gratis, y a una agencia de empleo le está prohibido cobrarte, aunque lo llame gasto administrativo (Decreto 137/016). Si te piden plata para entrar a un trabajo, no es un trabajo.',
  },
  {
    id: 'pierdo-prestacion',
    question: '¿Pierdo la pensión por discapacidad si me contratan?',
    answer:
      'No mientras dure un contrato hecho por la Ley de Empleo Integral: el decreto dice que se sigue cobrando la pensión por invalidez del BPS. Para otros contratos hay topes; consultalo antes en el BPS.',
  },
  {
    id: 'falta',
    question: '¿Cómo me entero cuando abre uno?',
    answer:
      'La mayoría abre pocos días y avisa poco antes. Guardá esta página: el estado de cada uno sale de sus fechas oficiales. Los concursos del Estado, que abren todas las semanas, están en los llamados públicos.',
  },
]

export const PROGRAMMES_PAGE: ContentPageMeta = {
  path: '/programas-de-empleo-uruguay',
  title: 'Programas de empleo y cursos gratis',
  description:
    'Programas de empleo y cursos gratis de Uruguay: para quién es cada uno, cuánto paga y si está abierto hoy. Y el subsidio que recibe quien te contrata.',
  h1: 'Programas de empleo y cursos gratis: cuáles están abiertos',
  eyebrow: 'TRABAJO',
  icon: 'mdi-school-outline',
  lead: 'Casi todos abren unos días por año y se entregan por sorteo. Acá está cuál es para vos, si hoy te podés anotar y qué hacer mientras tanto.',
  verifiedAt: PROGRAMMES_VERIFIED_AT,
  sources: PROGRAMMES_SOURCES,
  sourcesNote: 'Cada programa enlaza a su página oficial, que es la que vale.',
  faqs: PROGRAMMES_FAQS,
  related: [
    { to: '/conseguir-trabajo-uruguay', label: 'Conseguir trabajo: por dónde empezar' },
    { to: '/llamados-publicos-uruguay', label: 'Llamados públicos abiertos' },
    { to: '/donde-dejar-el-curriculum-uruguay', label: 'Dónde dejar el currículum' },
    { to: '/trabajo-para-menores-de-edad-uruguay', label: 'Trabajar siendo menor de edad' },
  ],
}
