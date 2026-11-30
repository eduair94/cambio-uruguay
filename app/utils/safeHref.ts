/**
 * The URL, only if it is an absolute http(s) link; otherwise `undefined`.
 *
 * For an `:href` fed by stored data (a headline's `link`, a source URL): Vue escapes attribute
 * values but does not look at the scheme, so a `javascript:` or `data:` URL that reached the
 * database renders as a clickable script. With `undefined` Vue omits the attribute entirely.
 */
export function safeHref(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const raw = value.trim()
  if (!raw) return undefined
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

export interface HeadlineLink {
  title: string
  source: string
  link: string
}

/**
 * Headlines as they may be STORED: only entries with a title, `source` coerced to text and a link
 * that is not http(s) dropped to `''` (the headline stays, unlinked). The write-side half of
 * `safeHref`, for routes that persist caller-supplied headlines (`/api/analysis/backfill`).
 */
export function safeHeadlines(input: unknown): HeadlineLink[] {
  if (!Array.isArray(input)) return []
  return input.flatMap(item => {
    if (!item || typeof item !== 'object') return []
    const { title, source, link } = item as Record<string, unknown>
    if (typeof title !== 'string' || !title.trim()) return []
    return [{ title, source: typeof source === 'string' ? source : '', link: safeHref(link) ?? '' }]
  })
}
