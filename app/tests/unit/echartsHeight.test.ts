import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// vue-echarts draws inside a host of `height: 100%` (since the package update of 2026-09-30). A chart
// whose own box has only a `min-height`, or a percentage, gives that host 0px: the page renders, no
// error is logged and the canvas is invisible. The three charts of /que-banco-tiene-mas-descuentos-
// uruguay were blank for almost three months that way.
const APP = join(__dirname, '..', '..')
const charts = globSync('components/**/*.vue', { cwd: APP })
  .map(file => ({
    file: file.replaceAll('\\', '/'),
    source: readFileSync(join(APP, file), 'utf8'),
  }))
  .filter(({ source }) => /from 'vue-echarts'/.test(source))

describe('ECharts components declare a definite height', () => {
  it('finds the components', () => {
    expect(charts.length).toBeGreaterThan(1)
  })

  it.each(charts)('$file', ({ source }) => {
    const style = source.slice(source.indexOf('<style'))
    const fixed = /(?<![-\w])height:\s*\d+px/.test(style)
    const bound = /<VChart[^>]*:style="\{ height: `\$\{\w+\}px` \}"/.test(source)
    expect(fixed || bound).toBe(true)
  })
})
