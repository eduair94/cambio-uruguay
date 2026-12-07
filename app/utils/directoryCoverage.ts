/** One row of a directory's «Fuentes y cobertura» popup (components/directory/CoverageDialog.vue). */
export interface CoverageSource {
  id: string
  name: string
  /** How many adverts it contributes, already written for the reader ("12.345"). */
  count?: string
  /** The same figure as a number, for the proportion bar. Without it the row has no bar. */
  amount?: number
  /** Instead of a count, for a source that is not read here ("Consulta externa"). */
  badge?: string
  /** The line under the name: when it was last read, or why it has no figure. */
  note?: string
  /** The note reports a problem (a source that could not be read). */
  warning?: boolean
}

/**
 * Width of a source's bar, as a percentage of the largest source. A source with adverts never
 * draws an empty bar: 2 % is the smallest sliver that still reads as "some".
 */
export function coverageShare(amount: number, largest: number): number {
  if (!(amount > 0) || !(largest > 0)) return 0
  return Math.min(100, Math.max(2, Math.round((amount / largest) * 100)))
}
