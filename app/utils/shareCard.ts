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
  text: string
  x: number
  y: number
  width: number
}
/** Font sizes of the filters, from the biggest: three fill the card and twenty still fit in it. */
const PILL_SIZES = [40, 36, 32, 28, 25, 22] as const
const PILL_GAP = 14
export const pillHeight = (size: number) => Math.round(size * 1.6)
const pillPadding = (size: number) => Math.round(size * 0.6)

/**
 * Every filter in the biggest letter that fits the box, in rows, and whole: a list too wide for a row
 * («Pocitos, Cordón, …») gets one pill per name. Only when not even the smallest one
 * fits does the last pill say how many are left («+3»): a filter never goes missing without a word.
 */
export function layoutSharePills(
  labels: readonly string[],
  measure: (text: string, size: number) => number,
  width: number,
  height: number
): { size: number; pills: ShareCardPill[] } {
  const smallest = PILL_SIZES[PILL_SIZES.length - 1]!
  const room = (size: number) => width - pillPadding(size) * 2
  const items = labels.flatMap(label =>
    measure(label, smallest) > room(smallest) ? label.split(', ') : [label]
  )
  const place = (texts: readonly string[], size: number) => {
    const pad = pillPadding(size) * 2
    let x = 0
    let y = 0
    const whole = texts.every(text => measure(text, size) <= room(size))
    const pills = texts.map(label => {
      const text = wrapCardText(label, value => measure(value, size), width - pad, 1)[0] ?? ''
      const box = Math.min(width, Math.ceil(measure(text, size)) + pad)
      if (x && x + box > width) {
        x = 0
        y += pillHeight(size) + PILL_GAP
      }
      const pill = { text, x, y, width: box }
      x += box + PILL_GAP
      return pill
    })
    return { pills, whole, fits: y + pillHeight(size) <= height }
  }
  for (const size of PILL_SIZES) {
    const { pills, whole, fits } = place(items, size)
    if (fits && (whole || size === smallest)) return { size, pills }
  }
  for (let count = items.length - 1; count > 0; count--) {
    const { pills, fits } = place([...items.slice(0, count), `+${items.length - count}`], smallest)
    if (fits) return { size: smallest, pills }
  }
  return { size: smallest, pills: place(items.slice(0, 1), smallest).pills }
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
      roundRect(ctx, 56 + pill.x, top + pill.y, pill.width, pillHeight(size), 12)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.fillText(pill.text, 56 + pill.x + pillPadding(size), top + pill.y + size * 1.15)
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
