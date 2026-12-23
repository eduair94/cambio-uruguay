// The open calls of Uruguay Concursa as /llamados-publicos-uruguay shows them: what the job
// (`sync_llamados.ts`) stored → the row of a card, the detail of its popup, the filters and the order.
// PURE module: no Vue or Nuxt, relative imports only. `classes/llamados/types.ts` is the writer's side;
// `tests/llamados/parity.test.ts` (root) keeps both lists of terms equal.

import { countedOptions, foldText, textMatcher, type Term } from './countedOptions'
import { multiFilterList } from './multiFilter'

/** From least to most. The label is what the filter and the card say. */
export const CALL_STUDIES = [
  { id: 'ninguno', label: 'No pide estudios' },
  { id: 'primaria', label: 'Primaria' },
  { id: 'ciclo-basico', label: 'Ciclo básico' },
  { id: 'bachillerato', label: 'Bachillerato' },
  { id: 'tecnico', label: 'Curso o título técnico' },
  { id: 'terciario', label: 'Universidad o terciario' },
] as const satisfies readonly Term[]
export type CallStudies = (typeof CALL_STUDIES)[number]['id']

/** The filter's extra option: the text of the portal sends to the document with the rules. */
export const STUDIES_NOT_SAID = 'no-dice'
export type CallStudiesFilter = CallStudies | typeof STUDIES_NOT_SAID

export const CALL_DEPARTMENTS = [
  'Artigas',
  'Canelones',
  'Cerro Largo',
  'Colonia',
  'Durazno',
  'Flores',
  'Florida',
  'Lavalleja',
  'Maldonado',
  'Montevideo',
  'Paysandú',
  'Río Negro',
  'Rivera',
  'Rocha',
  'Salto',
  'San José',
  'Soriano',
  'Tacuarembó',
  'Treinta y Tres',
] as const

export const CALL_QUOTAS = [
  { id: 'afro', label: 'Cupo afrodescendientes' },
  { id: 'trans', label: 'Cupo personas trans' },
  { id: 'discapacidad', label: 'Cupo discapacidad' },
  { id: 'violencia', label: 'Cupo víctimas de violencia' },
] as const satisfies readonly Term[]
export type CallQuota = (typeof CALL_QUOTAS)[number]['id']

/** What a reader can ask for besides studies and place. Each one is said by the call, not assumed. */
export const CALL_TRAITS = [
  { id: 'sin-experiencia', label: 'No menciona experiencia obligatoria' },
  { id: 'sin-libreta', label: 'No menciona libreta de conducir' },
  { id: 'estudiantes', label: 'Para quien está estudiando' },
  { id: 'sorteo', label: 'Con sorteo' },
  { id: 'cupo', label: 'Con cupo reservado' },
] as const satisfies readonly Term[]
export type CallTrait = (typeof CALL_TRAITS)[number]['id']

interface CallReading {
  summary: string
  studies: { level: CallStudies; quote: string } | null
  experience: { required: boolean; quote: string } | null
  licence: string | null
  age: { min: number | null; max: number | null; quote: string } | null
  student: string | null
  draw: string | null
  pay: { amount: number; basis: 'nominal' | 'liquido' | 'sin-aclarar'; quote: string } | null
  departments: string[]
}

/** One stored call (`publiccalls`). */
export interface CallDoc {
  callId: string
  number: string
  title: string
  organism: string
  unit: string
  taskType: string
  opensOn: string
  closesOn: string
  positions: number | null
  quotas: CallQuota[]
  applyInPortal: boolean
  applyUrl: string | null
  applyText: string
  place: string
  hours: string
  contract: string
  tasks: string
  requirements: string
  payText: string
  stages: string
  reading: CallReading | null
}

export interface CallMetaDoc {
  checkedAt: string
  calls: number
  teaching: number
}

export interface CallRow {
  id: string
  title: string
  employer: string
  summary: string
  opensOn: string
  closesOn: string
  positions: number | null
  studies: CallStudies | null
  /** `true` when the job title says it and the text does not (a doctor, a nursing assistant). */
  studiesByTitle: boolean
  experience: boolean | null
  licence: boolean
  ageMin: number | null
  ageMax: number | null
  student: boolean
  draw: boolean
  pay: { amount: number; basis: 'nominal' | 'liquido' | 'sin-aclarar' } | null
  departments: string[]
  quotas: CallQuota[]
}

/** A fact and the sentence of the call that proves it. */
export interface CallProof {
  label: string
  quote: string
}

export interface CallDetail extends CallRow {
  number: string
  url: string
  applyInPortal: boolean
  applyUrl: string | null
  applyText: string
  place: string
  hours: string
  contract: string
  tasks: string
  requirements: string
  payText: string
  stages: string
  proofs: CallProof[]
}

export interface CallsResponse {
  calls: CallRow[]
  checkedAt: string
  teaching: number
  /** The day the days left are counted from: the server's, so the browser prints the same. */
  today: string
  unavailable?: boolean
}

export const CALLS_EMPTY: CallsResponse = { calls: [], checkedAt: '', teaching: 0, today: '' }

export const callUrl = (id: string): string =>
  `https://www.uruguayconcursa.gub.uy/llamado/${encodeURIComponent(id)}`

/** The portal shouts half of its titles. One written in capitals comes back as a sentence. */
export function callTitle(title: string): string {
  const letters = title.replace(/\P{L}/gu, '')
  const capitals = letters.replace(/\P{Lu}/gu, '')
  if (letters.length < 5 || capitals.length < letters.length * 0.7) return title
  const lower = title.toLocaleLowerCase('es')
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1)
}

const DEGREE_TITLE =
  /\b(?:dr|dra|doctora?|lic|licenciad[oa]?|medic[oa]|arquitect[oa]|ingenier[oa]|veterinari[oa]|abogad[oa]|psicolog[oa]|esp|especialista|odontolog[oa]?)\b/
const TRADE_TITLE =
  /\baux(?:iliar)?\b.+\b(?:enfermeria|farmacia|laboratorio|registros medicos)\b|\btecnic[oa]\b/

/**
 * What the position itself asks when the text on the portal does not say it: nobody applies for a
 * doctor's post without the degree. Without this, a paediatrician's call would show up as «no dice».
 */
function studiesByTitle(doc: Pick<CallDoc, 'title' | 'taskType'>): CallStudies | null {
  const title = foldText(doc.title)
  if (DEGREE_TITLE.test(title)) return 'terciario'
  if (TRADE_TITLE.test(title)) return 'tecnico'
  return /^(?:profesionales|investigaci)/.test(foldText(doc.taskType)) ? 'terciario' : null
}

export function callRow(doc: CallDoc): CallRow {
  const { reading } = doc
  const stated = reading?.studies?.level ?? null
  const byTitle = stated ? null : studiesByTitle(doc)
  return {
    id: doc.callId,
    title: callTitle(doc.title),
    employer: doc.unit || doc.organism,
    summary: reading?.summary ?? '',
    opensOn: doc.opensOn,
    closesOn: doc.closesOn,
    positions: doc.positions,
    studies: stated ?? byTitle,
    studiesByTitle: Boolean(byTitle),
    experience: reading?.experience?.required ?? null,
    licence: Boolean(reading?.licence),
    ageMin: reading?.age?.min ?? null,
    ageMax: reading?.age?.max ?? null,
    student: Boolean(reading?.student),
    draw: Boolean(reading?.draw),
    pay: reading?.pay ? { amount: reading.pay.amount, basis: reading.pay.basis } : null,
    departments: reading?.departments ?? [],
    quotas: doc.quotas,
  }
}

function proofsOf(reading: CallReading | null): CallProof[] {
  if (!reading) return []
  const facts: [string, string | null | undefined][] = [
    ['Estudios', reading.studies?.quote],
    ['Experiencia', reading.experience?.quote],
    ['Libreta de conducir', reading.licence],
    ['Edad', reading.age?.quote],
    ['Estar estudiando', reading.student],
    ['Sorteo', reading.draw],
    ['Sueldo', reading.pay?.quote],
  ]
  return facts.flatMap(([label, quote]) => (quote ? [{ label, quote }] : []))
}

export function callDetail(doc: CallDoc): CallDetail {
  return {
    ...callRow(doc),
    number: doc.number,
    url: callUrl(doc.callId),
    applyInPortal: doc.applyInPortal,
    applyUrl: doc.applyUrl,
    applyText: doc.applyText,
    place: doc.place,
    hours: doc.hours,
    contract: doc.contract,
    tasks: doc.tasks,
    requirements: doc.requirements,
    payText: doc.payText,
    stages: doc.stages,
    proofs: proofsOf(doc.reading),
  }
}

/** Only what someone can still apply for: a job that stopped running never shows a closed call. */
export function callsResponse(
  meta: CallMetaDoc | null,
  docs: readonly CallDoc[],
  today: string
): CallsResponse {
  return {
    calls: sortCalls(docs.filter(doc => doc.closesOn >= today).map(callRow)),
    checkedAt: meta?.checkedAt ?? '',
    teaching: meta?.teaching ?? 0,
    today,
  }
}

const RANK: Record<CallStudies, number> = {
  ninguno: 0,
  primaria: 1,
  'ciclo-basico': 2,
  bachillerato: 3,
  tecnico: 5,
  terciario: 6,
}
/** «No lo dice» goes after bachillerato: most of them are assistants whose rules ask for less. */
const RANK_NOT_SAID = 4

const byClosing = (a: CallRow, b: CallRow) =>
  a.closesOn.localeCompare(b.closesOn) || a.title.localeCompare(b.title, 'es')

export const CALL_SORTS = [
  { value: 'accesibles', title: 'Menos estudios primero', short: 'Menos estudios' },
  { value: 'cierre', title: 'Cierran antes primero', short: 'Cierran antes' },
  { value: 'nuevos', title: 'Más nuevos primero', short: 'Nuevos' },
] as const
export type CallSort = (typeof CALL_SORTS)[number]['value']

const rankOf = (row: CallRow) => (row.studies ? RANK[row.studies] : RANK_NOT_SAID)
const SORTERS: Record<CallSort, (a: CallRow, b: CallRow) => number> = {
  accesibles: (a, b) => rankOf(a) - rankOf(b) || byClosing(a, b),
  cierre: byClosing,
  nuevos: (a, b) => b.opensOn.localeCompare(a.opensOn) || byClosing(a, b),
}

export const sortCalls = (rows: readonly CallRow[], sort: CallSort = 'accesibles'): CallRow[] =>
  [...rows].sort(SORTERS[sort])

export interface CallFilters {
  search: string
  studies: string
  department: string
  trait: string
}

export const NO_CALL_FILTERS: Readonly<CallFilters> = {
  search: '',
  studies: '',
  department: '',
  trait: '',
}

/** Everything someone without a title or a course can look at. */
export const WITHOUT_TITLE = 'ninguno,primaria,ciclo-basico,bachillerato,no-dice'

const HAS_TRAIT: Record<CallTrait, (row: CallRow) => boolean> = {
  'sin-experiencia': row => row.experience !== true,
  'sin-libreta': row => !row.licence,
  estudiantes: row => row.student,
  sorteo: row => row.draw,
  cupo: row => row.quotas.length > 0,
}

const studiesKey = (row: CallRow): CallStudiesFilter => row.studies ?? STUDIES_NOT_SAID

/** Studies and places add options up («primaria o ciclo básico»); traits must all hold. */
export function filterCalls(
  rows: readonly CallRow[],
  filters: Readonly<CallFilters>,
  sort: CallSort = 'accesibles'
): CallRow[] {
  const hasText = textMatcher(filters.search)
  const studies = multiFilterList(filters.studies)
  const departments = multiFilterList(filters.department)
  const traits = multiFilterList(filters.trait) as CallTrait[]
  return sortCalls(
    rows.filter(row => {
      if (studies.length && !studies.includes(studiesKey(row))) return false
      if (departments.length && !row.departments.some(item => departments.includes(item)))
        return false
      if (!traits.every(trait => HAS_TRAIT[trait]?.(row))) return false
      return hasText(`${row.title} ${row.employer} ${row.summary} ${row.departments.join(' ')}`)
    }),
    sort
  )
}

export const callFilterOptions = (rows: readonly CallRow[]) => ({
  studies: countedOptions(
    [...CALL_STUDIES, { id: STUDIES_NOT_SAID, label: 'El portal no lo dice' }],
    rows,
    (row, id) => studiesKey(row) === id
  ),
  department: countedOptions(
    CALL_DEPARTMENTS.map(name => ({ id: name, label: name })),
    rows,
    (row, id) => row.departments.includes(id)
  ),
  trait: countedOptions(CALL_TRAITS, rows, (row, id) => HAS_TRAIT[id as CallTrait](row)),
})

/** Whole days between two calendar days. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)

/** «Cierra hoy», «Cierra mañana», «Cierra en 5 días». */
export function closingText(closesOn: string, today: string): string {
  const days = daysBetween(today, closesOn)
  if (days <= 0) return 'Cierra hoy'
  return days === 1 ? 'Cierra mañana' : `Cierra en ${days} días`
}

/** The studies as the card says them. */
export function studiesText(row: Pick<CallRow, 'studies'>): string {
  const term = CALL_STUDIES.find(item => item.id === row.studies)
  return term?.label ?? 'Estudios: mirá las bases'
}

export function ageText(row: Pick<CallRow, 'ageMin' | 'ageMax'>): string {
  if (row.ageMin && row.ageMax) return `De ${row.ageMin} a ${row.ageMax} años`
  if (row.ageMax) return `Hasta ${row.ageMax} años`
  return row.ageMin ? `Desde ${row.ageMin} años` : ''
}

const PAY_BASIS = { nominal: ' nominales', liquido: ' líquidos', 'sin-aclarar': '' } as const

export const payText = ({ amount, basis }: NonNullable<CallRow['pay']>): string =>
  `$ ${amount.toLocaleString('es-UY')}${PAY_BASIS[basis]}`

/** What the call asks and pays, for its card: only what its text says. */
export function callAsks(call: CallRow): { icon: string; text: string }[] {
  return [
    { icon: 'mdi-school-outline', text: studiesText(call) },
    { icon: 'mdi-briefcase-outline', text: call.experience ? 'Pide experiencia' : '' },
    {
      icon: 'mdi-card-account-details-outline',
      text: call.licence ? 'Pide libreta de conducir' : '',
    },
    { icon: 'mdi-book-open-variant', text: call.student ? 'Para quien está estudiando' : '' },
    { icon: 'mdi-account-outline', text: ageText(call) },
    { icon: 'mdi-dice-multiple-outline', text: call.draw ? 'Hay sorteo' : '' },
    { icon: 'mdi-cash', text: call.pay ? payText(call.pay) : '' },
  ].filter(item => item.text)
}
