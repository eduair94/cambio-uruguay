// Model text → safe HTML for the /asistente-ia chat, with marked alone: raw HTML and images are
// dropped, links survive only as http(s) and open in a new tab, headings shrink to h3/h4. No DOM
// is needed (DOMPurify on the server would pull jsdom into the bundle for a client-only chat).
import { Marked, type Tokens } from 'marked'
import { labelTableCells } from './markdownTables'

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const chatMarked = new Marked({
  gfm: true,
  breaks: true,
  async: false,
  renderer: {
    html() {
      return ''
    },
    image() {
      return ''
    },
    link(
      this: { parser: { parseInline(tokens: Tokens.Generic[]): string } },
      { href, tokens }: Tokens.Link
    ) {
      const text = this.parser.parseInline(tokens)
      if (!/^https?:\/\//i.test(href)) return text
      return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer nofollow">${text}</a>`
    },
    heading(
      this: { parser: { parseInline(tokens: Tokens.Generic[]): string } },
      { tokens, depth }: Tokens.Heading
    ) {
      const level = Math.max(3, Math.min(4, depth))
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>`
    },
  },
})

const SITE = 'https?:\\/\\/(?:www\\.)?cambio-uruguay\\.com'
/** `[text](url)`, with the url in angle brackets or followed by a title too. */
const SITE_LINK = new RegExp(
  `\\[([^[\\]\\n]+)\\]\\(<?${SITE}(\\/[^\\s()>[?#]*)(?:[?#][^\\s()>[]*)?>?(?:\\s+["'][^"'\\n]*["'])?\\)`,
  'gi'
)
/** An address on its own, which marked turns into a link. */
const SITE_ADDRESS = new RegExp(
  `${SITE}(\\/[^\\s<>()[\\]?#*|"'\`]*)(?:[?#][^\\s<>()[\\]*|"'\`]*)?`,
  'gi'
)

/** Without the punctuation of the sentence it ends (a loop: `[.,]+$` is quadratic on a run of dots). */
function withoutStops(address: string): string {
  let end = address.length
  while (end && '.,;:!'.includes(address[end - 1]!)) end--
  return address.slice(0, end)
}

/**
 * An answer without the links to pages of the site that do not exist: the model sometimes makes up a
 * likely address («/hogar»), and a 404 is worse than its text alone. Files and the API are not pages.
 * An address on its own has no text to keep, so it becomes the home page.
 */
export function withoutDeadLinks(markdown: string, isPage: (path: string) => boolean): string {
  const exists = (path: string) =>
    /^\/(?:api|feeds|descargas)\/|\.[a-z\d]{2,5}$/i.test(path) || isPage(path)
  return markdown
    .replace(SITE_LINK, (link, text: string, path: string) => (exists(path) ? link : text))
    .replace(SITE_ADDRESS, (address: string, path: string) => {
      const end = address.slice(withoutStops(address).length)
      return exists(withoutStops(path)) ? address : `https://cambio-uruguay.com${end}`
    })
}

export function renderChatMarkdown(text: string): string {
  return labelTableCells(chatMarked.parse(text) as string)
}
