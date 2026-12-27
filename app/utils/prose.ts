// A long text stored as one string and read in small pieces: the answer first, then the lines.
//
//   'Sí, pero con un tope.\n- Cuotas: hasta doce.\n- Mora: la fija el BCU.\nEl contrato manda.'
//
// Every line is a paragraph; the lines that start with «- » make a list. It carries no other mark, so
// the same string still reads well where it is plain text: a JSON-LD answer, a search index, a test.
// `components/ProseText.vue` draws it. A text with **bold** or tables is `utils/contentBlocks.ts`.
//
// PURE module: no Vue or Nuxt.

export interface ProseItem {
  /** «Mora:», what the line is about: drawn in bold. */
  readonly label?: string
  readonly text: string
}

export type ProsePiece =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'list'; readonly items: readonly ProseItem[] }

/** A short start that ends in a colon, with no other sentence nor quote inside. */
const LABEL = /^([^:.;«»"“”()<>]{2,60}:)\s+(\S.*)$/

function proseItem(line: string): ProseItem {
  const match = LABEL.exec(line)
  return match ? { label: match[1]!, text: match[2]! } : { text: line }
}

export function parseProse(source: string): ProsePiece[] {
  const pieces: ProsePiece[] = []
  let items: ProseItem[] | null = null
  // A score that reached it as a number answered 500 for the whole page (/comparativas, 27/12/2026).
  for (const raw of String(source ?? '').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (!line.startsWith('- ')) {
      items = null
      pieces.push({ type: 'text', text: line })
      continue
    }
    if (!items) {
      items = []
      pieces.push({ type: 'list', items })
    }
    items.push(proseItem(line.slice(2).trim()))
  }
  return pieces
}
