// A small PDF writer for one-column text documents: paragraphs, wrapped, over as many A4 pages as they
// need. It exists so that /hacer-curriculum-uruguay can hand over a real file built in the browser: the
// text can be selected and read by the programs that sort applications, it weighs a few KB (some forms
// refuse more than 1 MB) and nothing is sent anywhere. PURE module: no Vue or Nuxt, relative imports only.
//
// It uses the standard Helvetica every PDF reader has, so no font travels in the file. That covers what is
// written in Spanish and Portuguese; a character outside that set (an emoji) is left out.

export interface PdfParagraph {
  readonly text: string
  /** In points. */
  readonly size: number
  readonly bold?: boolean
  /** Space over it, in points; ignored at the top of a page. */
  readonly before?: number
  /** Hangs from a bullet. */
  readonly bullet?: boolean
  /** A thin line under it: the headings. */
  readonly rule?: boolean
}

const PAGE = { width: 595, height: 842, margin: 56 } as const
const LINE_HEIGHT = 1.35
const BULLET_INDENT = 12
const USABLE_WIDTH = PAGE.width - 2 * PAGE.margin

// Adobe's metrics for Helvetica, characters 32 to 126, in thousandths of the size.
const REGULAR =
  '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'
const BOLD =
  '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'
const widths = (table: string): readonly number[] => table.split(' ').map(Number)
const WIDTHS = { regular: widths(REGULAR), bold: widths(BOLD) }
const DEFAULT_WIDTH = 556

/** The characters WinAnsi keeps outside Latin-1, with their code. */
const EXTRA_CODES: Readonly<Record<string, number>> = {
  '€': 0x80,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
}

/** The code of a character in the file, or `null` when Helvetica does not have it. */
function charCode(char: string): number | null {
  const code = char.codePointAt(0)!
  if ((code >= 32 && code <= 126) || (code >= 161 && code <= 255)) return code
  return EXTRA_CODES[char] ?? null
}

/** What can be written: composed accents, plain spaces and nothing the font lacks. */
function printable(text: string): string {
  return [...text.normalize('NFC').replace(/\s+/g, ' ')]
    .filter(char => charCode(char) !== null)
    .join('')
    .trim()
}

function textWidth(text: string, size: number, bold: boolean): number {
  const table = bold ? WIDTHS.bold : WIDTHS.regular
  let total = 0
  for (const char of text) {
    // An accented letter is as wide as its base, except the narrow «i».
    const base = char.normalize('NFD')[0]!
    const own = table[base.charCodeAt(0) - 32] ?? DEFAULT_WIDTH
    total += base !== char && base === 'i' ? 278 : own
  }
  return (total * size) / 1000
}

/** Splits a word wider than the line (an endless address) so it never runs off the page. */
function breakWord(word: string, width: number, size: number, bold: boolean): string[] {
  const parts: string[] = []
  let part = ''
  for (const char of word) {
    if (part && textWidth(part + char, size, bold) > width) {
      parts.push(part)
      part = ''
    }
    part += char
  }
  return part ? [...parts, part] : parts
}

function wrap(text: string, width: number, size: number, bold: boolean): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ').flatMap(item => breakWord(item, width, size, bold))) {
    const next = line ? `${line} ${word}` : word
    if (line && textWidth(next, size, bold) > width) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  return line ? [...lines, line] : lines
}

/** A text as a PDF string: its own signs escaped and everything outside ASCII in octal. */
function pdfString(text: string): string {
  const escaped = [...text].map(char => {
    const code = charCode(char)!
    if (code > 126) return `\\${code.toString(8).padStart(3, '0')}`
    return /[()\\]/.test(char) ? `\\${char}` : char
  })
  return `(${escaped.join('')})`
}

/** Metadata goes in UTF-16, so the title keeps any letter. */
const pdfTitle = (text: string): string =>
  `<FEFF${Array.from({ length: text.length }, (_, index) =>
    text.charCodeAt(index).toString(16).toUpperCase().padStart(4, '0')
  ).join('')}>`

const point = (value: number): string => String(Math.round(value * 100) / 100)

/** The drawing instructions of each page. */
function layout(paragraphs: readonly PdfParagraph[]): string[] {
  const pages: string[][] = [[]]
  const top = PAGE.height - PAGE.margin
  let y = top

  for (const { text, size, bold = false, before = 0, bullet = false, rule = false } of paragraphs) {
    const clean = printable(text)
    if (!clean) continue
    const indent = bullet ? BULLET_INDENT : 0
    const height = size * LINE_HEIGHT
    const lines = wrap(clean, USABLE_WIDTH - indent, size, bold)
    if (y < top) y -= before
    lines.forEach((line, index) => {
      // A heading never stays alone at the foot of a page.
      const needed = rule ? height * 3 : height
      if (y - needed < PAGE.margin) {
        pages.push([])
        y = top
      }
      y -= height
      const draw = (x: number, value: string) =>
        `BT /${bold ? 'F2' : 'F1'} ${point(size)} Tf ${point(x)} ${point(y)} Td ${pdfString(value)} Tj ET`
      const page = pages.at(-1)!
      if (bullet && index === 0) page.push(draw(PAGE.margin, '•'))
      page.push(draw(PAGE.margin + indent, line))
    })
    if (rule) {
      y -= 4
      pages
        .at(-1)!
        .push(
          `0.6 G 0.5 w ${PAGE.margin} ${point(y)} m ${PAGE.width - PAGE.margin} ${point(y)} l S`
        )
    }
  }
  return pages.map(page => page.join('\n'))
}

/** How many pages the document takes. */
export const pdfPageCount = (paragraphs: readonly PdfParagraph[]): number =>
  layout(paragraphs).length

/** The whole file. Every byte is ASCII, so a position in the text is a position in the file. */
export function pdfDocument(title: string, paragraphs: readonly PdfParagraph[]): string {
  const pages = layout(paragraphs)
  const FIRST_PAGE = 6
  const pageId = (index: number) => FIRST_PAGE + index * 2
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (es-UY) >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages
      .map((_, index) => `${pageId(index)} 0 R`)
      .join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Title ${pdfTitle(title)} >>`,
    ...pages.flatMap((content, index) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId(index) + 1} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ]),
  ]

  let file = '%PDF-1.4\n'
  const positions = objects.map((object, index) => {
    const position = file.length
    file += `${index + 1} 0 obj\n${object}\nendobj\n`
    return position
  })
  const table = file.length
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  file += positions.map(position => `${String(position).padStart(10, '0')} 00000 n \n`).join('')
  return `${file}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${table}\n%%EOF\n`
}
