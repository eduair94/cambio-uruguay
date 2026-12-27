import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// The logo is one mint picture drawn for the navy bar; on the white bar of the light theme it was
// nearly invisible (the owner, 2026-12-27). The light theme darkens it with a CSS filter.
const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

/** The flat colour of public/img/logo.webp. */
const MINT = [158, 220, 201]

const filterOf = (theme: string) => {
  let value = ''
  postcss.parse(read('assets/css/tokens.css')).walkRules(rule => {
    if (!rule.selectors.includes(`.v-theme--${theme}`)) return
    rule.walkDecls('--cu-logo-filter', decl => {
      value = decl.value
    })
  })
  return value
}

/** Filter Effects: `brightness()` multiplies; `saturate()` moves away from the luma. */
const paint = (filter: string, rgb: number[]) => {
  const [, brightness, saturate] = filter.match(/^brightness\(([\d.]+)\) saturate\(([\d.]+)\)$/)!
  const dim = rgb.map(channel => channel * Number(brightness))
  const luma = 0.213 * dim[0]! + 0.715 * dim[1]! + 0.072 * dim[2]!
  return dim.map(channel => Math.min(255, Math.max(0, luma + (channel - luma) * Number(saturate))))
}

const contrastOnWhite = (rgb: number[]) => {
  const [r, g, b] = rgb.map(channel => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05)
}

describe('the logo reads on both themes', () => {
  it('is dark enough on the white of the light theme', () => {
    expect(contrastOnWhite(MINT)).toBeLessThan(2)
    expect(contrastOnWhite(paint(filterOf('light'), MINT))).toBeGreaterThanOrEqual(4.5)
  })

  it('stays as drawn on navy', () => {
    expect(filterOf('dark')).toBe('none')
  })

  it('takes the filter in the bar and in the footer', () => {
    expect(read('assets/css/critical.css')).toMatch(
      /\.logo_image \{[^}]*filter: var\(--cu-logo-filter\)/
    )
    expect(read('components/Footer.vue')).toMatch(
      /\.cu-footer__logo \{[^}]*img \{[^}]*filter: var\(--cu-logo-filter\)/
    )
  })
})
