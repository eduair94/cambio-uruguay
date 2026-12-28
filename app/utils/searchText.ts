// The free-text filter of the directories (`?q=`) as a regular expression, for Mongo and for the
// previews that filter in memory. PURE module.

const ACCENTS: Readonly<Record<string, string>> = {
  a: '[aáàä]',
  e: '[eéèë]',
  i: '[iíìï]',
  o: '[oóòö]',
  u: '[uúùü]',
  n: '[nñ]',
}

/** A reader's text as a literal, with or without its accents. To be used with the `i` option. */
export function textPattern(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/[aeioun]/g, letter => ACCENTS[letter]!)
}

/** The words a directory looks for: a cap, because each one is read against every advert. */
export const textWords = (text: string): string[] => text.split(/\s+/).filter(Boolean).slice(0, 8)

/**
 * Every word of the text, in any order: "lenovo i5" has to find "Notebook i5 8GB Lenovo", which the
 * phrase as typed did not. One expression, so it stays a single condition on its field.
 */
export function allWordsPattern(text: string): string {
  const words = textWords(text)
  return words.length > 1
    ? `^${words.map(word => `(?=.*${textPattern(word)})`).join('')}`
    : textPattern(text.trim())
}
