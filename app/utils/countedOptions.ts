// The options of a filter over a list that is already in the browser: only the values that exist in it,
// each with how many rows it leaves, in the shape `DirectoryManySelect` takes. And the text search those
// lists share. PURE module: no Vue or Nuxt, relative imports only.

export interface Term<Id extends string = string> {
  readonly id: Id
  readonly label: string
}

export interface CountedOption {
  value: string
  /** The name alone: what the chip of the chosen value says. */
  label: string
  /** The name with its count: what the list says. */
  title: string
}

export const countedOptions = <Row>(
  terms: readonly Term[],
  rows: readonly Row[],
  matches: (row: Row, id: string) => boolean
): CountedOption[] =>
  terms.flatMap(({ id, label }) => {
    const count = rows.filter(row => matches(row, id)).length
    return count ? [{ value: id, label, title: `${label} (${count})` }] : []
  })

/** Without accents or capitals: «enfermeria» finds «Enfermería». */
export const foldText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** A test for «every word typed is somewhere in the text», without accents or case. */
export function textMatcher(search: string): (text: string) => boolean {
  const words = foldText(search).split(/\s+/).filter(Boolean)
  return text => {
    const haystack = foldText(text)
    return words.every(word => haystack.includes(word))
  }
}

/**
 * How every search select of the site compares what is typed (default of VAutocomplete and VCombobox).
 * Vuetify's own filter takes the text literally: «pando » (phone keyboards leave that space), «cordon»
 * and «bella union» found nothing. A single stretch is returned as a range, which Vuetify highlights.
 */
export function selectFilter(value: string, query: string): boolean | [number, number] {
  const haystack = foldText(value)
  const needle = foldText(query).trim()
  const start = haystack.indexOf(needle)
  // A letter that folds into two would shift the range: then it matches without highlight.
  if (start >= 0 && haystack.length === value.length) return [start, start + needle.length]
  return textMatcher(needle)(haystack)
}
