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
