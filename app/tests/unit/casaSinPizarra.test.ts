import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'

const page = readFileSync(resolve(__dirname, '../../pages/casa/[origin]/index.vue'), 'utf8')

it('una lista vacía no alcanza para dar de baja la página de una casa', () => {
  expect(page).toContain('Object.keys(localData).length === 0')
  expect(page).toMatch(/'\/localData', \{\s*baseURL,\s*timeout: 2500,\s*retry: 0/)
})

it('la ficha sin pizarra no promete cotizaciones automáticas', () => {
  const hero = page.slice(0, page.indexOf('<nav'))
  expect(hero).toMatch(/<v-card-text\s+v-if="rates.length"[^>]*>[\s\S]*casaPage.updatedAuto/)
  expect(page).toContain("rates.value.length ? 'casaPage.intro' : 'casaPage.emptyText'")
  expect(page).toContain("if (!rates.value.length) return t('casaPage.emptyText'")
})
