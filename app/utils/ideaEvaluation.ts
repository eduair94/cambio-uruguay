// The evaluated ideas of /ideas-de-negocio-para-retomar-uruguay: their vocabulary, what the API sends
// and how the list is filtered. PURE module: no Vue or Nuxt, relative imports only.
//
// The job that reads the sources and asks for the notes is `sync_incubadoras.ts`; the ids and the
// weights mirror `classes/incubadoras/` and `tests/incubadoras/parity.test.ts` keeps them equal.

import type { IdeaDossier, IdeaRecordEntry } from './ideaDossier'
import { multiFilterList } from './multiFilter'

interface Term<Id extends string> {
  readonly id: Id
  readonly label: string
}

export type IdeaSourceId = 'cie-ort' | 'anii'

export const IDEA_SOURCES: readonly (Term<IdeaSourceId> & {
  /** What the state published by the source means, said without going further than it does. */
  readonly state: string
  /** The same for who asks why the project stopped. */
  readonly meaning: string
})[] = [
  {
    id: 'cie-ort',
    label: 'CIE de la ORT',
    state: 'El CIE lo tiene en su lista de emprendimientos suspendidos',
    meaning:
      'El centro de emprendimientos de la ORT (CIE) lo tiene en su lista de suspendidos. La lista dice el estado y no el motivo.',
  },
  {
    id: 'anii',
    label: 'ANII',
    state: 'Quienes lo presentaron renunciaron al apoyo de ANII',
    meaning:
      'En el registro de ANII figura «Desistido»: quienes lo presentaron renunciaron al apoyo. Es el estado del apoyo y no el de la empresa, que pudo seguir por su cuenta.',
  },
]

export const IDEA_SECTORS = [
  { id: 'agro', label: 'Agro' },
  { id: 'alimentos', label: 'Alimentos y bebidas' },
  { id: 'comercio', label: 'Comercio' },
  { id: 'construccion', label: 'Construcción y vivienda' },
  { id: 'cultura', label: 'Cultura y entretenimiento' },
  { id: 'educacion', label: 'Educación' },
  { id: 'empresas', label: 'Servicios para empresas' },
  { id: 'finanzas', label: 'Finanzas personales' },
  { id: 'industria', label: 'Industria y energía' },
  { id: 'mascotas', label: 'Mascotas' },
  { id: 'movilidad', label: 'Movilidad y transporte' },
  { id: 'salud', label: 'Salud y bienestar' },
  { id: 'turismo', label: 'Turismo y deporte' },
] as const satisfies readonly Term<string>[]
export type IdeaSector = (typeof IDEA_SECTORS)[number]['id']

export type IdeaDimension = 'demanda' | 'ia' | 'espacio' | 'capital' | 'permisos'
export type IdeaNote = 0 | 1 | 2 | 3

/** The rubric as the page publishes it. In every line 3 is the best for who starts today. */
export const IDEA_DIMENSIONS: readonly (Term<IdeaDimension> & {
  readonly weight: number
  readonly worst: string
  readonly best: string
})[] = [
  {
    id: 'demanda',
    label: 'Alguien lo pagaría',
    weight: 30,
    worst: 'No hay un cliente claro',
    best: 'Un cliente concreto ya paga por algo peor',
  },
  {
    id: 'ia',
    label: 'La IA hace el trabajo',
    weight: 25,
    worst: 'Es un producto físico o de laboratorio',
    best: 'Programa la herramienta y hace la tarea central',
  },
  {
    id: 'espacio',
    label: 'Queda lugar',
    weight: 20,
    worst: 'Lo dan gratis o lo dominan empresas grandes',
    best: 'No se conoce quien atienda bien a ese cliente acá',
  },
  {
    id: 'capital',
    label: 'Se arranca con poca plata',
    weight: 15,
    worst: 'Planta, laboratorio o mucho capital',
    best: 'Alcanza con una computadora',
  },
  {
    id: 'permisos',
    label: 'Sin permisos especiales',
    weight: 10,
    worst: 'Licencia sanitaria o financiera difícil',
    best: 'Nada fuera de lo común',
  },
]

export type IdeaPath = 'probar' | 'vender' | 'invertir' | 'paso'

/** What to do with the idea, from the most to the least within reach. */
export const IDEA_PATHS: readonly (Term<IdeaPath> & {
  readonly icon: string
  readonly color: string
  readonly meaning: string
})[] = [
  {
    id: 'probar',
    label: 'Para probar ahora',
    icon: 'mdi-rocket-launch-outline',
    color: 'success',
    meaning: 'La armás con poca plata y sin permisos. Falta confirmar que alguien pague.',
  },
  {
    id: 'vender',
    label: 'Primero, un cliente',
    icon: 'mdi-handshake-outline',
    color: 'primary',
    meaning: 'Construirla es fácil y venderla no: conseguí quien pague antes de programar.',
  },
  {
    id: 'invertir',
    label: 'Pide plata o permisos',
    icon: 'mdi-factory',
    color: 'warning',
    meaning: 'Equipos, laboratorio, stock o una habilitación que la IA no reemplaza.',
  },
  {
    id: 'paso',
    label: 'Pasó su momento',
    icon: 'mdi-history',
    color: 'secondary',
    meaning: 'Dependía de una moda, una regla o una plataforma que ya no está.',
  },
]

const byId = <Item extends Term<string>>(items: readonly Item[]) =>
  Object.fromEntries(items.map(item => [item.id, item])) as Record<Item['id'], Item>

export const IDEA_SOURCE = byId(IDEA_SOURCES)
export const IDEA_SECTOR = byId<Term<IdeaSector>>(IDEA_SECTORS)
export const IDEA_PATH = byId(IDEA_PATHS)

export interface IdeaSiteCheck {
  status: 'up' | 'down'
  /** YYYY-MM-DD. */
  checkedAt: string
}

/** What a card of the list needs. */
export interface IdeaRow {
  key: string
  /** Its page: `ideaPath(slug)`. */
  slug: string
  source: IdeaSourceId
  name: string
  startYear: number | null
  sector: IdeaSector
  path: IdeaPath
  /** 0 to 100. */
  score: number
  idea: string
}

/** The whole evaluation: the top ideas carry it from the start, the rest when they are opened. */
export interface IdeaDetail extends IdeaRow {
  url: string
  site: IdeaSiteCheck | null
  scores: Record<IdeaDimension, IdeaNote>
  payer: string
  whyNow: string
  firstVersion: string
  hardPart: string
  cheapTest: string
  /** YYYY-MM-DD. */
  evaluatedAt: string
}

/** A project of `incubatedprojects`, as the job writes it. */
export interface IdeaDoc extends Pick<IdeaDetail, 'key' | 'source' | 'name' | 'url' | 'startYear'> {
  pageSlug: string
  website: string | null
  accounts: string[]
  record: IdeaRecordEntry[]
  dossier: IdeaDossier | null
  site: IdeaSiteCheck | null
  listed: boolean
  score: number | null
  path: IdeaPath | null
  evaluation:
    | (Pick<
        IdeaDetail,
        | 'sector'
        | 'scores'
        | 'idea'
        | 'payer'
        | 'whyNow'
        | 'firstVersion'
        | 'hardPart'
        | 'cheapTest'
        | 'evaluatedAt'
      > & { outOfScope: boolean })
    | null
}

export interface IdeaSourceCounts {
  stopped: number
  finished: number | null
  active: number | null
}

/** The `uy` document of `incubatedprojectmetas`. */
export interface IdeaMetaDoc {
  checkedAt: string
  counts: Partial<Record<IdeaSourceId, IdeaSourceCounts>>
}

export interface IdeasResponse {
  /** Day of the last read of the sources; null before the first one. */
  checkedAt: string | null
  counts: IdeaMetaDoc['counts']
  /** The best ideas to try now, whole. */
  picks: IdeaDetail[]
  ideas: IdeaRow[]
  /** Read and left out: cannabis and betting. */
  outOfScope: number
  unavailable?: true
}

export const IDEAS_EMPTY: IdeasResponse = {
  checkedAt: null,
  counts: {},
  picks: [],
  ideas: [],
  outOfScope: 0,
}

const MAX_PICKS = 6

/** Best score first; the name breaks a tie, so the order is the same on every request. */
const byScore = (a: IdeaRow, b: IdeaRow) => b.score - a.score || a.name.localeCompare(b.name, 'es')

/** The published evaluation of a project; null when it has none or the site does not cover it. */
export function ideaDetail(doc: IdeaDoc): IdeaDetail | null {
  const { evaluation, score, path } = doc
  if (!doc.listed || !evaluation || evaluation.outOfScope || score === null || !path) return null
  return {
    key: doc.key,
    slug: doc.pageSlug,
    source: doc.source,
    name: doc.name,
    url: doc.url,
    startYear: doc.startYear,
    site: doc.site,
    score,
    path,
    sector: evaluation.sector,
    scores: evaluation.scores,
    idea: evaluation.idea,
    payer: evaluation.payer,
    whyNow: evaluation.whyNow,
    firstVersion: evaluation.firstVersion,
    hardPart: evaluation.hardPart,
    cheapTest: evaluation.cheapTest,
    evaluatedAt: evaluation.evaluatedAt,
  }
}

export function ideaRow(detail: IdeaDetail): IdeaRow {
  const { key, slug, source, name, startYear, sector, path, score, idea } = detail
  return { key, slug, source, name, startYear, sector, path, score, idea }
}

export function ideasResponse(meta: IdeaMetaDoc | null, docs: readonly IdeaDoc[]): IdeasResponse {
  const details = docs
    .map(ideaDetail)
    .filter(detail => detail !== null)
    .sort(byScore)
  return {
    checkedAt: meta?.checkedAt ?? null,
    counts: meta?.counts ?? {},
    picks: details.filter(detail => detail.path === 'probar').slice(0, MAX_PICKS),
    ideas: details.map(ideaRow),
    outOfScope: docs.filter(doc => doc.listed && doc.evaluation?.outOfScope).length,
  }
}

export const IDEA_SORTS = [
  { value: 'puntaje', title: 'Mejor puntaje' },
  { value: 'recientes', title: 'Más recientes' },
  { value: 'nombre', title: 'Nombre' },
] as const
export type IdeaSort = (typeof IDEA_SORTS)[number]['value']

/** The lists travel as one comma-joined text, like every multiple filter of the site. */
export interface IdeaFilters {
  search: string
  path: string
  sector: string
  source: string
}

export const NO_IDEA_FILTERS: Readonly<IdeaFilters> = {
  search: '',
  path: '',
  sector: '',
  source: '',
}

const SORTERS: Record<IdeaSort, (a: IdeaRow, b: IdeaRow) => number> = {
  puntaje: byScore,
  recientes: (a, b) => (b.startYear ?? 0) - (a.startYear ?? 0) || byScore(a, b),
  nombre: (a, b) => a.name.localeCompare(b.name, 'es'),
}

/** Without accents or capitals: «tecnologia» finds «Tecnología». */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export function filterIdeas(
  ideas: readonly IdeaRow[],
  filters: Readonly<IdeaFilters>,
  sort: IdeaSort = 'puntaje'
): IdeaRow[] {
  const words = plain(filters.search).split(/\s+/).filter(Boolean)
  const accepts = (chosen: string, value: string) =>
    !chosen || multiFilterList(chosen).includes(value)
  return ideas
    .filter(row => {
      if (!accepts(filters.path, row.path) || !accepts(filters.sector, row.sector)) return false
      if (!accepts(filters.source, row.source)) return false
      const text = plain(`${row.name} ${row.idea} ${IDEA_SECTOR[row.sector].label}`)
      return words.every(word => text.includes(word))
    })
    .sort(SORTERS[sort])
}

/** The values of a list with how many ideas each has, for a filter. The ones without any, out. */
export function ideaOptions(
  terms: readonly Term<string>[],
  ideas: readonly IdeaRow[],
  field: 'sector' | 'source'
): { title: string; value: string; label: string }[] {
  return terms
    .map(({ id, label }) => {
      const count = ideas.filter(row => row[field] === id).length
      return { value: id, label, title: `${label} (${count})`, count }
    })
    .filter(option => option.count > 0)
    .map(({ count: _count, ...option }) => option)
}

/** «2019 · CIE de la ORT». */
export function ideaOrigin(row: Pick<IdeaRow, 'startYear' | 'source'>): string {
  return [row.startYear, IDEA_SOURCE[row.source].label].filter(Boolean).join(' · ')
}

/** The evaluation as a brief to paste in an AI and start working on the first version. */
export function ideaBrief(idea: IdeaDetail): string {
  return [
    'Quiero evaluar y, si vale la pena, empezar este proyecto en Uruguay. Trabajo solo y con poca plata.',
    `La idea: ${idea.idea}`,
    `Quién lo pagaría: ${idea.payer}`,
    `La primera versión: ${idea.firstVersion}`,
    `Lo difícil: ${idea.hardPart}`,
    `La prueba antes de construir: ${idea.cheapTest}`,
    'Antes de programar nada, ayudame a hacer esa prueba: a quién contactar, qué mensaje mandarle, qué preguntarle y con qué resultado sigo o dejo la idea. Si algo de esto es una suposición, decímelo.',
  ].join('\n\n')
}
