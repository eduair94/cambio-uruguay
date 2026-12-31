// Las opciones de los tres filtros de /historico. Cada uno ofrece sólo lo que existe con los otros dos
// elegidos: con Prex marcado, «Tipo» ofrecía INTERBANCARIO, que Prex no publica, y la tabla quedaba en
// «No hay datos disponibles» (grabación del 31/12/2026).
export interface HistoricalFacetRow {
  origin: string
  code: string
  type?: string | null
}
export type HistoricalFacet = 'origin' | 'code' | 'type'
export type HistoricalSelection = Readonly<Record<HistoricalFacet, readonly string[]>>

const FACETS: readonly HistoricalFacet[] = ['origin', 'code', 'type']

const matches = (
  row: HistoricalFacetRow,
  selection: HistoricalSelection,
  skipped?: HistoricalFacet
): boolean =>
  FACETS.every(
    facet =>
      facet === skipped || !selection[facet].length || selection[facet].includes(row[facet] ?? '')
  )

export const filterHistorical = <T extends HistoricalFacetRow>(
  rows: readonly T[],
  selection: HistoricalSelection
): T[] => rows.filter(row => matches(row, selection))

/** Lo elegido se queda en la lista aunque ya no combine: si no, no se podría sacar. */
export function historicalFacetValues(
  rows: readonly HistoricalFacetRow[],
  selection: HistoricalSelection,
  facet: HistoricalFacet
): string[] {
  const found = rows.filter(row => matches(row, selection, facet)).map(row => row[facet] ?? '')
  return [...new Set([...found, ...selection[facet]])].filter(Boolean).sort()
}
