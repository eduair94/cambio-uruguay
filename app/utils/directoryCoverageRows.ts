import type { CoverageSource } from './directoryCoverage'

/**
 * How a directory's job reports one source it reads. Autos and motos publish exactly this
 * (`coverage.sources`); computadoras and cortadoras publish the same facts under other names and
 * map to it in one line. From here to the rows of «Fuentes y cobertura»
 * (components/directory/CoverageDialog.vue) there is one rule, written once.
 */
export interface SourceRead {
  id: string
  name: string
  /** Adverts of this source in the directory today. */
  listings: number
  /** Whether the last run read it. */
  ok: boolean
  /** When it was last read well (ISO). Null or absent: the job does not say. */
  lastReadAt?: string | null
  /**
   * For a source that is read for something other than adverts (the price of new parts, say): the
   * words shown where the count would be. Its row is always kept and never draws a bar.
   */
  badge?: string
}

export interface SourceReadFormat {
  number: (value: number) => string
  /** An ISO date as the page writes dates; an empty string when it cannot be read. */
  date: (iso: string) => string
}

/**
 * The words of a row. Spanish by default: the directories that publish source reads are
 * Spanish-only. A translated page passes its own.
 */
export interface SourceReadCopy {
  /** Under a source that was read: when. */
  readOn: (date: string) => string
  /** Under a source the last run did not read; `date` is its previous good read, or ''. */
  notRead: (date: string) => string
}

export const SOURCE_READ_COPY_ES: SourceReadCopy = {
  readOn: date => `Última lectura: ${date}`,
  notRead: date =>
    date
      ? `Sin lectura en la última corrida; la anterior fue el ${date}.`
      : 'Sin lectura en la última corrida.',
}

/**
 * One row per source that has adverts or that the last run could not read, largest first, and
 * after them the sources that carry a badge. A source that was read and brought nothing is left
 * out: there is nothing to say about it. One that was not read keeps its row and says so, with
 * whatever adverts of it are still listed.
 */
export function coverageRowsFromReads(
  reads: readonly SourceRead[],
  format: SourceReadFormat,
  copy: SourceReadCopy = SOURCE_READ_COPY_ES
): CoverageSource[] {
  return reads
    .filter(read => read.listings > 0 || !read.ok || read.badge)
    .map((read, index) => ({ read, index }))
    .sort(
      (a, b) =>
        Number(Boolean(a.read.badge)) - Number(Boolean(b.read.badge)) ||
        b.read.listings - a.read.listings ||
        a.index - b.index
    )
    .map(({ read }) => {
      const date = read.lastReadAt ? format.date(read.lastReadAt) : ''
      const row: CoverageSource = { id: read.id, name: read.name }
      if (read.badge) {
        row.badge = read.badge
      } else if (read.listings > 0) {
        row.count = format.number(read.listings)
        row.amount = read.listings
      }
      if (!read.ok) {
        row.note = copy.notRead(date)
        row.warning = true
      } else if (date) {
        row.note = copy.readOn(date)
      }
      return row
    })
}
