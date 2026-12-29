import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The filter column of the directories (DESIGN.md, «A directory's filters»), three rules of
// 2026-12-20, measured on /autos-usados-uruguay at 1400 px:
// - a range is a title and two ends (`directory/RangeFields`): two half-column fields called
//   «Año mín.» / «Año máx.» were cut to «Año m…», so both said the same;
// - what a filter means sits behind an «i» in the field (`directory/FieldHelp`): five fixed notes
//   under the fields of the car column added about 150 px and spaced the fields apart more than
//   the groups;
// - the desktop column applies by itself (`useLiveFilters` + `live` on the panel); the phone
//   drawer keeps «Ver N avisos», because it covers the results.

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')
const template = (source: string) =>
  source.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')

const COLUMNS = [
  'components/cars/Filters.vue',
  'components/motos/Filters.vue',
  'components/computadoras/Filters.vue',
  'components/cortacesped/Filters.vue',
  'components/contenedores/Filters.vue',
  'components/tecnologia/Filters.vue',
  'components/depositos/Filters.vue',
  'components/solar/EquipmentFilters.vue',
  'components/repuestos/Filters.vue',
  'components/equipar/ProductosFilters.vue',
]
const PAGES = [
  'pages/autos-chocados-y-con-deuda-uruguay.vue',
  'pages/oportunidades-autos-usados-uruguay.vue',
  'pages/oportunidades-computadoras-usadas-uruguay.vue',
]
const FIELDS = [...COLUMNS, 'components/cars/SubjectFilterFields.vue']

describe('the filter column of the directories', () => {
  it.each(FIELDS)('%s: no half-column «mín.» / «máx.» pair', file => {
    const html = template(read(file))
    expect(html).not.toMatch(/label="[^"]* m[íi]n\."/)
    expect(html).not.toMatch(/__pair/)
  })

  it.each(FIELDS)('%s: no fixed note under a field', file => {
    expect(template(read(file))).not.toContain('persistent-hint')
  })

  it.each([...COLUMNS, ...PAGES])('%s: the desktop column applies by itself', file => {
    const source = read(file)
    expect(source).toContain('useLiveFilters(')
    expect(source).toContain('live.synced()')
    expect(template(source)).toMatch(/<DirectoryFilterPanel\s[^>]*\slive\b/)
  })

  it('the panel drops «Aplicar» only in the desktop column', () => {
    const panel = read('components/directory/FilterPanel.vue')
    expect(panel).toContain('const liveColumn = computed(() => props.live && !props.mobile)')
    expect(panel).toMatch(/v-if="!liveColumn"[^>]*data-testid="car-filters-apply"/)
  })

  it('a range is a fieldset with a legend', () => {
    const range = read('components/directory/RangeFields.vue')
    expect(range).toContain('<fieldset')
    expect(range).toContain('<legend')
  })

  it('the «i» does not open the select it sits in', () => {
    const help = read('components/directory/FieldHelp.vue')
    expect(help).toContain('@mousedown.stop')
    expect(help).toContain('open-on-click')
    expect(help).toMatch(/:aria-label=/)
  })
})
