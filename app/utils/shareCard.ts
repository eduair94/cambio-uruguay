import { roundRect } from './canvasShapes'

/** Draw only explicitly shared public text. No page screenshot, external image or private state. */
export interface ShareCardContent {
  title: string
  description: string
  /** The filters of a search, one label each. They take the place of the description. */
  filters?: readonly string[]
  url: string
  footer: string
}

export interface ShareCardPill {
  /** One line, or more when the filter is a list wider than the card («Sin Pocitos, Cordón, …»). */
  lines: string[]
  x: number
  y: number
  width: number
  height: number
}
/** Font sizes of the filters, from the biggest: three fill the card and twenty still fit in it. */
const PILL_SIZES = [40, 36, 32, 28, 25, 22] as const
const PILL_GAP = 14
const pillPadding = (size: number) => Math.round(size * 0.6)
const pillLine = (size: number) => Math.round(size * 1.3)
const pillHeight = (size: number, lines: number) =>
  Math.round(size * 1.6) + (lines - 1) * pillLine(size)

/**
 * Every filter in the biggest letter that fits the box, in rows, and whole: one wider than a row goes on
 * in the next line of its own pill. When not even the smallest letter fits, the longest lists are cut first
 * («Pocitos, Cordón…») and only then does the last pill say how many are left («+3»): a filter never goes
 * missing without a word.
 */
export function layoutSharePills(
  labels: readonly string[],
  measure: (text: string, size: number) => number,
  width: number,
  height: number
): { size: number; pills: ShareCardPill[] } {
  const place = (texts: readonly string[], size: number, maxLines = Infinity) => {
    const pad = pillPadding(size) * 2
    let x = 0
    let y = 0
    let row = 0
    const pills = texts.map(label => {
      const lines = wrapCardText(label, value => measure(value, size), width - pad, maxLines)
      const widest = Math.max(0, ...lines.map(line => measure(line, size)))
      const box = Math.min(width, Math.ceil(widest) + pad)
      if (x && x + box > width) {
        x = 0
        y += row + PILL_GAP
        row = 0
      }
      const pill = { lines, x, y, width: box, height: pillHeight(size, lines.length) }
      x += box + PILL_GAP
      row = Math.max(row, pill.height)
      return pill
    })
    return { pills, fits: y + row <= height }
  }
  for (const size of PILL_SIZES) {
    const { pills, fits } = place(labels, size)
    if (fits) return { size, pills }
  }
  const size = PILL_SIZES[PILL_SIZES.length - 1]!
  const room = 1 + Math.floor((height - pillHeight(size, 1)) / pillLine(size))
  for (let lines = room; lines > 0; lines--) {
    const { pills, fits } = place(labels, size, lines)
    if (fits) return { size, pills }
  }
  for (let count = labels.length - 1; count > 0; count--) {
    const { pills, fits } = place([...labels.slice(0, count), `+${labels.length - count}`], size)
    if (fits) return { size, pills }
  }
  return { size, pills: place(labels.slice(0, 1), size, room).pills }
}

export function wrapCardText(
  text: string,
  measure: (text: string) => number,
  width: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (measure(candidate) <= width) {
      line = candidate
    } else {
      if (line) lines.push(line)
      line = word
      // Long unbroken titles must fit too, without making the card's type smaller.
      while (measure(line) > width && line.length > 1) {
        let count = line.length - 1
        while (count > 1 && measure(line.slice(0, count)) > width) count--
        lines.push(line.slice(0, count))
        line = line.slice(count)
      }
    }
  }
  if (line) lines.push(line)
  if (lines.length <= maxLines) return lines
  const clipped = lines.slice(0, maxLines)
  let last = clipped[maxLines - 1] || ''
  while (last && measure(`${last}…`) > width) last = last.slice(0, -1)
  clipped[maxLines - 1] = `${last}…`
  return clipped
}

export async function renderShareCard(content: ShareCardContent): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  // Uses the brand's permanent navy + white treatment, independently of the reader's theme.
  ctx.fillStyle = '#121a2e'
  ctx.fillRect(0, 0, 1200, 630)
  ctx.fillStyle = '#64b5f6'
  ctx.fillRect(56, 58, 44, 6)
  ctx.font = '700 24px sans-serif'
  ctx.fillText('CAMBIO URUGUAY', 116, 70)
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 54px sans-serif'
  const filters = content.filters ?? []
  // The brand is already written above, and the filters need the room.
  const heading = content.title.replace(/\s*\|\s*Cambio Uruguay\s*$/i, '')
  const title = wrapCardText(
    heading,
    text => ctx.measureText(text).width,
    1088,
    filters.length ? 2 : 3
  )
  title.forEach((line, i) => ctx.fillText(line, 56, 160 + i * 64))
  if (filters.length) {
    const top = 160 + (title.length - 1) * 64 + 40
    const font = (size: number) => `600 ${size}px sans-serif`
    const { size, pills } = layoutSharePills(
      filters,
      (text, size) => {
        ctx.font = font(size)
        return ctx.measureText(text).width
      },
      1088,
      490 - top
    )
    ctx.font = font(size)
    for (const pill of pills) {
      ctx.fillStyle = '#24375c'
      roundRect(ctx, 56 + pill.x, top + pill.y, pill.width, pill.height, 12)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      pill.lines.forEach((line, i) =>
        ctx.fillText(
          line,
          56 + pill.x + pillPadding(size),
          top + pill.y + size * 1.15 + i * pillLine(size)
        )
      )
    }
  } else {
    ctx.font = '28px sans-serif'
    ctx.fillStyle = '#d5dfef'
    const description = wrapCardText(
      content.description,
      text => ctx.measureText(text).width,
      1088,
      3
    )
    description.forEach((line, i) => ctx.fillText(line, 56, 365 + i * 37))
  }
  ctx.fillStyle = '#64b5f6'
  ctx.font = '700 28px sans-serif'
  const url = content.url.replace(/^https?:\/\//, '')
  wrapCardText(url, text => ctx.measureText(text).width, 1088, 1).forEach(line =>
    ctx.fillText(line, 56, 536)
  )
  ctx.fillStyle = '#d5dfef'
  ctx.font = '22px sans-serif'
  wrapCardText(content.footer, text => ctx.measureText(text).width, 1088, 1).forEach(line =>
    ctx.fillText(line, 56, 587)
  )
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('PNG unavailable'))),
      'image/png'
    )
  })
}
