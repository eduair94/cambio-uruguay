// The CV builder of /hacer-curriculum-uruguay: what the reader fills in, how it reads on the sheet and
// what is missing. It lives in THIS browser (`composables/useCvBuilder.ts`) and never reaches a server.
// PURE module: no Vue or Nuxt, relative imports only.
//
// The rule behind it: a CV without «experience» usually hides years of it (looking after a parent, odd
// jobs, the family shop). `EXPERIENCE_KINDS` gives those a name and offers the tasks in the words an
// employer uses. Nothing is ticked beforehand and nothing is written on the reader's behalf.

import type { PdfParagraph } from './pdfDocument'
import { pdfPageCount } from './pdfDocument'

export const CV_STORAGE = 'cu_cv'

export interface CvJob {
  id: string
  title: string
  place: string
  /** As the reader writes it: «marzo 2024 a hoy». */
  when: string
  /** One per line. */
  tasks: string
  /** The kind it came from, to keep offering its tasks. */
  kind: string
}

export interface CvData {
  name: string
  phone: string
  email: string
  /** Neighbourhood or town: never the street. */
  place: string
  target: string
  availability: string[]
  start: string
  jobs: CvJob[]
  studies: string
  studiesWhen: string
  courses: string
  papers: string[]
  skills: string
}

export const CV_AVAILABILITY = [
  'De mañana',
  'De tarde',
  'De noche',
  'Fines de semana y feriados',
  'Horario completo',
  'Medio horario',
] as const

export const CV_START = ['', 'Puedo empezar ya', 'Puedo empezar en 15 días'] as const

export const CV_STUDIES = [
  'Primaria completa',
  'Ciclo básico en curso',
  'Ciclo básico completo',
  'Bachillerato en curso',
  'Bachillerato completo',
  'UTU en curso',
  'UTU completa',
  'Universidad en curso',
  'Título terciario',
] as const

export const CV_PAPERS = [
  'Carné de salud vigente',
  'Carné de manipulación de alimentos',
  'Libreta de conducir (auto)',
  'Libreta de conducir (moto)',
  'Certificado de antecedentes',
  'Moto propia',
  'Bicicleta propia',
] as const

export interface ExperienceKind {
  readonly id: string
  /** How the reader would say it. */
  readonly label: string
  readonly icon: string
  /** How it goes on the CV. */
  readonly title: string
  readonly tasks: readonly string[]
}

export const EXPERIENCE_KINDS: readonly ExperienceKind[] = [
  {
    id: 'empleo',
    label: 'Un empleo',
    icon: 'mdi-briefcase-outline',
    title: '',
    tasks: [
      'Atención al público',
      'Cobro en efectivo y con tarjeta',
      'Reposición y control de vencimientos',
      'Limpieza y orden del local',
      'Recepción de mercadería',
      'Apertura y cierre',
    ],
  },
  {
    id: 'familiar',
    label: 'Cuidé a un familiar',
    icon: 'mdi-hand-heart-outline',
    title: 'Cuidado de una persona mayor',
    tasks: [
      'Ayuda para levantarse, bañarse y vestirse',
      'Medicación a horario y visitas al médico',
      'Compras, comida y limpieza de la casa',
      'Trámites y manejo de los gastos',
    ],
  },
  {
    id: 'ninos',
    label: 'Cuidé niños',
    icon: 'mdi-teddy-bear',
    title: 'Cuidado de niños',
    tasks: [
      'Cuidado de niños de distintas edades',
      'Llevarlos y traerlos de la escuela',
      'Preparación de comidas',
      'Ayuda con los deberes',
    ],
  },
  {
    id: 'changas',
    label: 'Hice changas',
    icon: 'mdi-hammer-wrench',
    title: 'Mantenimiento de casas, por mi cuenta',
    tasks: [
      'Corte de pasto y limpieza de terrenos',
      'Pintura de interiores y exteriores',
      'Mudanzas, carga y descarga',
      'Arreglos simples de electricidad y sanitaria',
      'Presupuesto y trato con los clientes',
    ],
  },
  {
    id: 'limpieza',
    label: 'Limpié casas u oficinas',
    icon: 'mdi-broom',
    title: 'Limpieza de casas y oficinas',
    tasks: [
      'Limpieza de cocinas, baños y vidrios',
      'Lavado y planchado',
      'Uso de productos de limpieza y máquinas',
      'Trabajo sin supervisión, con llave de la casa',
    ],
  },
  {
    id: 'negocio',
    label: 'Ayudé en un negocio familiar',
    icon: 'mdi-storefront-outline',
    title: 'Atención en comercio familiar',
    tasks: [
      'Atención al público y cobro',
      'Pedidos a proveedores',
      'Reposición y control de la mercadería',
      'Cierre de caja',
    ],
  },
  {
    id: 'ventas',
    label: 'Vendí en feria o por redes',
    icon: 'mdi-tag-outline',
    title: 'Venta en feria y por redes sociales',
    tasks: [
      'Armado del puesto y atención al público',
      'Fotos y publicación de los productos',
      'Respuesta a consultas y entregas',
      'Cobro y registro de las ventas',
    ],
  },
  {
    id: 'cocina',
    label: 'Cociné o trabajé en eventos',
    icon: 'mdi-silverware-fork-knife',
    title: 'Cocina y servicio en eventos',
    tasks: [
      'Preparación de alimentos',
      'Armado de mesas y servicio',
      'Barra y atención de clientes',
      'Limpieza de cocina y vajilla',
    ],
  },
  {
    id: 'reparto',
    label: 'Hice repartos',
    icon: 'mdi-moped-outline',
    title: 'Reparto a domicilio',
    tasks: [
      'Entregas en bicicleta o moto',
      'Cobro en efectivo y con tarjeta',
      'Organización del recorrido',
      'Trato con clientes y locales',
    ],
  },
  {
    id: 'obra',
    label: 'Trabajé en obra o en el campo',
    icon: 'mdi-hard-hat',
    title: 'Peón',
    tasks: [
      'Carga y acarreo de materiales',
      'Preparación de mezcla y ayuda al oficial',
      'Uso de herramientas manuales y eléctricas',
      'Cosecha y trabajo a la intemperie',
      'Limpieza y orden del lugar de trabajo',
    ],
  },
  {
    id: 'voluntario',
    label: 'Fui voluntario',
    icon: 'mdi-account-group-outline',
    title: 'Voluntariado',
    tasks: [
      'Preparación y reparto de comida',
      'Organización de actividades y turnos',
      'Recepción y clasificación de donaciones',
      'Trabajo en equipo todas las semanas',
    ],
  },
]

export const CV_TARGETS = [
  'Caja y atención al público',
  'Reposición y depósito',
  'Limpieza',
  'Cocina y mostrador',
  'Reparto',
  'Seguridad y portería',
  'Atención telefónica',
  'Cuidado de personas',
  'Administración',
  'Ventas',
  'Peón o ayudante',
] as const

export const EMPTY_CV: Readonly<CvData> = {
  name: '',
  phone: '',
  email: '',
  place: '',
  target: '',
  availability: [],
  start: '',
  jobs: [],
  studies: '',
  studiesWhen: '',
  courses: '',
  papers: [],
  skills: '',
}
export const emptyCv = (): CvData => ({ ...EMPTY_CV, availability: [], jobs: [], papers: [] })

const MAX_JOBS = 12
const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.slice(0, max) : ''
const list = (value: unknown, allowed: readonly string[]): string[] =>
  Array.isArray(value) ? allowed.filter(item => value.includes(item)) : []

function sanitizeJob(raw: unknown, index: number): CvJob {
  const job = (raw ?? {}) as Partial<Record<keyof CvJob, unknown>>
  return {
    id: text(job.id, 40) || `job-${index}`,
    title: text(job.title, 120),
    place: text(job.place, 120),
    when: text(job.when, 80),
    tasks: text(job.tasks, 1200),
    kind: EXPERIENCE_KINDS.some(kind => kind.id === job.kind) ? (job.kind as string) : 'empleo',
  }
}

/** What the browser had stored, with every field in its place. */
export function sanitizeCv(raw: unknown): CvData {
  const cv = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof CvData, unknown>>
  return {
    name: text(cv.name, 80),
    phone: text(cv.phone, 40),
    email: text(cv.email, 120),
    place: text(cv.place, 80),
    target: text(cv.target, 80),
    availability: list(cv.availability, CV_AVAILABILITY),
    start: list([cv.start], CV_START)[0] ?? '',
    jobs: (Array.isArray(cv.jobs) ? cv.jobs : []).slice(0, MAX_JOBS).map(sanitizeJob),
    studies: text(cv.studies, 80),
    studiesWhen: text(cv.studiesWhen, 80),
    courses: text(cv.courses, 800),
    papers: list(cv.papers, CV_PAPERS),
    skills: text(cv.skills, 800),
  }
}

export const newJob = (kind: ExperienceKind, id: string): CvJob => ({
  id,
  title: kind.title,
  place: '',
  when: '',
  tasks: '',
  kind: kind.id,
})

const linesOf = (value: string): string[] =>
  value
    .split('\n')
    .map(line => line.replace(/^[\s•*–-]+/, '').trim())
    .filter(Boolean)

export const hasTask = (job: CvJob, task: string): boolean => linesOf(job.tasks).includes(task)

/** Adds the suggested task as one more line, or takes it out. What the reader wrote stays. */
export const toggleTask = (job: CvJob, task: string): string =>
  (hasTask(job, task)
    ? linesOf(job.tasks).filter(line => line !== task)
    : [...linesOf(job.tasks), task]
  ).join('\n')

const lowerFirst = (value: string): string => value.charAt(0).toLowerCase() + value.slice(1)
const joinAnd = (items: readonly string[]): string =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : (items[0] ?? '')

/** The opening: what for and when. Facts, instead of «soy proactivo y responsable». */
export function cvOpening(cv: CvData): string {
  const target = cv.target.trim()
  const hours = joinAnd(cv.availability.map(lowerFirst))
  return [
    target && `Busco trabajo en ${lowerFirst(target)}.`,
    hours && `Disponibilidad: ${hours}.`,
    cv.start && `${cv.start}.`,
  ]
    .filter(Boolean)
    .join(' ')
}

export interface CvEntry {
  title: string
  detail: string
  tasks: string[]
}
export interface CvSection {
  title: string
  entries: CvEntry[]
}
export interface CvSheet {
  name: string
  contact: string
  opening: string
  sections: CvSection[]
}

const entry = (title: string, detail = '', tasks: string[] = []): CvEntry => ({
  title,
  detail,
  tasks,
})
const joinDetail = (...parts: string[]): string =>
  parts
    .map(part => part.trim())
    .filter(Boolean)
    .join(' · ')

/** The CV as it reads: the preview, the PDF and the plain text all come from here. */
export function cvSheet(cv: CvData): CvSheet {
  const jobs = cv.jobs
    .filter(job => job.title.trim() || job.tasks.trim())
    .map(job =>
      entry(job.title.trim() || 'Experiencia', joinDetail(job.place, job.when), linesOf(job.tasks))
    )
  const studies = [
    ...(cv.studies.trim() ? [entry(cv.studies.trim(), cv.studiesWhen.trim())] : []),
    ...linesOf(cv.courses).map(course => entry(course)),
  ]
  const more = [...cv.papers, ...linesOf(cv.skills)]
  return {
    name: cv.name.trim(),
    contact: joinDetail(cv.phone, cv.email, cv.place),
    opening: cvOpening(cv),
    sections: [
      { title: 'Experiencia', entries: jobs },
      { title: 'Estudios y cursos', entries: studies },
      { title: 'Además', entries: more.length ? [entry('', '', more)] : [] },
    ].filter(section => section.entries.length),
  }
}

export function cvParagraphs(sheet: CvSheet): PdfParagraph[] {
  return [
    { text: sheet.name, size: 20, bold: true },
    { text: sheet.contact, size: 10.5, before: 2 },
    { text: sheet.opening, size: 10.5, before: 8 },
    ...sheet.sections.flatMap(section => [
      { text: section.title.toUpperCase(), size: 11, bold: true, before: 16, rule: true },
      ...section.entries.flatMap(({ title, detail, tasks }) => [
        { text: title, size: 11, bold: true, before: 8 },
        { text: detail, size: 10 },
        ...tasks.map(task => ({ text: task, size: 10.5, bullet: true, before: 1 })),
      ]),
    ]),
  ]
}

/** To paste in an e-mail or in a form with a single box. */
export const cvText = (sheet: CvSheet): string =>
  [
    [sheet.name, sheet.contact].filter(Boolean).join('\n'),
    sheet.opening,
    ...sheet.sections.map(section =>
      [
        section.title.toUpperCase(),
        ...section.entries.map(({ title, detail, tasks }) =>
          [title, detail, ...tasks.map(task => `- ${task}`)].filter(Boolean).join('\n')
        ),
      ].join('\n')
    ),
  ]
    .filter(Boolean)
    .join('\n\n')

/** «Ana Pérez - reparto.pdf»: whoever receives forty files called «cv.pdf» can tell this one apart. */
export function cvFileName(cv: CvData): string {
  const clean = (value: string) =>
    value
      .replace(/[\\/:*?"<>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  const name = clean(cv.name) || 'Currículum'
  const target = clean(cv.target)
  return `${name}${target ? ` - ${lowerFirst(target)}` : ''}.pdf`
}

export interface CvNote {
  id: string
  text: string
}

/** What would keep it from working, most serious first. Empty when it can go out. */
export function cvIssues(cv: CvData): CvNote[] {
  const sheet = cvSheet(cv)
  const digits = cv.phone.replace(/\D/g, '')
  const hasTasks = cv.jobs.some(job => linesOf(job.tasks).length)
  const notes: [boolean, CvNote][] = [
    [!cv.name.trim(), { id: 'nombre', text: 'Falta tu nombre.' }],
    [!digits, { id: 'telefono', text: 'Falta el teléfono: es por donde te van a llamar.' }],
    [
      digits.length > 0 && digits.length < 8,
      { id: 'telefono-corto', text: 'Al teléfono parece que le falta un número.' },
    ],
    [
      cv.email.trim() !== '' && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(cv.email.trim()),
      { id: 'correo', text: 'El correo no está bien escrito.' },
    ],
    [
      !cv.target.trim(),
      { id: 'puesto', text: 'Elegí para qué puesto es: un currículum para todo no dice nada.' },
    ],
    [
      !cv.jobs.length,
      {
        id: 'experiencia',
        text: 'Sumá algo que hayas hecho, aunque no haya sido un empleo: cuidar, changas, voluntariado.',
      },
    ],
    [
      cv.jobs.length > 0 && !hasTasks,
      { id: 'tareas', text: 'Contá qué hacías en cada trabajo: dos o tres tareas alcanzan.' },
    ],
    [
      pdfPageCount(cvParagraphs(sheet)) > 1,
      { id: 'largo', text: 'Pasa de una página. Sacá lo que no sirva para este puesto.' },
    ],
  ]
  return notes.filter(([wrong]) => wrong).map(([, note]) => note)
}

export const isCvEmpty = (cv: CvData): boolean =>
  JSON.stringify(sanitizeCv(cv)) === JSON.stringify(EMPTY_CV)
