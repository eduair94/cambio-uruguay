// The two marks an article stored as data may carry inside a sentence: **bold** and [text](link).
// Parsed to tokens and drawn by `components/RichText.vue`, so no stored text ever reaches `v-html`.
//
// PURE module: no Vue or Nuxt.

export type RichToken =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'bold'; readonly text: string }
  | { readonly type: 'link'; readonly text: string; readonly href: string }

const MARK = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^()\s]+)\)/g

/** Only a path of this site, an absolute https address or a phone to dial is a link. */
export function isSafeHref(href: string): boolean {
  if (/^tel:\*?\d{3,15}$/.test(href)) return true
  if (/^\/(?!\/)\S*$/.test(href)) return true
  if (!/^https:\/\/\S+$/.test(href)) return false
  try {
    return new URL(href).hostname.includes('.')
  } catch {
    return false
  }
}

export function parseRichText(source: string): RichToken[] {
  const tokens: RichToken[] = []
  let last = 0
  for (const match of source.matchAll(MARK)) {
    if (match.index > last) tokens.push({ type: 'text', text: source.slice(last, match.index) })
    const [, bold, label, href] = match
    if (bold !== undefined) tokens.push({ type: 'bold', text: bold })
    else if (isSafeHref(href!)) tokens.push({ type: 'link', text: label!, href: href! })
    // An address that is not allowed keeps its words and loses the link.
    else tokens.push({ type: 'text', text: label! })
    last = match.index + match[0].length
  }
  if (last < source.length) tokens.push({ type: 'text', text: source.slice(last) })
  return tokens
}

/** Every address written in a text, allowed or not: what a validator has to look at. */
export function richTextLinks(source: string): string[] {
  return [...source.matchAll(MARK)].flatMap(match => (match[3] ? [match[3]] : []))
}

/** The text without its marks: for a description, a feed or a length. */
export function plainRichText(source: string): string {
  return source.replace(MARK, (_, bold, label) => bold ?? label)
}
