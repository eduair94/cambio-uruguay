import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The share button never takes a line of its own (owner, 2026-12-22): in a page's head it goes in
// the corner (`<ShareButtons corner>`, before the title), elsewhere in a row with something else.
// Until then about 70 pages gave it a row under the lead, about 60px of blank for one button.
const APP = fileURLToPath(new URL('../../', import.meta.url))

function vueFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) vueFiles(path, out)
    else if (name.endsWith('.vue')) out.push(path)
  }
  return out
}

/** Share buttons alone on their line: the only child of a wrapper, or pushed down by a margin. */
function loneShareRows(source: string): string[] {
  const alone = /<div(?:\s[^>]*)?>\s*<ShareButtons\b[^>]*\/>\s*<\/div>/g
  const pushed = /<ShareButtons\s[^>]*class="[^"]*\bmt-\d[^>]*\/>/g
  return [...(source.match(alone) ?? []), ...(source.match(pushed) ?? [])]
}

/** Global classes that lay their children out in flex or grid: a float does nothing inside them. */
const FLEX_PARENT = /\b(?:cu-keep-together|cu-actions|d-flex|d-grid|d-inline-flex)\b/

/** `corner` floats, so as a direct child of a flex it takes a row of its own, at the left. That is
 * how the PC and motorcycle sheets showed it until 2026-12-25, inside `.cu-keep-together`. */
function cornersInFlex(source: string): string[] {
  const parents = source.matchAll(
    /<\w+([^<>]*)>\s*(?:<!--(?:(?!-->)[\s\S])*-->\s*)?<ShareButtons\s+corner\b/g
  )
  return [...parents].map(match => match[1]!).filter(attrs => FLEX_PARENT.test(attrs))
}

describe('the share button shares a line', () => {
  const files = [...vueFiles(join(APP, 'pages')), ...vueFiles(join(APP, 'components'))]
    .map(path => ({
      name: path.slice(APP.length).replace(/\\/g, '/'),
      source: readFileSync(path, 'utf8'),
    }))
    .filter(file => file.source.includes('<ShareButtons'))

  it('detects both shapes of a lone row', () => {
    expect(loneShareRows('<div class="mt-3">\n  <ShareButtons :text="a" />\n</div>')).toHaveLength(
      1
    )
    expect(loneShareRows('<p>x</p><ShareButtons class="mt-4" :text="a" />')).toHaveLength(1)
    expect(loneShareRows('<div><ShareButtons corner :text="a" /><h1>x</h1></div>')).toEqual([])
  })

  it('detects a corner button whose parent ignores the float', () => {
    expect(
      cornersInFlex('<div class="cu-keep-together mb-2">\n  <ShareButtons\n    corner :text="a" />')
    ).toHaveLength(1)
    expect(cornersInFlex('<div>\n  <ShareButtons corner :text="a" />')).toEqual([])
  })

  it('scans the real files', () => {
    expect(files.length).toBeGreaterThan(80)
  })

  it.each(files.map(file => [file.name, file.source] as const))('%s', (_name, source) => {
    expect(loneShareRows(source)).toEqual([])
    expect(cornersInFlex(source)).toEqual([])
  })
})
