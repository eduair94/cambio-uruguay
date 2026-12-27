/**
 * The filters of a search as the page itself shows them (components/directory/FilterChips.vue), for the
 * card and the message of «Compartir». Read from the page and not rebuilt from the address: every
 * directory names its own filters, and a page translated by machine already has them in the language
 * the reader sees. A filter the page shows in short (a select with «10.000–15.000») says its full name in
 * the attribute. PURE module except for the `root` it reads.
 */
export function pageShareFilters(root: ParentNode = document): string[] {
  const labels = Array.from(
    root.querySelectorAll('[data-share-filter]'),
    filter =>
      filter.getAttribute('data-share-filter') ||
      Array.from(filter.children, part => part.textContent?.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(' · ')
  )
  return [...new Set(labels.filter(Boolean))]
}

/** «SUV · Desde 2022 · Hasta US$ 25.000», whole filters only: past the limit it says how many are left. */
export function joinShareFilters(labels: readonly string[], maxLength: number): string {
  let text = labels.join(' · ')
  for (let count = labels.length - 1; count > 0 && text.length > maxLength; count--)
    text = `${labels.slice(0, count).join(' · ')} · +${labels.length - count}`
  return text.length > maxLength ? '' : text
}
