import { describe, expect, it } from 'vitest'
import { checkPickedFile, dataUrlBytes, fitWithin } from '../../utils/screenshotPrep'

// The arithmetic of shrinking a screenshot in the browser; the canvas part needs a real browser.

describe('screenshot preparation', () => {
  it('caps the long side, keeps the ratio and never enlarges', () => {
    expect(fitWithin(1170, 2532, 1600)).toEqual({ width: 739, height: 1600 })
    expect(fitWithin(2560, 1440, 1600)).toEqual({ width: 1600, height: 900 })
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(0, 0, 1600)).toEqual({ width: 1, height: 1 })
  })

  it('counts the bytes a data URL decodes to', () => {
    const bytes = Buffer.from('hola mundo!')
    expect(dataUrlBytes(`data:image/webp;base64,${bytes.toString('base64')}`)).toBe(bytes.length)
    expect(dataUrlBytes(`data:image/webp;base64,${Buffer.alloc(9).toString('base64')}`)).toBe(9)
    expect(dataUrlBytes(`data:image/webp;base64,${Buffer.alloc(10).toString('base64')}`)).toBe(10)
  })

  it('refuses other types and files over 10 MB before reading them', () => {
    expect(checkPickedFile({ type: 'image/png', size: 1000 })).toBeNull()
    expect(checkPickedFile({ type: 'image/jpeg', size: 10 * 1024 * 1024 })).toBeNull()
    expect(checkPickedFile({ type: 'image/webp', size: 10 * 1024 * 1024 + 1 })).toBe('too-big')
    expect(checkPickedFile({ type: 'image/gif', size: 10 })).toBe('type')
    expect(checkPickedFile({ type: 'image/svg+xml', size: 10 })).toBe('type')
    expect(checkPickedFile({ type: 'application/pdf', size: 10 })).toBe('type')
  })
})
