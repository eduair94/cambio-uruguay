// Tables that come from Markdown (the newsletter's reading, the assistant, the AI analysis) reach the
// page through `v-html`, so nobody writes their `data-label`. This does it, for the container's
// `cu-mobile-cards` (assets/css/responsive-tables.css) to stack the rows instead of sliding them.

import { stripTags } from './stripTags'

/** An opening tag as a serializer writes it: its values between double quotes. */
const OPENING_TAG = /<[a-z](?:[^<>"]|"[^"]*")*>/gi

/**
 * The same HTML with `<` and `>` escaped inside the quoted values, as browsers write them since 2025.
 * The patterns below read tags by those two signs: one inside a value would put the label, which is
 * text of the page, out of its quotes.
 */
const escapeQuotedValues = (html: string) =>
  html.replace(OPENING_TAG, tag =>
    tag.replace(/"[^"]*"/g, value => value.replace(/</g, '&lt;').replace(/>/g, '&gt;'))
  )

/**
 * Gives each cell its column's header as `data-label`, in every table of an already sanitised HTML.
 * The first column is the row's name and carries no label.
 */
export function labelTableCells(html: string): string {
  return escapeQuotedValues(html).replace(/<table[^>]*>[\s\S]*?<\/table>/g, table => {
    const labels = [...table.matchAll(/<th(?:\s[^>]*)?>([\s\S]*?)<\/th>/g)].map((match, index) =>
      index === 0 ? '' : stripTags(match[1]!).replace(/"/g, '&quot;').trim()
    )
    return table.replace(/<tr[^>]*>[\s\S]*?<\/tr>/g, row => {
      let column = 0
      return row.replace(
        /<td((?:\s[^>]*)?)>/g,
        (_, attributes: string) => `<td${attributes} data-label="${labels[column++] ?? ''}">`
      )
    })
  })
}
