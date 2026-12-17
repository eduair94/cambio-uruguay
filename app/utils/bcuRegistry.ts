// El registro de casas de cambio y empresas de servicios financieros habilitadas por el Banco
// Central, tal como lo sirve `GET /bcu-registry` del API (`classes/bcuregistry/api.ts`), y lo que
// la página `/casas-de-cambio-habilitadas-bcu` necesita para leerlo: filtros, etiquetas de los
// cambios y la validación de forma que usa la ruta de Nitro antes de confiar en la respuesta.
//
// PURO (sin Vue ni Nuxt, sin imports) para que vitest lo cargue tal cual y la ruta del servidor lo
// importe con una ruta relativa. Los tipos son una copia a mano de los del API: el app no importa
// nada de la raíz del monorepo.

export type RegistryCategory = 'casa' | 'esf'

export type RatesSource =
  'none' | 'web' | 'instagram' | 'facebook' | 'whatsapp' | 'phone' | 'app' | 'other'

export type ResearchStatus = 'operating' | 'closed' | 'unknown' | 'not_retail'

/** Lo que una persona averiguó a mano de un habilitado que el sitio todavía no cotiza. */
export interface RegistryResearch {
  brand?: string
  website?: string
  instagram?: string
  facebook?: string
  googleMaps?: string
  ratesSource: RatesSource
  ratesUrl?: string
  status: ResearchStatus
  origin?: string
  /** `AAAA-MM-DD`. */
  checkedAt: string
  notes?: string
}

export interface RegistryBranch {
  n: string
  name: string
  address: string
  locality: string
  department: string
  phone: string
  hours: string
  notes: string
  status: 'active' | 'closed'
  firstSeenAt: string
  closedSeenAt: string | null
  lat: number | null
  lng: number | null
}

export interface RegistryInstitution {
  nroinst: string
  category: RegistryCategory
  name: string
  razonSocial: string
  nombreFantasia: string
  address: string
  phone: string
  website: string
  email: string
  status: 'active' | 'removed'
  firstSeenAt: string
  removedAt: string | null
  bcuUrl: string
  /** La clave de la casa en el sitio, si el sitio la sigue. */
  origin: string | null
  /** Si el sitio publica su cotización. */
  hasRates: boolean
  research: RegistryResearch | null
  branches: RegistryBranch[]
}

export type RegistryEventType =
  | 'institution_added'
  | 'institution_removed'
  | 'institution_returned'
  | 'institution_changed'
  | 'branch_opened'
  | 'branch_closed'
  | 'branch_reopened'
  | 'branch_moved'

export interface RegistryEvent {
  at: string
  nroinst: string
  category: RegistryCategory
  name: string
  type: RegistryEventType
  branch?: { n: string; name: string; address: string; locality: string; department: string }
  field?: string
  from?: string
  to?: string
}

export interface RegistryCounts {
  active: number
  tracked: number
  withRates: number
  untracked: number
  removed: number
  branchesActive: number
}

export interface RegistryResponse {
  /** La última lectura del registro del BCU; `null` = todavía no hay ninguna. */
  updatedAt: string | null
  /** La primera lectura: desde ese día se llevan los cambios. */
  baselineAt: string | null
  counts: RegistryCounts
  institutions: RegistryInstitution[]
  events: RegistryEvent[]
}

/** Las dos listas oficiales del BCU de donde sale el registro. */
export const BCU_OFFICIAL_LISTS = Object.freeze([
  {
    label: 'Casas de cambio (Banco Central del Uruguay)',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/casas_cambio.aspx',
  },
  {
    label: 'Empresas de servicios financieros (Banco Central del Uruguay)',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/emp_Serv_Fin_Lst.aspx',
  },
])

/** La respuesta de cuando no hay registro: la página la dibuja como «todavía no hay lectura». */
export function emptyRegistry(): RegistryResponse {
  return {
    updatedAt: null,
    baselineAt: null,
    counts: { active: 0, tracked: 0, withRates: 0, untracked: 0, removed: 0, branchesActive: 0 },
    institutions: [],
    events: [],
  }
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isString = (value: unknown): value is string => typeof value === 'string'

function isInstitution(value: unknown): value is RegistryInstitution {
  return (
    isPlainObject(value) &&
    isString(value.nroinst) &&
    (value.category === 'casa' || value.category === 'esf') &&
    isString(value.name) &&
    (value.status === 'active' || value.status === 'removed') &&
    typeof value.hasRates === 'boolean' &&
    Array.isArray(value.branches) &&
    value.branches.every(branch => isPlainObject(branch) && isString(branch.n))
  )
}

function isEvent(value: unknown): value is RegistryEvent {
  return isPlainObject(value) && isString(value.at) && isString(value.type) && isString(value.name)
}

/**
 * ¿La respuesta del API tiene la forma del registro? Una respuesta a medias (sin `counts`, con una
 * institución sin sucursales) no se dibuja: la página afirmaría cifras que no salen de la lectura.
 */
export function isRegistryResponse(value: unknown): value is RegistryResponse {
  if (!isPlainObject(value)) return false
  if (value.updatedAt !== null && !isString(value.updatedAt)) return false
  if (value.baselineAt !== null && !isString(value.baselineAt)) return false
  const counts = value.counts
  if (!isPlainObject(counts)) return false
  const keys: (keyof RegistryCounts)[] = [
    'active',
    'tracked',
    'withRates',
    'untracked',
    'removed',
    'branchesActive',
  ]
  if (!keys.every(key => typeof counts[key] === 'number')) return false
  return (
    Array.isArray(value.institutions) &&
    value.institutions.every(isInstitution) &&
    Array.isArray(value.events) &&
    value.events.every(isEvent)
  )
}

/** Si hay una lectura que publicar: alguna vez se leyó y trajo habilitados. */
export function hasRegistryData(registry: RegistryResponse | null | undefined): boolean {
  return Boolean(registry?.updatedAt) && (registry?.institutions.length ?? 0) > 0
}

export const REGISTRY_CATEGORY_LABEL: Record<RegistryCategory, string> = {
  casa: 'Casa de cambio',
  esf: 'Servicios financieros',
}

/** Las sucursales que el BCU lista hoy. */
export const registryActiveBranches = (institution: RegistryInstitution): RegistryBranch[] =>
  institution.branches.filter(branch => branch.status === 'active')

/** Departamentos de sus sucursales activas, sin repetir, en orden alfabético. */
export function institutionDepartments(institution: RegistryInstitution): string[] {
  const names = new Set(
    registryActiveBranches(institution)
      .map(branch => registryDepartmentName(branch.department))
      .filter(Boolean)
  )
  return [...names].sort((a, b) => a.localeCompare(b, 'es'))
}

/** «MONTEVIDEO» y «montevideo» se leen igual; «Cerro Largo» queda «Cerro Largo». */
export function registryDepartmentName(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  return clean
    .toLocaleLowerCase('es')
    .split(' ')
    .map(word => (word ? word[0]!.toLocaleUpperCase('es') + word.slice(1) : word))
    .join(' ')
}

/** Todos los departamentos con al menos una sucursal activa de algún habilitado. */
export function registryDepartments(institutions: readonly RegistryInstitution[]): string[] {
  const names = new Set(institutions.flatMap(institutionDepartments))
  return [...names].sort((a, b) => a.localeCompare(b, 'es'))
}

/** Un punto del mapa para una sucursal de un habilitado que el sitio no cotiza. */
export interface RegistryMapPoint {
  network: 'bcu'
  id: string
  /** La institución, para enlazar su ficha. */
  nroinst: string
  name: string
  label: string
  address: string
  locality: string
  dept: string
  phone: string
  hours: string
  lat: number
  lng: number
}

/**
 * Las sucursales de los habilitados por el BCU que el sitio no cotiza, para dibujarlas en `/mapa`
 * aparte de las que tienen precio. Sólo las que el BCU lista hoy y tienen punto; quedan afuera los
 * dados de baja, los que el sitio ya sigue (ésos ya están en el mapa con su cotización) y los que lo
 * averiguado a mano dice que cerraron o no atienden al público.
 */
export function registryMapPoints(
  registry: RegistryResponse | null | undefined
): RegistryMapPoint[] {
  const points: RegistryMapPoint[] = []
  for (const institution of registry?.institutions ?? []) {
    if (institution.status !== 'active' || institution.origin) continue
    const researched = institution.research?.status
    if (researched === 'closed' || researched === 'not_retail') continue
    const name = registryDisplayName(institution)
    for (const branch of registryActiveBranches(institution)) {
      const { lat, lng } = branch
      if (typeof lat !== 'number' || typeof lng !== 'number') continue
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
      points.push({
        network: 'bcu',
        id: `bcu-${institution.nroinst}-${branch.n}`,
        nroinst: institution.nroinst,
        name,
        label: name,
        address: branch.address.trim(),
        locality: registryDepartmentName(branch.locality),
        dept: registryDepartmentName(branch.department),
        phone: branch.phone.trim(),
        hours: branch.hours.trim(),
        lat,
        lng,
      })
    }
  }
  return points
}

export type RatesFilter = 'all' | 'with' | 'without'

export interface RegistryFilters {
  category: RegistryCategory | 'all'
  rates: RatesFilter
  /** Un departamento de `registryDepartments`, o vacío para todos. */
  department: string
  query: string
}

const normalizeRegistryText = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase()

/** Los habilitados que pasan los filtros. Sólo los activos: los dados de baja van en los cambios. */
export function filterRegistry(
  institutions: readonly RegistryInstitution[],
  filters: RegistryFilters
): RegistryInstitution[] {
  const words = normalizeRegistryText(filters.query).split(' ').filter(Boolean)
  return institutions.filter(institution => {
    if (institution.status !== 'active') return false
    if (filters.category !== 'all' && institution.category !== filters.category) return false
    if (filters.rates === 'with' && !institution.hasRates) return false
    if (filters.rates === 'without' && institution.hasRates) return false
    if (filters.department && !institutionDepartments(institution).includes(filters.department))
      return false
    if (!words.length) return true
    const haystack = normalizeRegistryText(
      [
        institution.name,
        institution.nombreFantasia,
        institution.razonSocial,
        institution.research?.brand ?? '',
        ...registryActiveBranches(institution).flatMap(branch => [
          branch.name,
          branch.address,
          branch.locality,
          branch.department,
        ]),
      ].join(' ')
    )
    return words.every(word => haystack.includes(word))
  })
}

/**
 * El orden de la lista: primero los que tienen cotización en el sitio (es lo que el lector vino a
 * comparar), después el resto, y dentro de cada grupo por nombre.
 */
export function sortRegistry(institutions: readonly RegistryInstitution[]) {
  return [...institutions].sort(
    (a, b) =>
      Number(b.hasRates) - Number(a.hasRates) ||
      registryDisplayName(a).localeCompare(registryDisplayName(b), 'es')
  )
}

/** El nombre con que la gente conoce al habilitado: la marca averiguada, el de fantasía o el del BCU. */
export function registryDisplayName(institution: RegistryInstitution): string {
  return (
    institution.research?.brand?.trim() ||
    institution.nombreFantasia.trim() ||
    institution.name.trim() ||
    institution.razonSocial.trim()
  )
}

/** El sitio web con protocolo, o vacío si lo que vino no parece una dirección. */
export function registryWebsiteUrl(raw: string | undefined): string {
  const clean = (raw ?? '').trim()
  if (!clean || /\s/.test(clean) || !/\.[a-z]{2,}/i.test(clean)) return ''
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`
}

/** Dónde publica sus precios, según lo averiguado. */
export const REGISTRY_RATES_SOURCE_LABEL: Record<RatesSource, string> = {
  none: 'No encontramos dónde publica sus precios',
  web: 'Publica sus precios en su sitio web',
  instagram: 'Publica sus precios en Instagram',
  facebook: 'Publica sus precios en Facebook',
  whatsapp: 'Da sus precios por WhatsApp',
  phone: 'Da sus precios por teléfono',
  app: 'Publica sus precios en su aplicación',
  other: 'Publica sus precios en otro lado',
}

export const REGISTRY_RESEARCH_STATUS_LABEL: Record<ResearchStatus, string> = {
  operating: 'Atiende al público',
  closed: 'Parece cerrada',
  unknown: 'No pudimos confirmar si atiende',
  not_retail: 'No atiende al público en mostrador',
}

/** `2026-12-11T…` → «11/12/2026», en hora de Montevideo. Vacío si la fecha no se lee. */
export function formatRegistryDay(iso: string | null | undefined): string {
  if (!iso) return ''
  // Un `AAAA-MM-DD` suelto es un día, no un instante: leído como UTC caería el día anterior.
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (day) return `${day[3]}/${day[2]}/${day[1]}`
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('es-UY', {
    timeZone: 'America/Montevideo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date)
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? ''
  return `${part('day')}/${part('month')}/${part('year')}`
}

export const REGISTRY_EVENT_LABEL: Record<RegistryEventType, string> = {
  institution_added: 'Nueva habilitación',
  institution_removed: 'Dejó de figurar',
  institution_returned: 'Volvió a figurar',
  institution_changed: 'Cambió un dato',
  branch_opened: 'Sucursal nueva',
  branch_closed: 'Sucursal cerrada',
  branch_reopened: 'Sucursal reabierta',
  branch_moved: 'Sucursal mudada',
}

const FIELD_LABEL: Record<string, string> = {
  name: 'el nombre',
  razonSocial: 'la razón social',
  nombreFantasia: 'el nombre de fantasía',
  address: 'la dirección',
  phone: 'el teléfono',
  website: 'el sitio web',
  email: 'el correo',
}

/** Una línea que cuenta el cambio, para la tabla de cambios recientes. */
export function registryEventDetail(event: RegistryEvent): string {
  const where = event.branch
    ? [event.branch.name, event.branch.address, registryDepartmentName(event.branch.department)]
        .map(part => part?.trim())
        .filter(Boolean)
        .join(', ')
    : ''
  switch (event.type) {
    case 'institution_added':
      return `Aparece en la lista de ${event.category === 'casa' ? 'casas de cambio' : 'empresas de servicios financieros'} del BCU.`
    case 'institution_removed':
      return 'Ya no aparece en la lista del BCU.'
    case 'institution_returned':
      return 'Aparece de nuevo en la lista del BCU.'
    case 'institution_changed': {
      const field = FIELD_LABEL[event.field ?? ''] ?? 'un dato'
      return event.from && event.to
        ? `Cambió ${field}: de «${event.from}» a «${event.to}».`
        : `Cambió ${field}.`
    }
    case 'branch_moved':
      return event.from && event.to
        ? `De «${event.from}» a «${event.to}».`
        : where || 'Cambió la dirección.'
    default:
      return where
  }
}

/** Los cambios, del más nuevo al más viejo. */
export function sortRegistryEvents(events: readonly RegistryEvent[]): RegistryEvent[] {
  return [...events].sort((a, b) => b.at.localeCompare(a.at))
}
