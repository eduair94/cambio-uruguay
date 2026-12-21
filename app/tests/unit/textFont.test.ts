import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  TEXT_FONT_FALLBACK,
  TEXT_FONT_STACK,
  isLatinTextFont,
  preloadLatinTextFont,
} from '../../utils/textFont'

// The text font arrives after the first paint. Two things keep that from moving the page, and both
// are easy to lose without anything turning red: a stand-in with the same widths, which only works
// while EVERY text rule names it, and a preload that depends on how the font module names its files.
const appDir = resolve(__dirname, '../..')
const read = (rel: string) => readFileSync(join(appDir, rel), 'utf8')
const critical = read('assets/css/critical.css')

describe('the Latin text font is the only font preloaded', () => {
  it('recognises the hashed Latin file and nothing else', () => {
    expect(isLatinTextFont('Open_Sans-normal-400-latin.CWNzRldh.woff2')).toBe(true)
    expect(isLatinTextFont('_nuxt/Open_Sans-normal-400-latin.a_b-9Z.woff2')).toBe(true)
    expect(isLatinTextFont('Open_Sans-normal-400-latin-ext.DPNHYqvY.woff2')).toBe(false)
    expect(isLatinTextFont('Open_Sans-normal-400-cyrillic.bOs07Rf4.woff2')).toBe(false)
    expect(isLatinTextFont('materialdesignicons-webfont.B7mPwVP_.woff2')).toBe(false)
    expect(isLatinTextFont('Open_Sans-normal-400-latin.CWNzRldh.woff')).toBe(false)
    expect(isLatinTextFont(undefined)).toBe(false)
  })

  it('marks that entry and leaves the rest of the manifest alone', () => {
    const manifest: Record<string, { file?: string; preload?: boolean }> = {
      latin: { file: 'Open_Sans-normal-400-latin.CWNzRldh.woff2', preload: false },
      ext: { file: 'Open_Sans-normal-400-latin-ext.DPNHYqvY.woff2', preload: false },
      icons: { file: 'materialdesignicons-webfont.B7mPwVP_.woff2' },
      entry: { file: 'entry.js', preload: true },
      virtual: {},
    }
    expect(preloadLatinTextFont(manifest)).toBe(1)
    expect(manifest.latin!.preload).toBe(true)
    expect(manifest.ext!.preload).toBe(false)
    expect(manifest.icons!.preload).toBeUndefined()
    expect(manifest.entry!.preload).toBe(true)
  })

  it('says so when the font module renamed its files', () => {
    expect(preloadLatinTextFont({ a: { file: 'OpenSans-latin.abc.woff2' } })).toBe(0)
  })

  it('is wired into the build', () => {
    const config = read('nuxt.config.ts')
    expect(config).toContain("import { preloadLatinTextFont } from './utils/textFont'")
    expect(config).toContain("'build:manifest'(manifest) {")
    expect(config).toContain('preloadLatinTextFont(manifest)')
  })
})

describe('the stand-in has the widths of the web font', () => {
  const faces = [...critical.matchAll(/@font-face\s*\{([^}]*)\}/g)]
    .map(match => match[1]!)
    .filter(body => body.includes(`'${TEXT_FONT_FALLBACK}'`))

  it('declares one face per weight band, from fonts already on the device', () => {
    expect(faces).toHaveLength(3)
    expect(faces.map(body => body.match(/font-weight: ([\d ]+);/)![1])).toEqual([
      '100 500',
      '600',
      '700 900',
    ])
    for (const body of faces) {
      // Nothing to download: a stand-in that has to be fetched arrives as late as the font.
      expect(body).not.toContain('url(')
      expect(body).toMatch(/src:\s*local\('Arial/)
      expect(body).toMatch(/size-adjust:\s*\d+(\.\d+)?%/)
      expect(body).toMatch(/ascent-override:\s*\d+(\.\d+)?%/)
      expect(body).toMatch(/descent-override:\s*\d+(\.\d+)?%/)
      expect(body).toContain('line-gap-override: 0%')
    }
  })

  it('keeps the ascent and descent of Open Sans at each scale', () => {
    // hhea of Open Sans: ascender 2189, descender 600, 2048 units per em.
    for (const body of faces) {
      const number = (name: string) => Number(body.match(new RegExp(`${name}:\\s*([\\d.]+)%`))![1])
      const scale = number('size-adjust') / 100
      expect(number('ascent-override')).toBeCloseTo((2189 / 2048 / scale) * 100, 1)
      expect(number('descent-override')).toBeCloseTo((600 / 2048 / scale) * 100, 1)
    }
  })

  it('is named by every text stack of the stylesheets', () => {
    // A rule that goes back to `'Open Sans', sans-serif` paints its text in the unscaled system
    // font until the web font lands, and its lines wrap twice.
    const bare = /['"]Open Sans['"]\s*,\s*sans-serif/
    const sheets = [
      'assets/variables.scss',
      ...readdirSync(join(appDir, 'assets/css'))
        .filter(name => name.endsWith('.css') && name !== 'fonts.css')
        .map(name => `assets/css/${name}`),
    ]
    expect(sheets.filter(rel => bare.test(read(rel)))).toEqual([])
    expect(read('assets/variables.scss')).toContain(`$font: (${TEXT_FONT_STACK});`)
    expect(critical).toContain(`font-family: ${TEXT_FONT_STACK};`)
    expect(critical).toContain(`font-family: ${TEXT_FONT_STACK} !important;`)
  })
})
