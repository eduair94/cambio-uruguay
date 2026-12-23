// «Tu búsqueda»: where the reader already applied and what happened, kept in THIS browser by
// `composables/useJobTracker.ts`. Shared by /conseguir-trabajo-uruguay, /llamados-publicos-uruguay and
// /donde-dejar-el-curriculum-uruguay. PURE module: no Vue or Nuxt, relative imports only.

export const JOB_TRACKER_STORAGE = 'cu_job_tracker'
/** Someone who sends ten a day for a month still fits; the oldest go first. */
const MAX_ENTRIES = 300
/** Days without an answer after which one short message is worth it. */
export const FOLLOW_UP_DAYS = 10

export const JOB_STATUSES = [
  { value: 'enviado', title: 'Mandado', icon: 'mdi-send-check-outline' },
  { value: 'respondieron', title: 'Me respondieron', icon: 'mdi-message-reply-text-outline' },
  { value: 'entrevista', title: 'Entrevista', icon: 'mdi-account-voice' },
  { value: 'cerrado', title: 'No quedé', icon: 'mdi-close-circle-outline' },
] as const
export type JobStatus = (typeof JOB_STATUSES)[number]['value']

export interface JobEntry {
  /** `llamado:44293`, `empresa:tienda-inglesa`, `propio:<name>`. */
  id: string
  name: string
  /** Where to look at it again: a page of the site or the official address. */
  href: string
  status: JobStatus
  /** The day it was sent, AAAA-MM-DD. */
  on: string
}

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max

/** Only http(s) and internal paths: what is stored ends up in an `href`. */
const isHref = (value: unknown): value is string =>
  value === '' || (isText(value, 500) && /^(?:https?:\/\/|\/(?!\/))/i.test(value))

function isEntry(value: unknown): value is JobEntry {
  const entry = value as JobEntry | null
  return (
    typeof entry === 'object' &&
    entry !== null &&
    isText(entry.id, 160) &&
    isText(entry.name, 160) &&
    isHref(entry.href) &&
    JOB_STATUSES.some(status => status.value === entry.status) &&
    /^\d{4}-\d{2}-\d{2}$/.test(entry.on)
  )
}

/** What the browser had stored, without what does not look like ours. */
export function sanitizeEntries(raw: unknown): JobEntry[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw
    .filter(isEntry)
    .filter(entry => !seen.has(entry.id) && seen.add(entry.id))
    .slice(0, MAX_ENTRIES)
    .map(({ id, name, href, status, on }) => ({ id, name, href, status, on }))
}

/** Newest first. One that was already there keeps its day and its status. */
export function addEntry(entries: readonly JobEntry[], entry: JobEntry): JobEntry[] {
  if (entries.some(item => item.id === entry.id)) return [...entries]
  return [entry, ...entries].slice(0, MAX_ENTRIES)
}

/** The id of something the reader wrote by hand: the same name is the same entry. */
export const ownEntryId = (name: string): string => `propio:${name.trim().toLowerCase()}`

const daysSince = (on: string, today: string): number =>
  Math.round((Date.parse(today) - Date.parse(on)) / 86_400_000)

/** «hoy», «ayer», «hace 12 días». */
export function sinceText(on: string, today: string): string {
  const days = daysSince(on, today)
  if (days <= 0) return 'hoy'
  return days === 1 ? 'ayer' : `hace ${days} días`
}

/** Sent a while ago and nobody answered: time for one short message, not for sending it again. */
export const needsFollowUp = (entry: JobEntry, today: string): boolean =>
  entry.status === 'enviado' && daysSince(entry.on, today) >= FOLLOW_UP_DAYS

export interface JobTally {
  sent: number
  answered: number
  interviews: number
  followUps: number
}

export function tally(entries: readonly JobEntry[], today: string): JobTally {
  const count = (matches: (entry: JobEntry) => boolean) => entries.filter(matches).length
  return {
    sent: entries.length,
    answered: count(entry => entry.status === 'respondieron' || entry.status === 'entrevista'),
    interviews: count(entry => entry.status === 'entrevista'),
    followUps: count(entry => needsFollowUp(entry, today)),
  }
}
