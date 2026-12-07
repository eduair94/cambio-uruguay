import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

/**
 * ONE way for a directory to show that a new search is loading (2026-12-07).
 *
 * Before it, each directory did it its own way and the owner found them ugly: sales swapped the
 * cards for four grey blocks of another shape ("Cargando avisos…"), rentals left the old cards
 * untouched and clickable with a thin bar far above, autos faded them to half opacity, and
 * computadoras showed nothing at all. Now the results sit inside `directory/ResultsLoading`, which
 * dims them under a contained overlay with a pill that follows the reader, and a first load draws
 * `directory/ListingSkeleton`, the card's own shape.
 *
 * The tripwire: every results list paginated by `useInfiniteFeed` (the `ref="resultsList"` it
 * measures) sits inside `<DirectoryResultsLoading>`, and nobody brings back a `--stale` fade.
 */

const appRoot = resolve(__dirname, '../..')
const read = (file: string) => readFileSync(resolve(appRoot, file), 'utf8')

describe('directory results while a search loads', () => {
  const files = glob
    .sync('{components,pages}/**/*.vue', { cwd: appRoot, posix: true })
    .filter(file => read(file).includes('ref="resultsList"'))

  it('finds the directories', () => {
    expect(files.length).toBeGreaterThanOrEqual(15)
  })

  it('wraps every results list in DirectoryResultsLoading', () => {
    const missing = files.filter(file => {
      const source = read(file)
      const list = source.indexOf('ref="resultsList"')
      const open = source.lastIndexOf('<DirectoryResultsLoading', list)
      const close = source.lastIndexOf('</DirectoryResultsLoading>', list)
      return open < 0 || close > open
    })
    expect(missing).toEqual([])
  })

  it('does not fade results by hand', () => {
    const faded = files.filter(file => /--stale\b|stale['"]?\s*:\s*searching/.test(read(file)))
    expect(faded).toEqual([])
  })

  it('keeps the overlay inside the results and the page scrollable', () => {
    const source = read('components/directory/ResultsLoading.vue')
    // `contained` renders in place (no teleport); a blocking scroll strategy would freeze the page.
    expect(source).toContain('<VOverlay')
    expect(source).toMatch(/^ +contained$/m)
    expect(source).toMatch(/scroll-strategy="none"/)
    // Vuetify's default z-index (2000) would rise over the app bar while scrolling.
    expect(source).toMatch(/:z-index="2"/)
    expect(source).toMatch(/isolation:\s*isolate/)
    // Neither the mouse nor the keyboard reaches a card that is about to be replaced.
    expect(source).toMatch(/:inert="busy \|\| undefined"/)
  })

  it('draws the skeleton with the cards own classes', () => {
    const source = read('components/directory/ListingSkeleton.vue')
    expect(source).toContain("'property-card'")
    expect(source).toContain("'cu-listing-card'")
    expect(source).toContain('role="status"')
  })
})
