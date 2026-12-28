// The questions of the site come in two shapes: `{ question, answer }` (`FaqItem`, what a new
// catalogue writes) and `{ q, a }` (the older ones). `FaqPanels` draws both through this function.

export interface FaqSource {
  label: string
  url: string
  /** Who publishes it, when the label alone does not say it. */
  publisher?: string
}

interface FaqExtras {
  id?: string
  /** The answer in one line, under the question: read without opening it. */
  short?: string
  link?: { to: string; label: string }
  source?: FaqSource
  /** Only the address of the official page, without a name. */
  sourceUrl?: string
}

export type FaqInput =
  ({ question: string; answer: string } & FaqExtras) | ({ q: string; a: string } & FaqExtras)

export interface FaqEntry {
  id?: string
  question: string
  answer: string
  short?: string
  link?: { to: string; label: string }
  source?: { label: string; url: string }
}

function sourceOf({ source, sourceUrl }: FaqExtras): FaqEntry['source'] {
  if (source) {
    const label = source.publisher ? `${source.label} — ${source.publisher}` : source.label
    return { label, url: source.url }
  }
  return sourceUrl ? { label: 'Fuente oficial', url: sourceUrl } : undefined
}

export function faqEntries(items: readonly FaqInput[]): FaqEntry[] {
  return items.map(item => ({
    id: item.id,
    question: 'q' in item ? item.q : item.question,
    answer: 'q' in item ? item.a : item.answer,
    short: item.short,
    link: item.link,
    source: sourceOf(item),
  }))
}
