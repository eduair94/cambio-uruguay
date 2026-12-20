import { describe, expect, it } from 'vitest'
import { BANKOS_BANKS } from '~/utils/bankos'
import { READABLE_DARK, READABLE_LIGHT, contrastRatio, readableText } from '~/utils/readableText'

describe('readableText', () => {
  it('reads a hex with or without the hash, in any case', () => {
    expect(readableText('#000000')).toBe(READABLE_LIGHT)
    expect(readableText('FFFFFF')).toBe(READABLE_DARK)
    expect(readableText('#a0d9f7')).toBe(READABLE_DARK)
  })

  it('falls back to white on something that is not a six-digit hex', () => {
    expect(readableText('red')).toBe(READABLE_LIGHT)
    expect(readableText('#fff')).toBe(READABLE_LIGHT)
  })

  it('picks the ink that actually contrasts more, not the one that would against pure black', () => {
    // Scotiabank: contra negro puro ganaba la tinta oscura (4,62 a 4,54), pero la tinta oscura
    // del sitio no es negro y sobre ese rojo da 3,64.
    expect(readableText('#EC111A')).toBe(READABLE_LIGHT)
    expect(contrastRatio('#EC111A', READABLE_DARK)).toBeLessThan(4.5)
  })

  it('keeps every issuer chip at 4.5:1 or better', () => {
    for (const bank of BANKOS_BANKS) {
      const ratio = contrastRatio(bank.color, readableText(bank.color))
      expect(ratio, `${bank.name} ${bank.color}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
