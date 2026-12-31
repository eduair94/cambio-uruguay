/**
 * Text without its HTML tags, for a label shown as text (never for HTML that goes to `v-html`).
 *
 * Same result as `replace(/<[^>]*>/g, replacement)`, in one pass: that pattern reads the rest of the
 * text again for every `<` that nobody closes, so its time grows with the square of the length.
 */
export function stripTags(text: string, replacement = ''): string {
  let out = ''
  let from = 0
  for (;;) {
    const open = text.indexOf('<', from)
    const close = open < 0 ? -1 : text.indexOf('>', open)
    if (close < 0) return out + text.slice(from)
    out += text.slice(from, open) + replacement
    from = close + 1
  }
}
