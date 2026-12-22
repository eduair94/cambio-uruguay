// Tables that come from Markdown (the newsletter's reading, the assistant, the AI analysis) reach the
// page through `v-html`, so nobody writes their `data-label`. This does it, for the container's
// `cu-mobile-cards` (assets/css/responsive-tables.css) to stack the rows instead of sliding them.

/**
 * Gives each cell its column's header as `data-label`, in every table of an already sanitised HTML.
 * The first column is the row's name and carries no label.
 */
export function labelTableCells(html: string): string {
  return html.replace(/<table[^>]*>[\s\S]*?<\/table>/g, table => {
    const labels = [...table.matchAll(/<th(?:\s[^>]*)?>([\s\S]*?)<\/th>/g)].map((match, index) =>
      index === 0
        ? ''
        : match[1]!
            .replace(/<[^>]+>/g, '')
            .replace(/"/g, '&quot;')
            .trim()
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
